-- Rückschub nach dem Anlass (02.12.2026).
-- Wunsch Dominik (02.12.2026): «Auch ein Rückschub von Artikeln muss sichergestellt werden.» Bisher ging Ware nur zurück
-- ins Lager, wenn ihre Kiste nie verladen wurde (Spezifikation, offener Punkt 7 «Rückläufer»).
--
-- Regeln Dominik (02.12.2026), pro zurückgescanntem Beutel:
--   * gekühlt (und Economat): zurück ins Lager, gleiches Verbrauchsdatum
--   * TK, noch gefroren: zurück, gleiches Verbrauchsdatum
--   * TK aufgetaut: entsorgen
--   * TK Hot-Fill (Produktionssystem HF) aufgetaut: zurück, höchstens 20 Tage ab dem Datum des Auftauens
--     («ab Datum Auftauen», 02.12.2026). Annahme: nie über das bisherige Verbrauchsdatum hinaus. Neues Etikett.
-- Abgelaufene Beutel werden entsorgt. Das Entsorgen nach diesen Regeln darf, wer packen darf (Regel, kein Ermessen);
-- von Hand entsorgen bleibt den Admins.
-- Positionen ohne Etikett (Zukauf usw.) bekommen eine Restmenge, die zurückkam.
--
--  1. lagerbewegung.art 'rueckschub'; lagereinheit.verbrauchen_bis_neu, aufgetaut_am
--  2. Verbrauchsdatum pro Beutel: lager_einheit, etikett_beutel, etikett_kiste, beutel_einpacken
--  3. beutel_rueckschub
--  4. rueckschub_rest, rest_erfassen
--  5. rueckschub_position

-- 1. Spalten ------------------------------------------------------------------------------------------------------
alter table public.lagerbewegung drop constraint lagerbewegung_art_check;
alter table public.lagerbewegung add constraint lagerbewegung_art_check
  check (art in ('eingang', 'eingepackt', 'ausgepackt', 'verbraucht', 'entsorgt', 'korrektur', 'rueckschub'));

alter table public.lagereinheit add column verbrauchen_bis_neu date;
alter table public.lagereinheit add column aufgetaut_am date;
comment on column public.lagereinheit.verbrauchen_bis_neu is 'Eigenes Verbrauchsdatum dieses Beutels, wenn es von der Charge abweicht (Rückschub: Hot-Fill aufgetaut, 20 Tage ab Auftauen). Leer: Datum der Charge.';
comment on column public.lagereinheit.aufgetaut_am is 'Tag, an dem der TK-Beutel aufgetaut wurde (Rückschub). Grundlage für verbrauchen_bis_neu.';

-- 2. Verbrauchsdatum pro Beutel -----------------------------------------------------------------------------------
-- Gleiche Spalten wie bisher, verbrauchen_bis = eigenes Datum des Beutels oder das der Charge. Neue Spalten am Ende.
create or replace view public.lager_einheit with (security_invoker = true) as
select e.id as lagereinheit_id, e.seriennummer, e.laufnummer, e.menge, e.einheit, e.zustand, e.erstellt_am,
       c.id as charge_id, c.produziert_am, coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis, c.datum_annahme, c.saison_id, c.welle_nr,
       coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) - (now() at time zone 'Europe/Zurich')::date as tage_bis_ablauf,
       coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) < (now() at time zone 'Europe/Zurich')::date as abgelaufen,
       p.id as produkt_id, p.nr as produkt_nr, 'P' || lpad(p.nr::text, 4, '0') as produkt_code, p.name as produkt, p.kategorie,
       c.komponente_id,
       case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end as lagerung,
       (select b.grund from lagerbewegung b where b.lagereinheit_id = e.id and b.art = 'entsorgt' order by b.zeitpunkt desc limit 1) as entsorgt_grund,
       c.haltbarkeit_tage, z.haltbarkeit_tage as haltbarkeit_heute,
       c.haltbarkeit_tage is distinct from z.haltbarkeit_tage as haltbarkeit_abweichend,
       e.aufgetaut_am, e.verbrauchen_bis_neu is not null as datum_eigen
from lagereinheit e
join charge c on c.id = e.charge_id
join produkt p on p.id = c.produkt_id
join komponente k on k.id = c.komponente_id
join komponente_zuteilung z on z.id = c.komponente_id;

