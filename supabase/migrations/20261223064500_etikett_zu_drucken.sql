-- Etiketten für Kisten und Rollwagen nicht mehr automatisch drucken (Dominik, 23.12.2026).
--
-- Bisher ging das Etikett sofort an den Drucker: beim Rollwagen beim Anlegen (Freitag 14:00), bei Kiste, Kühlbox und
-- Beipack, sobald sie voll ist. Neu sammeln sich diese Etiketten in der Liste «Zu drucken» auf der Seite «Heute» und
-- werden dort einzeln oder alle zusammen gedruckt.
-- Unverändert sofort: Beutel, Paletten («Fertig, eingerollt») und jeder Knopf «Etikett drucken» / «Nochmals drucken».
--
--  1. druckauftrag.zu_drucken: true = steht in der Liste, der Druckdienst holt den Auftrag nicht. Der Status bleibt
--     «offen», damit Auflösen, Abschliessen und Absagen den Auftrag wie bisher löschen.
--  2. auftrag_holen und druck_zustand lassen diese Aufträge aus; rollwagen_liste zeigt dafür «zu_drucken»
--  3. kiste_anlegen_intern (Rollwagen) und kiste_voll_intern (Kisten) legen den Auftrag in die Liste
--  4. View etikett_zu_drucken, Funktion etiketten_drucken; druckauftrag_nochmals gibt einen wartenden Auftrag frei

-- 1. Spalte ----------------------------------------------------------------------------------------------------------
alter table public.druckauftrag add column zu_drucken boolean not null default false;
comment on column public.druckauftrag.zu_drucken is 'true: Etikett steht in der Liste «Zu drucken» auf «Heute» und wartet auf den Druckbefehl (etiketten_drucken). Der Druckdienst holt es erst danach.';
create index druckauftrag_zu_drucken_idx on public.druckauftrag (kiste_id) where zu_drucken;

-- 2. Druckdienst und Anzeigen ----------------------------------------------------------------------------------------
create or replace function druckdienst.auftrag_holen()
returns table(id uuid, zpl text)
language plpgsql
security definer
set search_path = public
as $$
declare
  a druckauftrag%rowtype;
  v_zpl text;
begin
  update druckauftrag d set status = 'fehler', fehler = 'Keine Rückmeldung vom Druckdienst nach 2 Minuten. Prüfen, ob das Etikett gedruckt wurde; sonst «Nochmals drucken».'
  where d.status = 'in_arbeit' and d.in_arbeit_seit < now() - interval '2 minutes';

  loop
    select * into a from druckauftrag d where d.status = 'offen' and not d.zu_drucken
    order by d.erstellt_am, d.id limit 1 for update skip locked;
    exit when not found;

    v_zpl := a.zpl;
    if v_zpl is null then
      begin
        v_zpl := case when a.lagereinheit_id is not null then zpl_beutel(a.lagereinheit_id, a.variante) else zpl_kiste(a.kiste_id) end;
      exception when others then
        update druckauftrag d set status = 'fehler', fehler = 'Etikett nicht erzeugt: ' || sqlerrm where d.id = a.id;
        continue;
      end;
    end if;

    update druckauftrag d set status = 'in_arbeit', in_arbeit_seit = now(), zpl = v_zpl, fehler = null where d.id = a.id;
    id := a.id;
    zpl := v_zpl;
    return next;
    return;
  end loop;
end;
$$;

create or replace view public.druck_zustand with (security_invoker = true) as
select s.letzte_meldung, s.rechner, s.drucker, s.version, s.meldung,
       coalesce(s.letzte_meldung > now() - interval '5 minutes', false) as erreichbar,
       (select count(*)::int from druckauftrag d where d.status = 'offen' and not d.zu_drucken) as offen,
       (select count(*)::int from druckauftrag d where d.status = 'in_arbeit') as in_arbeit,
       (select count(*)::int from druckauftrag d where d.status = 'fehler') as fehler
from (select 1) x left join druckdienst_status s on s.id = 1;

