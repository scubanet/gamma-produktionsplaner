-- Packen ohne Scan pro Beutel (Wunsch Dominik 23.12.2026: «Das Packen muss schneller und einfacher werden», «Scannen
-- braucht sehr viel Zeit»). Gemessen: 5 s pro Beutel, 55 s pro Kistenwechsel.
--   * positionen_packen: ein Tipp bucht für eine oder mehrere Positionen der Packliste alle nötigen Beutel (älteste
--     zuerst) und verteilt sie auf Kisten; Positionen ohne Etikett werden abgehakt.
--   * packen_zuruecknehmen: macht einen solchen Tipp rückgängig, solange die Kisten offen sind.
--   * kisten_fertig: alle gepackten Kisten eines Services auf einmal «voll» (Etiketten auf «Heute» unter «Zu drucken»).
-- Scannen bleibt daneben unverändert. Der Planer nimmt an, dass die ältesten Beutel genommen wurden; der Grund in
-- lagerbewegung («ohne Scan gepackt») hält das fest.

alter table public.lagerbewegung add column if not exists vorgang uuid;
alter table public.packliste_abgehakt add column if not exists vorgang uuid;
create index if not exists lagerbewegung_vorgang_idx on public.lagerbewegung (vorgang) where vorgang is not null;
create index if not exists packliste_abgehakt_vorgang_idx on public.packliste_abgehakt (vorgang) where vorgang is not null;
comment on column public.lagerbewegung.vorgang is 'Gleicher Wert für alles, was ein Tipp auf «Gepackt» gebucht hat (positionen_packen); damit lässt er sich zurücknehmen.';
comment on column public.packliste_abgehakt.vorgang is 'Wie lagerbewegung.vorgang.';