create or replace view public.etikett_beutel with (security_invoker = true) as
select e.id as lagereinheit_id, e.seriennummer, e.laufnummer, e.menge, e.einheit, e.zustand,
       (select count(*)::int from lagereinheit x where x.charge_id = c.id) as beutel_in_charge,
       c.id as charge_id, c.produziert_am, coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis, c.datum_annahme,
       p.id as produkt_id, p.nr as produkt_nr, 'P' || lpad(p.nr::text, 4, '0') as produkt_code, p.name as produkt, p.kategorie,
       k.lager_tk as tk,
       case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end as lagerung,
       (select string_agg(ra.name, ', ' order by ra.reihenfolge) from regenerationsart ra where ra.code = any (k.regeneration)) as regeneration,
       'siehe Rezept'::text as allergene,
       'https://gamma.atoll-os.com/e/?p=' || p.nr || '&s=' || e.seriennummer as qr_text,
       ko.name as koch,
       e.aufgetaut_am
from lagereinheit e
join charge c on c.id = e.charge_id
join produkt p on p.id = c.produkt_id
join komponente k on k.id = c.komponente_id
left join koch ko on ko.id = e.koch_id;

create or replace view public.etikett_kiste with (security_invoker = true) as
select ki.id as kiste_id, ki.code, ki.laufnummer, ki.zustand, ki.erstellt_am,
       (select count(*)::int from kiste x where x.service_id = ki.service_id and x.zustand <> 'aufgeloest') as kisten_im_spiel,
       ki.service_id, sv.name as service, sv.reihenfolge, sv.datum,
       sv.anlass_id, a.name as anlass, ml.name as menuelinie,
       ki.produkt_id,
       case when gb.art = 'kuehlbox' then case when pr.produkte = 1 then pr.erster_code end
            else 'P' || lpad(p.nr::text, 4, '0') end as produkt_code,
       case when gb.art = 'kuehlbox' then pr.namen else p.name end as produkt,
       coalesce(i.beutel, 0) as beutel, i.menge_text, i.fruehestes_datum, i.lagerung, coalesce(i.zu_klaeren, 0) as zu_klaeren,
       'https://gamma.atoll-os.com/e/?k=' || ki.code as qr_text,
       ki.gebinde_id, gb.name as gebinde, coalesce(gb.art, 'ifco') as gebinde_art, coalesce(pr.produkte, 0) as produkte
from kiste ki
join service sv on sv.id = ki.service_id
join anlass a on a.id = sv.anlass_id
left join menuelinie ml on ml.id = sv.menuelinie_id
left join produkt p on p.id = ki.produkt_id
left join gebinde gb on gb.id = ki.gebinde_id
left join lateral (
  select count(distinct c.produkt_id)::int as produkte, string_agg(distinct pp.name, ', ') as namen,
         min('P' || lpad(pp.nr::text, 4, '0')) as erster_code
  from lagereinheit e join charge c on c.id = e.charge_id join produkt pp on pp.id = c.produkt_id
  where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
) pr on true
left join lateral (
  select sum(m.beutel)::int as beutel, string_agg(trim_scale(m.menge)::text || ' ' || m.einheit, ' + ' order by m.einheit) as menge_text,
         min(m.fruehestes) as fruehestes_datum, sum(m.zu_klaeren)::int as zu_klaeren,
         (select string_agg(distinct case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end, ', ')
          from lagereinheit e join charge c on c.id = e.charge_id join komponente k on k.id = c.komponente_id
          where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')) as lagerung
  from (
    select e.einheit, count(*) as beutel, sum(e.menge) as menge, min(coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis)) as fruehestes,
           count(*) filter (where e.klaeren is not null) as zu_klaeren
    from lagereinheit e join charge c on c.id = e.charge_id
    where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
    group by e.einheit
  ) m
) i on true;