create or replace view public.rollwagen_liste with (security_invoker = true) as
select sv.id as service_id, sv.name as service, sv.datum, sv.reihenfolge, a.id as anlass_id, a.name as anlass, a.ort, a.gaeste,
       k.id as kiste_id, k.code, k.laufnummer, k.zustand, k.erstellt_am,
       d.id as druckauftrag_id, case when d.zu_drucken and d.status = 'offen' then 'zu_drucken' else d.status end as druck_status, d.gedruckt_am, d.fehler as druck_fehler,
       (select count(*)::int from kiste x where x.auf_traeger_id = k.id and x.zustand <> 'aufgeloest') as kisten_auf,
       (select count(*)::int from lagereinheit e where e.kiste_id = k.id and e.zustand = 'in_kiste') as beutel
from service sv
join anlass a on a.id = sv.anlass_id and a.status in ('bestaetigt', 'durchgefuehrt')
left join kiste k on k.service_id = sv.id and k.zustand <> 'aufgeloest'
                 and exists (select 1 from gebinde g where g.id = k.gebinde_id and g.art = 'rollwagen')
left join lateral (select dd.* from druckauftrag dd where dd.kiste_id = k.id order by dd.erstellt_am desc limit 1) d on true
where sv.datum is not null;
comment on view public.rollwagen_liste is 'Rollwagen pro Service bestätigter Anlässe mit dem letzten Druckauftrag des Etiketts (druck_status zu_drucken: wartet in der Liste auf «Heute»). code leer: noch kein Rollwagen.';

-- 3. In die Liste statt an den Drucker ---------------------------------------------------------------------------------
create or replace function public.kiste_anlegen_intern(p_service uuid, p_gebinde uuid, p_benutzer uuid)
returns kiste
language plpgsql
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_art text;
  v_traeger boolean;
  v_code text;
  v_nr integer;
  v_kiste kiste%rowtype;
  versuch integer := 0;
begin
  select g.art, g.art in ('rollwagen', 'palette') into v_art, v_traeger from gebinde g where g.id = p_gebinde and g.aktiv;
  if not found then
    raise exception 'Gebinde nicht gefunden oder nicht aktiv.' using errcode = 'P0002';
  end if;
  perform 1 from service s where s.id = p_service for update;
  if not found then
    raise exception 'Service nicht gefunden.' using errcode = 'P0002';
  end if;
  loop
    versuch := versuch + 1;
    select 'K-' || string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v_code from generate_series(1, 6);
    exit when not exists (select 1 from kiste k where k.code = v_code);
    if versuch > 20 then
      raise exception 'Kein freier Kistencode gefunden, bitte nochmals versuchen.' using errcode = '40001';
    end if;
  end loop;
  select coalesce(max(k.laufnummer), 0) + 1 into v_nr from kiste k where k.service_id = p_service and k.traeger = coalesce(v_traeger, false) and (not k.traeger or k.gebinde_id = p_gebinde);
  insert into kiste (service_id, code, laufnummer, gebinde_id, erstellt_von, gemischt) values (p_service, v_code, v_nr, p_gebinde, p_benutzer,
    -- Vorgabe: IFCO bei einem Kleinanlass gemischt, sonst sortenrein (Migration 20261214090000).
    v_art = 'ifco' and exists (select 1 from service s join anlass a on a.id = s.anlass_id where s.id = p_service and a.produktion = 'anlass'))
  returning * into v_kiste;
  -- Rollwagen: Etikett in die Liste «Zu drucken» auf «Heute». Kisten und Paletten erst, wenn sie voll sind (kiste_voll_intern).
  if v_art = 'rollwagen' then
    insert into druckauftrag (kiste_id, zu_drucken, erstellt_von) values (v_kiste.id, true, p_benutzer);
  end if;
  return v_kiste;
end
$$;
comment on function public.kiste_anlegen_intern(uuid, uuid, uuid) is 'Legt Kiste oder Ladungsträger mit Code und Laufnummer an. Das Etikett eines Rollwagens kommt in die Liste «Zu drucken»; Kisten und Paletten erst, wenn sie voll sind. Ohne Rechteprüfung, nur für andere Funktionen.';

create or replace function public.kiste_voll_intern(p_kiste uuid, p_benutzer uuid, p_nochmals boolean default false)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_art text;
  v_titel text;
  v_n integer;