create or replace function public.positionen_packen(p_service uuid, p_positionen text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_max_kg constant numeric := 25;  -- Annahme: höchstens 25 kg pro Kiste, ausser das Gebinde erlaubt weniger
  v_vorgang uuid := gen_random_uuid();
  v_tag date := (now() at time zone 'Europe/Zurich')::date;
  v_ab date;
  v_gebinde uuid;
  v_max numeric;
  v_grenze numeric;                 -- Höchstgewicht der gerade gefüllten Kiste
  v_kiste uuid;
  v_kg numeric;
  v_rest numeric;
  v_kg_rest numeric;
  v_beutel integer;
  v_abgehakt integer := 0;
  v_fehlt jsonb := '[]'::jsonb;
  v_kisten jsonb;
  r record;
  b record;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  -- Sperrt den Service: ein doppelter Tipp wartet und findet dann nichts mehr offen.
  select greatest(coalesce(s.datum, v_tag), v_tag) into v_ab from service s where s.id = p_service for update;
  if not found then
    raise exception 'Service nicht gefunden.' using errcode = 'P0002';
  end if;

  -- Gebinde: das zuletzt für diesen Service benutzte IFCO, sonst das zuletzt überhaupt benutzte, sonst das erste aktive.
  select g.id, least(coalesce(g.max_beladung_kg, c_max_kg), c_max_kg) into v_gebinde, v_max
  from gebinde g
  left join lateral (select max(k.erstellt_am) filter (where k.service_id = p_service) as hier, max(k.erstellt_am) as je from kiste k where k.gebinde_id = g.id) z on true
  where g.aktiv and g.art = 'ifco'
  order by z.hier desc nulls last, z.je desc nulls last, g.name
  limit 1;

  for r in
    select p.art, p.produkt_id, p.komponente_id, p.name, p.einheit, p.soll, p.ist,
           coalesce((select bool_or(k.lager_tk) from komponente k where k.produkt_id = p.produkt_id), false) as tk
    from packliste_position p
    where p.service_id = p_service and p.position = any (p_positionen) and not p.erledigt
    order by 8, p.abteilung_sortierung, p.name, p.einheit
  loop
    if r.art = 'abhaken' then
      insert into packliste_abgehakt (service_id, komponente_id, einheit, abgehakt_von, vorgang)
      values (p_service, r.komponente_id, r.einheit, auth.uid(), v_vorgang)
      on conflict (service_id, komponente_id, einheit) do nothing;
      v_abgehakt := v_abgehakt + 1;
      continue;
    end if;
    if r.soll is null then
      v_fehlt := v_fehlt || jsonb_build_object('produkt', r.name, 'menge', null, 'einheit', r.einheit);
      continue;
    end if;
    if v_gebinde is null then
      raise exception 'Kein aktives IFCO-Gebinde: bitte unter Stammdaten eines aktivieren.' using errcode = 'P0002';
    end if;

    v_rest := r.soll - r.ist;
    v_kiste := null;
    for b in
      select e.id, e.menge, case when e.einheit in ('kg', 'l') then e.menge else 0 end as kg
      from lagereinheit e join charge c on c.id = e.charge_id
      where c.produkt_id = r.produkt_id and e.einheit = r.einheit and e.zustand = 'im_lager'
        and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= v_ab
      order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), c.produziert_am, e.seriennummer
      for update of e
    loop
      exit when v_rest <= 0;
      if v_kiste is null or v_kg + b.kg > v_grenze then
        -- Was von diesem Produkt noch kommt; passt es ganz in eine Kiste, soll es nicht auf zwei verteilt werden.
        v_kg_rest := least(greatest(case when r.einheit in ('kg', 'l') then v_rest else 0 end, b.kg), v_max);
        -- Erste offene Kiste mit Platz: gemischt oder leer, nicht voll gemeldet, gleiche Kühlung (TK getrennt).
        v_kiste := null;
        select k.id, i.kg, least(coalesce(g.max_beladung_kg, c_max_kg), c_max_kg) into v_kiste, v_kg, v_grenze
        from kiste k
        join gebinde g on g.id = k.gebinde_id and g.art = 'ifco'
        cross join lateral (
          select count(*) as anzahl, coalesce(sum(case when e.einheit in ('kg', 'l') then e.menge else 0 end), 0) as kg,
                 bool_or(coalesce((select bool_or(ko.lager_tk) from komponente ko where ko.produkt_id = c.produkt_id), false)) as tk,
                 bool_or(not coalesce((select bool_or(ko.lager_tk) from komponente ko where ko.produkt_id = c.produkt_id), false)) as kuehl
          from lagereinheit e join charge c on c.id = e.charge_id where e.kiste_id = k.id and e.zustand = 'in_kiste') i
        where k.service_id = p_service and k.zustand = 'offen' and k.voll_am is null and k.auf_traeger_id is null and k.beipack_zu_id is null
          and (case when i.anzahl = 0 then not exists (select 1 from packliste_abgehakt pa where pa.kiste_id = k.id)
                    else k.gemischt and (case when r.tk then not i.kuehl else not i.tk end) end)
          and i.kg + v_kg_rest <= least(coalesce(g.max_beladung_kg, c_max_kg), c_max_kg)
        order by i.anzahl = 0, k.laufnummer
        limit 1;
        if v_kiste is null then
          select (kiste_anlegen_intern(p_service, v_gebinde, auth.uid())).id into v_kiste;
          v_kg := 0;
          v_grenze := v_max;
        end if;
        update kiste set gemischt = true where id = v_kiste and not gemischt;
      end if;
      update lagereinheit set zustand = 'in_kiste', kiste_id = v_kiste, klaeren = null where id = b.id;
      insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, kiste_id, vorgang)
      values (b.id, 'eingepackt', 'ohne Scan gepackt', auth.uid(), v_kiste, v_vorgang);
      v_kg := v_kg + b.kg;
      v_rest := v_rest - b.menge;
    end loop;
    if v_rest > 0 then
      v_fehlt := v_fehlt || jsonb_build_object('produkt', r.name, 'menge', v_rest, 'einheit', r.einheit);
    end if;
  end loop;

  select count(*) into v_beutel from lagerbewegung l where l.vorgang = v_vorgang;
  select coalesce(jsonb_agg(jsonb_build_object('code', k.code, 'titel', kiste_titel(g.art, k.laufnummer), 'neu', k.erstellt_am = now(), 'inhalt', x.inhalt) order by k.laufnummer), '[]'::jsonb)
    into v_kisten
  from (
    select y.kiste_id, jsonb_agg(jsonb_build_object('produkt', y.produkt, 'beutel', y.beutel, 'menge', y.menge, 'einheit', y.einheit) order by y.produkt) as inhalt
    from (
      select l.kiste_id, p.name as produkt, e.einheit, count(*) as beutel, sum(e.menge) as menge
      from lagerbewegung l join lagereinheit e on e.id = l.lagereinheit_id join charge c on c.id = e.charge_id join produkt p on p.id = c.produkt_id
      where l.vorgang = v_vorgang group by 1, 2, 3
    ) y group by y.kiste_id
  ) x join kiste k on k.id = x.kiste_id left join gebinde g on g.id = k.gebinde_id;

  return jsonb_build_object(
    'ergebnis', case when v_beutel + v_abgehakt = 0 then 'nichts' else 'gepackt' end,
    'farbe', case when v_beutel + v_abgehakt = 0 or jsonb_array_length(v_fehlt) > 0 then 'gelb' else 'gruen' end,
    'meldung', case when v_beutel + v_abgehakt = 0 then 'Nichts gebucht.'
                    else concat_ws(', ',
                      case when v_beutel > 0 then v_beutel || ' Beutel in ' || jsonb_array_length(v_kisten) || case when jsonb_array_length(v_kisten) = 1 then ' Kiste' else ' Kisten' end || ' gebucht' end,
                      case when v_abgehakt > 0 then v_abgehakt || case when v_abgehakt = 1 then ' Position' else ' Positionen' end || ' abgehakt' end) || '.' end,
    'vorgang', case when v_beutel + v_abgehakt > 0 then v_vorgang end,
    'kisten', v_kisten, 'fehlt', v_fehlt);
end
$$;
comment on function public.positionen_packen(uuid, text[]) is 'Bucht Positionen der Packliste ohne Scan: nötige Beutel, älteste zuerst (haltbar bis zum Service), in Kisten bis 25 kg, TK getrennt; Positionen ohne Etikett werden abgehakt. Meldet Kisten, Fehlmengen und den Vorgang zum Zurücknehmen.';