-- beutel_einpacken wie in Migration 49, Verbrauchsdatum pro Beutel (v_bis statt v_charge.verbrauchen_bis).
create or replace function public.beutel_einpacken(
  p_seriennummer text, p_kiste text, p_bestaetigt boolean default false,
  p_zeitpunkt timestamptz default now(), p_ohne_netz boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_benutzer uuid := auth.uid();
  v_zeit timestamptz := least(coalesce(p_zeitpunkt, now()), now());
  v_tag date := (least(coalesce(p_zeitpunkt, now()), now()) at time zone 'Europe/Zurich')::date;
  v_kiste kiste%rowtype;
  v_einheit lagereinheit%rowtype;
  v_charge charge%rowtype;
  v_service service%rowtype;
  v_produkt text;
  v_bis date;
  v_soll numeric;
  v_im_bedarf boolean;
  v_ist numeric;
  v_aelter record;
  v_code text;          -- Ergebnis, das gegen das Einpacken spricht
  v_meldung text;
  v_rot boolean := false;
  v_hinweise jsonb := '[]'::jsonb;
  v_alt_kiste uuid;
  v_netto numeric;
  v_max numeric;
  v_gebinde text;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;

  select * into v_kiste from kiste k where k.code = upper(btrim(p_kiste)) for update;
  if not found then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'eingepackt', false, 'meldung', 'Unbekannte Kiste.');
  end if;
  select * into v_einheit from lagereinheit e where e.seriennummer = upper(btrim(p_seriennummer)) for update;
  if not found then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'eingepackt', false, 'meldung', 'Unbekannter Code.', 'kiste', kiste_stand(v_kiste.id));
  end if;
  select * into v_charge from charge c where c.id = v_einheit.charge_id;
  select * into v_service from service s where s.id = v_kiste.service_id;
  select p.name into v_produkt from produkt p where p.id = v_charge.produkt_id;
  v_bis := coalesce(v_einheit.verbrauchen_bis_neu, v_charge.verbrauchen_bis);

  -- Schon in dieser Kiste: nichts ändern. Mit Bestätigung gilt ein «zu klären» als geklärt.
  if v_einheit.zustand = 'in_kiste' and v_einheit.kiste_id = v_kiste.id then
    if v_einheit.klaeren is not null and p_bestaetigt and not p_ohne_netz then
      update lagereinheit set klaeren = null where id = v_einheit.id;
      insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
      values (v_einheit.id, 'korrektur', 'geklärt: ' || v_einheit.klaeren, v_zeit, v_benutzer, v_kiste.id);
      return jsonb_build_object('ergebnis', 'bestaetigt', 'farbe', 'gruen', 'eingepackt', true,
                                'meldung', v_produkt || ' bleibt in der Kiste, geklärt.', 'kiste', kiste_stand(v_kiste.id));
    end if;
    return jsonb_build_object('ergebnis', 'schon_in_kiste', 'farbe', 'gelb', 'eingepackt', false,
                              'meldung', 'Beutel ist schon in dieser Kiste, schon gezählt.', 'kiste', kiste_stand(v_kiste.id));
  end if;

  -- Was auch ohne Netz nie eingebucht wird.
  if v_kiste.zustand in ('abgeschlossen', 'aufgeloest') then
    return jsonb_build_object('ergebnis', 'kiste_nicht_offen', 'farbe', 'rot', 'eingepackt', false,
                              'meldung', 'Kiste ist ' || case v_kiste.zustand when 'abgeschlossen' then 'abgeschlossen' else 'aufgelöst' end || '.', 'kiste', kiste_stand(v_kiste.id));
  end if;
  if v_einheit.zustand in ('verbraucht', 'entsorgt') then
    return jsonb_build_object('ergebnis', v_einheit.zustand, 'farbe', 'rot', 'eingepackt', false,
                              'meldung', 'Beutel ist ' || v_einheit.zustand || '.', 'kiste', kiste_stand(v_kiste.id));
  end if;

  -- Rot: wird mit Netz nicht eingepackt. Die erste zutreffende Prüfung zählt.
  if v_kiste.zustand <> 'offen' then
    v_code := 'kiste_nicht_offen'; v_meldung := 'Kiste ist schon verladen.'; v_rot := true;
  elsif v_einheit.zustand = 'in_kiste' then
    v_code := 'andere_kiste';
    v_meldung := 'Beutel ist in einer anderen Kiste (' || (select k.code from kiste k where k.id = v_einheit.kiste_id) || ').';
    v_rot := true;
  elsif v_kiste.produkt_id is not null and v_kiste.produkt_id <> v_charge.produkt_id then
    v_code := 'anderes_produkt';
    v_meldung := 'Anderes Produkt als in der Kiste (' || (select p.name from produkt p where p.id = v_kiste.produkt_id) || ').';
    v_rot := true;
  elsif v_bis < greatest(coalesce(v_service.datum, v_tag), v_tag) then
    v_code := 'abgelaufen';
    v_meldung := 'Verbrauchsdatum ' || to_char(v_bis, 'DD.MM.YYYY')
                 || case when v_service.datum is not null and v_bis < v_service.datum
                         then ' liegt vor dem Service-Datum ' || to_char(v_service.datum, 'DD.MM.YYYY') || '.' else ' ist abgelaufen.' end;
    v_rot := true;
  end if;

  -- Gelb mit Bestätigung: nicht im Bedarf, Soll erreicht.
  if v_code is null then
    select s.soll, true into v_soll, v_im_bedarf from packliste_soll s
    where s.service_id = v_kiste.service_id and s.produkt_id = v_charge.produkt_id and s.einheit = v_einheit.einheit;
    v_im_bedarf := coalesce(v_im_bedarf, false);
    select coalesce(sum(e.menge), 0) into v_ist
    from lagereinheit e join kiste k on k.id = e.kiste_id join charge c on c.id = e.charge_id
    where k.service_id = v_kiste.service_id and c.produkt_id = v_charge.produkt_id and e.einheit = v_einheit.einheit
      and e.zustand in ('in_kiste', 'verbraucht');
    if not v_im_bedarf then
      v_code := 'nicht_im_bedarf'; v_meldung := v_produkt || ' steht nicht im Bedarf dieses Spiels. Als «zusätzlich» einpacken?';
    elsif v_soll is not null and v_ist >= v_soll then
      v_code := 'soll_erreicht';
      v_meldung := 'Soll ist schon erreicht (' || trim_scale(v_ist)::text || ' von ' || trim_scale(v_soll)::text || ' ' || v_einheit.einheit || '). Trotzdem einpacken?';
    end if;
  end if;

  if v_code is not null and not p_ohne_netz and (v_rot or not p_bestaetigt) then
    return jsonb_build_object('ergebnis', v_code, 'farbe', case when v_rot then 'rot' else 'gelb' end, 'eingepackt', false,
                              'meldung', v_meldung, 'bestaetigung', not v_rot, 'kiste', kiste_stand(v_kiste.id));
  end if;

  -- Hinweise, die nicht sperren.
  if v_service.datum is null then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'service_ohne_datum', 'text', 'Service ohne Datum: Verbrauchsdatum nur gegen heute geprüft.');
  end if;
  select e.seriennummer, coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis into v_aelter
  from lagereinheit e join charge c on c.id = e.charge_id
  where c.produkt_id = v_charge.produkt_id and e.zustand = 'im_lager' and e.id <> v_einheit.id
    and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) < v_bis
    and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= greatest(coalesce(v_service.datum, v_tag), v_tag)
  order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), e.seriennummer limit 1;
  if found then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'aelterer_beutel',
      'text', 'Älterer Beutel im Lager: ' || v_aelter.seriennummer || ', bis ' || to_char(v_aelter.verbrauchen_bis, 'DD.MM.YYYY') || '.');
  end if;

  -- Einpacken. Ohne Netz aus einer anderen Kiste: dort auspacken, hier einpacken.
  if v_einheit.zustand = 'in_kiste' then
    v_alt_kiste := v_einheit.kiste_id;
    insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
    values (v_einheit.id, 'ausgepackt', 'ohne Netz in eine andere Kiste gescannt', v_zeit, v_benutzer, v_alt_kiste);
  end if;
  update lagereinheit set zustand = 'in_kiste', kiste_id = v_kiste.id,
         klaeren = case when p_ohne_netz and v_code is not null and not (p_bestaetigt and not v_rot) then v_code end
  where id = v_einheit.id;
  insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
  values (v_einheit.id, 'eingepackt',
          nullif(concat_ws('; ', case when p_ohne_netz then 'ohne Netz gescannt' end,
                                 case v_code when 'nicht_im_bedarf' then 'zusätzlich' when 'soll_erreicht' then 'über dem Soll' else v_code end), ''),
          v_zeit, v_benutzer, v_kiste.id);
  if v_kiste.produkt_id is null then
    update kiste set produkt_id = v_charge.produkt_id where id = v_kiste.id;
  end if;
  if v_alt_kiste is not null and not exists (select 1 from lagereinheit e where e.kiste_id = v_alt_kiste and e.zustand = 'in_kiste') then
    update kiste set produkt_id = null where id = v_alt_kiste;
  end if;

  -- Höchstbeladung des Gebindes laut Hersteller: warnt nur, sperrt nichts. Beutel in Stück haben kein Gewicht und zählen nicht.
  select g.netto_kg, gb.max_beladung_kg, gb.name into v_netto, v_max, v_gebinde
  from kiste_gewicht g join gebinde gb on gb.id = g.gebinde_id where g.kiste_id = v_kiste.id;
  if v_max is not null and v_netto > v_max then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'ueber_hoechstbeladung',
      'text', 'Kiste über der Höchstbeladung: ' || trim_scale(v_netto)::text || ' kg, erlaubt ' || trim_scale(v_max)::text || ' kg (' || v_gebinde || ').');
  end if;

  if p_ohne_netz and v_code is not null and not (p_bestaetigt and not v_rot) then
    return jsonb_build_object('ergebnis', v_code, 'farbe', case when v_rot then 'rot' else 'gelb' end, 'eingepackt', true, 'klaeren', true,
                              'meldung', 'Eingebucht, zu klären: ' || v_meldung, 'hinweise', v_hinweise, 'kiste', kiste_stand(v_kiste.id));
  end if;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', case when jsonb_array_length(v_hinweise) > 0 or v_code is not null then 'gelb' else 'gruen' end,
                            'eingepackt', true,
                            'meldung', v_produkt || case v_code when 'nicht_im_bedarf' then ' zusätzlich eingepackt.' when 'soll_erreicht' then ' über dem Soll eingepackt.' else ' eingepackt.' end,
                            'hinweise', v_hinweise, 'kiste', kiste_stand(v_kiste.id),
                            'soll', v_soll, 'ist', v_ist + v_einheit.menge, 'einheit', v_einheit.einheit);