begin
  select * into v_k from kiste k where k.id = p_kiste for update;
  if not found then
    return jsonb_build_object('ergebnis', 'nicht_gefunden', 'farbe', 'rot', 'meldung', 'Kiste nicht gefunden.');
  end if;
  select coalesce(g.art, 'ifco') into v_art from gebinde g where g.id = v_k.gebinde_id;
  v_art := coalesce(v_art, 'ifco');
  v_titel := kiste_titel(v_art, v_k.laufnummer);
  if v_art = 'rollwagen' then
    return jsonb_build_object('ergebnis', 'rollwagen', 'farbe', 'gelb', 'meldung', v_titel || ': das Etikett kommt bei Rollwagen im Voraus in die Liste «Zu drucken» auf «Heute».');
  end if;
  if v_k.zustand = 'aufgeloest' then
    return jsonb_build_object('ergebnis', 'aufgeloest', 'farbe', 'rot', 'meldung', v_titel || ' ist aufgelöst.');
  end if;
  if v_art = 'palette' then
    select count(*) into v_n from kiste x where x.auf_traeger_id = v_k.id and x.zustand <> 'aufgeloest';
  else
    select (select count(*) from lagereinheit e where e.kiste_id = v_k.id and e.zustand in ('in_kiste', 'verbraucht'))
         + (select count(*) from packliste_abgehakt pa where pa.kiste_id = v_k.id)
      into v_n;
  end if;
  if v_n = 0 then
    return jsonb_build_object('ergebnis', 'leer', 'farbe', 'gelb', 'meldung', v_titel || ' ist leer: kein Etikett gedruckt.');
  end if;
  if v_k.voll_am is not null and not coalesce(p_nochmals, false) then
    return jsonb_build_object('ergebnis', 'schon_gedruckt', 'farbe', 'gelb', 'meldung', 'Das Etikett von ' || v_titel || case when exists (select 1 from druckauftrag d where d.kiste_id = v_k.id and d.zu_drucken and d.status = 'offen')
                                                                             then ' steht schon auf «Heute» unter «Zu drucken».' else ' ist schon gedruckt.' end);
  end if;
  update kiste set voll_am = coalesce(voll_am, now()) where id = v_k.id;
  -- Kiste voll: Etikett in die Liste «Zu drucken» auf «Heute». Palette und ausdrücklicher Druck-Knopf: sofort drucken.
  if v_art <> 'palette' and not coalesce(p_nochmals, false) then
    insert into druckauftrag (kiste_id, zu_drucken, erstellt_von) values (v_k.id, true, p_benutzer);
    return jsonb_build_object('ergebnis', 'zu_drucken', 'farbe', 'gruen',
                              'meldung', v_titel || ' voll: Etikett auf «Heute» unter «Zu drucken».');
  end if;
  -- Wartet das Etikett schon in der Liste, wird dieser Auftrag gedruckt, kein zweiter.
  update druckauftrag d set zu_drucken = false, erstellt_am = now() where d.kiste_id = v_k.id and d.zu_drucken and d.status = 'offen';
  if not found then
    insert into druckauftrag (kiste_id, erstellt_von) values (v_k.id, p_benutzer);
  end if;
  return jsonb_build_object('ergebnis', 'gedruckt', 'farbe', 'gruen',
                            'meldung', v_titel || case when coalesce(p_nochmals, false) then ': Etikett geht an den Drucker.' else ' voll: Etikett geht an den Drucker.' end);
end
$$;
comment on function public.kiste_voll_intern(uuid, uuid, boolean) is 'Kiste oder Palette ist voll: voll_am setzen. Etikett der Kiste in die Liste «Zu drucken» auf «Heute», Etikett der Palette sofort an den Drucker. p_nochmals (Knopf «Etikett drucken») druckt sofort. Leere Kisten und Rollwagen drucken nicht. Ohne Rechteprüfung.';

create or replace function public.rollwagen_jetzt()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_heute date := (now() at time zone 'Europe/Zurich')::date;
  v_n integer;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  v_n := rollwagen_bereitstellen(v_heute, rollwagen_bis(v_heute));
  return jsonb_build_object('angelegt', v_n, 'bis', rollwagen_bis(v_heute),
    'meldung', case when v_n = 0 then 'Alle Services bis ' || to_char(rollwagen_bis(v_heute), 'DD.MM.') || ' haben schon einen Rollwagen.'
                    else v_n || ' Rollwagen angelegt, Etiketten auf «Heute» unter «Zu drucken».' end);