create or replace function public.packen_zuruecknehmen(p_vorgang uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_zu integer;
  v_beutel integer;
  v_abgehakt integer;
  v_kisten uuid[];
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select array_agg(distinct l.kiste_id) into v_kisten from lagerbewegung l where l.vorgang = p_vorgang;
  perform 1 from kiste k where k.id = any (v_kisten) order by k.id for update;
  select count(*) into v_zu from kiste k where k.id = any (v_kisten) and k.zustand <> 'offen';
  if v_zu > 0 then
    return jsonb_build_object('ergebnis', 'kiste_nicht_offen', 'farbe', 'rot', 'meldung', 'Nicht mehr möglich: eine Kiste ist schon verladen.');
  end if;
  with weg as (
    update lagereinheit e set zustand = 'im_lager', kiste_id = null, klaeren = null
    from lagerbewegung l
    where l.vorgang = p_vorgang and l.art = 'eingepackt' and l.lagereinheit_id = e.id and e.zustand = 'in_kiste' and e.kiste_id = l.kiste_id
      -- Nur, wenn der Beutel seither nicht anders bewegt wurde (z. B. ausgepackt und wieder gescannt).
      and not exists (select 1 from lagerbewegung n where n.lagereinheit_id = e.id and n.zeitpunkt > l.zeitpunkt)
    returning e.id, l.kiste_id
  ), notiz as (
    insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, kiste_id)
    select w.id, 'ausgepackt', 'Packen ohne Scan zurückgenommen', auth.uid(), w.kiste_id from weg w
    returning 1
  )
  select count(*) into v_beutel from notiz;
  delete from packliste_abgehakt pa where pa.vorgang = p_vorgang;
  get diagnostics v_abgehakt = row_count;
  -- Der Inhalt stimmt nicht mehr: wartende Kisten-Etiketten zurückziehen, die Kisten sind wieder offen zum Füllen.
  if v_beutel > 0 then
    delete from druckauftrag d where d.kiste_id = any (v_kisten) and d.zu_drucken and d.status = 'offen';
    update kiste k set voll_am = null where k.id = any (v_kisten) and k.voll_am is not null;
  end if;
  -- Kisten, die dieser Tipp angelegt hat und die jetzt leer sind, wieder auflösen.
  update kiste k set zustand = 'aufgeloest'
  where k.id = any (v_kisten) and k.erstellt_am = (select min(l.zeitpunkt) from lagerbewegung l where l.vorgang = p_vorgang)
    and not exists (select 1 from lagereinheit e where e.kiste_id = k.id)
    and not exists (select 1 from packliste_abgehakt pa where pa.kiste_id = k.id);
  return jsonb_build_object('ergebnis', case when v_beutel + v_abgehakt = 0 then 'nichts' else 'zurueck' end, 'farbe', case when v_beutel + v_abgehakt = 0 then 'gelb' else 'gruen' end,
    'meldung', case when v_beutel + v_abgehakt = 0 then 'Nichts zum Zurücknehmen.'
                    else 'Zurückgenommen: ' || concat_ws(', ', case when v_beutel > 0 then v_beutel || ' Beutel wieder im Lager' end,
                                                         case when v_abgehakt > 0 then v_abgehakt || case when v_abgehakt = 1 then ' Position' else ' Positionen' end || ' wieder offen' end) || '.' end);
end
$$;
comment on function public.packen_zuruecknehmen(uuid) is 'Nimmt einen Tipp auf «Gepackt» (positionen_packen) zurück, solange alle Kisten offen sind.';

create or replace function public.kisten_fertig(p_service uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  k record;
  v_n integer := 0;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  for k in
    select ki.id from kiste ki
    where ki.service_id = p_service and not ki.traeger and ki.zustand = 'offen' and ki.voll_am is null
    order by ki.laufnummer
  loop
    if (kiste_voll_intern(k.id, auth.uid())) ->> 'ergebnis' = 'zu_drucken' then v_n := v_n + 1; end if;
  end loop;
  return jsonb_build_object('ergebnis', case when v_n = 0 then 'nichts' else 'zu_drucken' end, 'farbe', case when v_n = 0 then 'gelb' else 'gruen' end,
    'meldung', case v_n when 0 then 'Keine Kiste ohne Etikett.' when 1 then '1 Kisten-Etikett auf «Heute» unter «Zu drucken».'
                        else v_n || ' Kisten-Etiketten auf «Heute» unter «Zu drucken».' end);
end
$$;
comment on function public.kisten_fertig(uuid) is 'Meldet alle gepackten offenen Kisten eines Services voll: Etiketten in die Liste «Zu drucken» auf «Heute».';

revoke all on function public.positionen_packen(uuid, text[]) from public, anon;
revoke all on function public.packen_zuruecknehmen(uuid) from public, anon;
revoke all on function public.kisten_fertig(uuid) from public, anon;
grant execute on function public.positionen_packen(uuid, text[]) to authenticated;
grant execute on function public.packen_zuruecknehmen(uuid) to authenticated;
grant execute on function public.kisten_fertig(uuid) to authenticated;