end
$$;

-- 3. Beutel zurückscannen -----------------------------------------------------------------------------------------
-- Antwort wie bei den Scan-Funktionen (ergebnis, farbe, meldung). Bei TK-Ware ohne Angabe p_aufgetaut kommt eine Frage
-- zurück (frage: 'aufgetaut'), nichts wird gebucht. p_aufgetaut_am: Tag des Auftauens, sonst der Service-Tag, sonst heute.
-- Der Service des Beutels ist der Service der Kiste, in die er zuletzt eingepackt wurde.
create function public.beutel_rueckschub(
  p_seriennummer text, p_service uuid, p_aufgetaut boolean default null, p_aufgetaut_am date default null,
  p_zeitpunkt timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_benutzer uuid := auth.uid();
  v_zeit timestamptz := least(coalesce(p_zeitpunkt, now()), now());
  v_tag date := (least(coalesce(p_zeitpunkt, now()), now()) at time zone 'Europe/Zurich')::date;
  v_einheit lagereinheit%rowtype;
  v_charge charge%rowtype;
  v_komp komponente%rowtype;
  v_service service%rowtype;
  v_kiste kiste%rowtype;
  v_produkt text;
  v_bis date;
  v_neu date;
  v_auftau date;
  v_hf boolean;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_einheit from lagereinheit e where e.seriennummer = upper(btrim(p_seriennummer)) for update;
  if not found then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'zurueck', false, 'meldung', 'Unbekannter Code.');
  end if;
  select * into v_charge from charge c where c.id = v_einheit.charge_id;
  select * into v_komp from komponente k where k.id = v_charge.komponente_id;
  select p.name into v_produkt from produkt p where p.id = v_charge.produkt_id;
  select * into v_service from service s where s.id = p_service;

  -- Kiste, mit der der Beutel zuletzt weg ist.
  select k.* into v_kiste from lagerbewegung b join kiste k on k.id = b.kiste_id
  where b.lagereinheit_id = v_einheit.id and b.art = 'eingepackt'
  order by b.zeitpunkt desc limit 1;
  if v_kiste.id is null or v_kiste.service_id <> p_service then
    return jsonb_build_object('ergebnis', 'anderes_spiel', 'farbe', 'rot', 'zurueck', false,
                              'meldung', v_produkt || ' war nicht in einer Kiste dieses Services.');
  end if;
  if v_einheit.zustand = 'entsorgt' then
    return jsonb_build_object('ergebnis', 'entsorgt', 'farbe', 'rot', 'zurueck', false, 'meldung', v_produkt || ' ist schon entsorgt.');
  end if;
  if v_einheit.zustand = 'im_lager' then
    return jsonb_build_object('ergebnis', 'schon_zurueck', 'farbe', 'gelb', 'zurueck', false, 'meldung', v_produkt || ' ist schon im Lager, schon gezählt.');
  end if;

  v_bis := coalesce(v_einheit.verbrauchen_bis_neu, v_charge.verbrauchen_bis);
  v_hf := 'HF' = any (v_komp.produktion);

  -- Abgelaufen: entsorgen.
  if v_bis < v_tag then
    update lagereinheit set zustand = 'entsorgt', klaeren = null where id = v_einheit.id;
    insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
    values (v_einheit.id, 'entsorgt', 'Rückschub: Verbrauchsdatum ' || to_char(v_bis, 'DD.MM.YYYY') || ' abgelaufen', v_zeit, v_benutzer, v_kiste.id);
    return jsonb_build_object('ergebnis', 'entsorgen', 'farbe', 'rot', 'zurueck', false, 'entsorgt', true,
                              'meldung', 'Entsorgen: ' || v_produkt || ', Verbrauchsdatum ' || to_char(v_bis, 'DD.MM.YYYY') || ' abgelaufen.');
  end if;

  if v_komp.lager_tk and p_aufgetaut is null then
    return jsonb_build_object('ergebnis', 'frage_aufgetaut', 'farbe', 'gelb', 'zurueck', false, 'frage', 'aufgetaut', 'hot_fill', v_hf,
                              'meldung', v_produkt || ' ist TK-Ware: noch gefroren oder aufgetaut?');
  end if;

  if v_komp.lager_tk and p_aufgetaut and not v_hf then
    update lagereinheit set zustand = 'entsorgt', klaeren = null where id = v_einheit.id;
    insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
    values (v_einheit.id, 'entsorgt', 'Rückschub: TK-Ware aufgetaut', v_zeit, v_benutzer, v_kiste.id);
    return jsonb_build_object('ergebnis', 'entsorgen', 'farbe', 'rot', 'zurueck', false, 'entsorgt', true,
                              'meldung', 'Entsorgen: ' || v_produkt || ' ist aufgetaute TK-Ware.');
  end if;

  if v_komp.lager_tk and p_aufgetaut and v_hf then
    v_auftau := least(coalesce(p_aufgetaut_am, v_service.datum, v_tag), v_tag);
    v_neu := least(v_bis, v_auftau + 20);
    if v_neu < v_tag then
      update lagereinheit set zustand = 'entsorgt', klaeren = null, aufgetaut_am = v_auftau where id = v_einheit.id;
      insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
      values (v_einheit.id, 'entsorgt', 'Rückschub: Hot-Fill aufgetaut am ' || to_char(v_auftau, 'DD.MM.YYYY') || ', 20 Tage vorbei', v_zeit, v_benutzer, v_kiste.id);
      return jsonb_build_object('ergebnis', 'entsorgen', 'farbe', 'rot', 'zurueck', false, 'entsorgt', true,
                                'meldung', 'Entsorgen: ' || v_produkt || ', aufgetaut am ' || to_char(v_auftau, 'DD.MM.YYYY') || ', 20 Tage sind vorbei.');
    end if;
    update lagereinheit set zustand = 'im_lager', kiste_id = null, klaeren = null, aufgetaut_am = v_auftau, verbrauchen_bis_neu = v_neu
    where id = v_einheit.id;
    insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
    values (v_einheit.id, 'rueckschub', 'Hot-Fill aufgetaut am ' || to_char(v_auftau, 'DD.MM.YYYY') || ': verbrauchen bis ' || to_char(v_neu, 'DD.MM.YYYY')
            || case when v_neu < v_auftau + 20 then ' (bisheriges Datum)' else ' (20 Tage ab Auftauen)' end, v_zeit, v_benutzer, v_kiste.id);
    insert into druckauftrag (lagereinheit_id, erstellt_von) values (v_einheit.id, v_benutzer);
    return jsonb_build_object('ergebnis', 'zurueck_neues_datum', 'farbe', 'gelb', 'zurueck', true, 'neues_etikett', true, 'verbrauchen_bis', v_neu,
                              'meldung', v_produkt || ' zurück ins Lager, neues Etikett: verbrauchen bis ' || to_char(v_neu, 'DD.MM.YYYY') || '.');
  end if;

  -- Gekühlt, Economat oder TK noch gefroren: zurück mit gleichem Datum.
  update lagereinheit set zustand = 'im_lager', kiste_id = null, klaeren = null where id = v_einheit.id;
  insert into lagerbewegung (lagereinheit_id, art, grund, zeitpunkt, benutzer, kiste_id)
  values (v_einheit.id, 'rueckschub', case when v_komp.lager_tk then 'TK, gefroren zurück' else 'zurück mit gleichem Datum' end, v_zeit, v_benutzer, v_kiste.id);
  if v_kiste.zustand = 'offen' and not exists (select 1 from lagereinheit e where e.kiste_id = v_kiste.id and e.zustand = 'in_kiste') then
    update kiste set produkt_id = null where id = v_kiste.id;
  end if;
  return jsonb_build_object('ergebnis', 'zurueck', 'farbe', 'gruen', 'zurueck', true, 'verbrauchen_bis', v_bis,
                            'meldung', v_produkt || ' zurück ins Lager, verbrauchen bis ' || to_char(v_bis, 'DD.MM.YYYY') || '.');