end
$$;
comment on function public.rollwagen_bereitstellen(date, date, uuid) is 'Legt pro Service bestätigter Anlässe im Zeitraum einen Rollwagen an, wenn noch keiner da ist; sein Etikett kommt in die Liste «Zu drucken» auf «Heute». Ohne Rechteprüfung, nur für andere Funktionen.';

-- 4. Liste und Druckbefehl ---------------------------------------------------------------------------------------------
-- Nur, was noch gebraucht wird: Kiste noch in Hünenberg oder unterwegs, Service nicht vorbei.
create view public.etikett_zu_drucken with (security_invoker = true) as
select d.id as druckauftrag_id, d.erstellt_am, k.kiste_id, k.code, k.titel, k.gebinde_art, k.laufnummer,
       case when not k.traeger then nullif(concat_ws(' · ', k.produkt, case when k.beutel > 0 then k.beutel || ' Beutel' end), '') end as inhalt,
       k.anlass_id, k.anlass, k.service_id, k.service, k.datum, k.reihenfolge
from druckauftrag d join etikett_kiste k on k.kiste_id = d.kiste_id
where d.zu_drucken and d.status = 'offen'
  and k.zustand in ('offen', 'verladen')
  and (k.datum is null or k.datum >= (now() at time zone 'Europe/Zurich')::date);
comment on view public.etikett_zu_drucken is 'Liste «Zu drucken» auf «Heute»: Etiketten von Kisten, Kühlboxen, Beipacks und Rollwagen, die auf den Druckbefehl warten. Der Inhalt auf dem Etikett ist der Stand beim Drucken.';
revoke all on public.etikett_zu_drucken from anon, authenticated;
grant select on public.etikett_zu_drucken to authenticated;

create function public.etiketten_drucken(p_auftraege uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung, Kisten-Etiketten zu drucken.' using errcode = '42501';
  end if;
  -- Gedruckt wird in der Reihenfolge der Liste: der Druckdienst holt nach erstellt_am. Ein doppelter Klick findet nichts mehr.
  update druckauftrag d set zu_drucken = false, erstellt_am = now() + x.nr * interval '1 microsecond'
  from unnest(p_auftraege) with ordinality x(id, nr)
  where d.id = x.id and d.zu_drucken and d.status = 'offen';
  get diagnostics v_n = row_count;
  return v_n;
end
$$;
comment on function public.etiketten_drucken(uuid[]) is 'Schickt Etiketten aus der Liste «Zu drucken» in der übergebenen Reihenfolge an den Drucker. Ergebnis: Anzahl; schon gedruckte zählen nicht.';
revoke execute on function public.etiketten_drucken(uuid[]) from public, anon;
grant execute on function public.etiketten_drucken(uuid[]) to authenticated;

create or replace function public.druckauftrag_nochmals(p_auftrag uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  a druckauftrag%rowtype;
  v_neu uuid;
begin
  select * into a from druckauftrag d where d.id = p_auftrag for update;
  if not found then
    raise exception 'Druckauftrag nicht gefunden';
  end if;
  if a.lagereinheit_id is not null and not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Beutel-Etiketten zu drucken';
  end if;
  if a.kiste_id is not null and not lager_recht('packen') then
    raise exception 'Keine Berechtigung, Kisten-Etiketten zu drucken';
  end if;
  -- Wartet das Etikett noch in der Liste «Zu drucken», wird es jetzt gedruckt, statt ein zweites anzulegen.
  if a.zu_drucken and a.status = 'offen' then
    update druckauftrag d set zu_drucken = false, erstellt_am = now() where d.id = a.id;
    return a.id;
  end if;
  insert into druckauftrag (lagereinheit_id, kiste_id, variante, zpl, erstellt_von)
  values (a.lagereinheit_id, a.kiste_id, a.variante, case when a.lagereinheit_id is not null then a.zpl end, (select auth.uid()))
  returning id into v_neu;
  return v_neu;
end;
$$;