end
$$;
comment on function public.beutel_rueckschub(text, uuid, boolean, date, timestamptz) is 'Rückschub nach dem Anlass, Regeln Dominik 02.12.2026: gekühlt und TK gefroren zurück mit gleichem Datum; TK aufgetaut entsorgen; TK Hot-Fill aufgetaut zurück, höchstens 20 Tage ab Auftauen, mit neuem Etikett; abgelaufen entsorgen.';
revoke execute on function public.beutel_rueckschub(text, uuid, boolean, date, timestamptz) from public, anon;
grant execute on function public.beutel_rueckschub(text, uuid, boolean, date, timestamptz) to authenticated;

-- 4. Restmenge der Positionen ohne Etikett ------------------------------------------------------------------------
create table public.rueckschub_rest (
  id            uuid primary key default gen_random_uuid(),
  service_id    uuid not null references public.service(id) on delete cascade,
  komponente_id uuid not null references public.komponente(id) on delete cascade,
  einheit       text not null,
  menge         numeric not null check (menge >= 0),
  erfasst_am    timestamptz not null default now(),
  erfasst_von   uuid references auth.users(id) on delete set null,
  unique (service_id, komponente_id, einheit)
);
comment on table public.rueckschub_rest is 'Rückschub: Restmenge einer Position ohne Etikett (Zukauf, z.B. Milch), die nach dem Anlass zurückkam. 0 = nichts zurück. Nur über rest_erfassen.';
create index on public.rueckschub_rest (komponente_id);
create index on public.rueckschub_rest (erfasst_von);
alter table public.rueckschub_rest enable row level security;
create policy lesen on public.rueckschub_rest for select to authenticated using (true);
revoke all on public.rueckschub_rest from anon;
revoke insert, update, delete, truncate on public.rueckschub_rest from authenticated;

create function public.rest_erfassen(p_service uuid, p_komponente uuid, p_einheit text, p_menge numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  if p_menge is null or p_menge < 0 then
    return jsonb_build_object('ergebnis', 'menge', 'farbe', 'rot', 'meldung', 'Bitte eine Menge ab 0 eingeben.');
  end if;
  select o.komponente into v_name from packliste_ohne_etikett o
  where o.service_id = p_service and o.komponente_id = p_komponente and o.einheit = p_einheit;
  if not found then
    return jsonb_build_object('ergebnis', 'nicht_auf_liste', 'farbe', 'rot', 'meldung', 'Diese Position steht nicht auf der Packliste dieses Services.');
  end if;
  insert into rueckschub_rest (service_id, komponente_id, einheit, menge, erfasst_von)
  values (p_service, p_komponente, p_einheit, p_menge, auth.uid())
  on conflict (service_id, komponente_id, einheit)
  do update set menge = excluded.menge, erfasst_am = now(), erfasst_von = excluded.erfasst_von;
  return jsonb_build_object('ergebnis', 'erfasst', 'farbe', 'gruen',
                            'meldung', v_name || ': ' || trim_scale(p_menge)::text || ' ' || p_einheit || ' zurück erfasst.');
end
$$;
comment on function public.rest_erfassen(uuid, uuid, text, numeric) is 'Rückschub: Restmenge einer Position ohne Etikett erfassen oder ändern (0 = nichts zurück).';
revoke execute on function public.rest_erfassen(uuid, uuid, text, numeric) from public, anon;
grant execute on function public.rest_erfassen(uuid, uuid, text, numeric) to authenticated;

-- 5. Liste für den Rückschub --------------------------------------------------------------------------------------
-- Pro Service und Produkt: Beutel, die mitgingen (zuletzt in eine Kiste des Services eingepackt), davon zurück, entsorgt,
-- noch offen (in der Kiste oder beim Abschluss verbraucht). Dazu die abgehakten Positionen ohne Etikett mit Restmenge.
create view public.rueckschub_position with (security_invoker = true) as
with weg as (
  select distinct on (b.lagereinheit_id) b.lagereinheit_id, ki.service_id, b.zeitpunkt
  from lagerbewegung b join kiste ki on ki.id = b.kiste_id
  where b.art = 'eingepackt'
  order by b.lagereinheit_id, b.zeitpunkt desc
), beutel as (
  select w.service_id, c.produkt_id, e.einheit, e.id, e.menge, e.zustand,
         exists (select 1 from lagerbewegung r where r.lagereinheit_id = e.id and r.zeitpunkt >= w.zeitpunkt
                 and (r.art = 'rueckschub' or (r.art = 'entsorgt' and r.grund like 'Rückschub%'))) as rueckschub
  from weg w join lagereinheit e on e.id = w.lagereinheit_id join charge c on c.id = e.charge_id
)
select 'b:' || b.produkt_id || ':' || b.einheit as position, 'beutel' as art, b.service_id, b.produkt_id, null::uuid as komponente_id,
       p.name, 'P' || lpad(p.nr::text, 4, '0') as code, b.einheit,
       count(*)::int as mitgenommen,
       count(*) filter (where b.zustand = 'im_lager' and b.rueckschub)::int as zurueck,
       count(*) filter (where b.zustand = 'entsorgt' and b.rueckschub)::int as entsorgt,
       count(*) filter (where b.zustand in ('in_kiste', 'verbraucht'))::int as offen,
       sum(b.menge) filter (where b.zustand = 'im_lager' and b.rueckschub) as menge_zurueck,
       null::numeric as menge_mit,
       count(*) filter (where b.zustand in ('in_kiste', 'verbraucht')) = 0 as erledigt,
       count(*) || ' Beutel mitgenommen; ' || count(*) filter (where b.zustand = 'im_lager' and b.rueckschub) || ' zurück ins Lager, '
         || count(*) filter (where b.zustand = 'entsorgt' and b.rueckschub) || ' entsorgt, '
         || count(*) filter (where b.zustand in ('in_kiste', 'verbraucht')) || ' nicht zurückgescannt (gelten beim Abschluss als verbraucht)'
         || case when count(*) filter (where b.zustand = 'im_lager' and not b.rueckschub) > 0
                 then '; ' || count(*) filter (where b.zustand = 'im_lager' and not b.rueckschub) || ' vor dem Verladen ausgepackt' else '' end as herleitung
from beutel b join produkt p on p.id = b.produkt_id
group by b.service_id, b.produkt_id, b.einheit, p.name, p.nr
union all
select 'a:' || a.komponente_id || ':' || a.einheit, 'abhaken', a.service_id, k.produkt_id, a.komponente_id,
       o.komponente, null, a.einheit,
       null, null, null, null,
       r.menge, o.menge,
       r.id is not null,
       'abgehakt beim Packen, mitgenommen ' || coalesce(trim_scale(o.menge)::text, '[Menge]') || ' ' || a.einheit || '; '
         || coalesce('zurück ' || trim_scale(r.menge)::text || ' ' || a.einheit || ' (erfasst ' || to_char(r.erfasst_am at time zone 'Europe/Zurich', 'DD.MM.YYYY') || ')', 'Restmenge noch nicht erfasst')
from packliste_abgehakt a
join packliste_ohne_etikett o on o.service_id = a.service_id and o.komponente_id = a.komponente_id and o.einheit = a.einheit
join komponente k on k.id = a.komponente_id
left join rueckschub_rest r on r.service_id = a.service_id and r.komponente_id = a.komponente_id and r.einheit = a.einheit;

comment on view public.rueckschub_position is 'Rückschub pro Service: Beutel pro Produkt (mitgenommen, zurück, entsorgt, offen) und abgehakte Positionen ohne Etikett mit Restmenge.';
grant select on public.rueckschub_position to authenticated;
