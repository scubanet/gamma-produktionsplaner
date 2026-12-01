-- Transporttemperatur beim Verladen und bei der Ankunft (01.12.2026).
-- Auftrag Dominik (01.12.2026): Die Temperaturkontrolle des GAMMA-Formulars F 5.4 «Dokumentationsformular für Warenannahme
-- und Transporttemperaturen verderblicher Lebensmittel» gehört in die App, beim Verladen und beim Ankommen.
-- Felder von F 5.4: Datum, Produkt, Abfahrtszeit, Temperatur der Abfahrt (intern im Produkt, °C), Ort und Zeit der
-- Ankunft, Ankunftstemperatur (intern im Produkt, °C), Verantwortlicher (Visum), Bemerkungen; im Kopf Auto und
-- Nummernschild. Gemessen wird als Zufallstest (Stichprobe), nicht jede Kiste.
-- Baut auf Packen und Scannen (Migration 45) auf: gemessen wird eine Kiste; Spiel, Produkt und Transportart kommen aus
-- der Kiste (kiste_gewicht.transportart, Migration 47). Gleiche Regeln wie die Temperaturkontrolle der Kühlstellen
-- (Migration 50): Grenze zum Zeitpunkt der Messung festhalten, Massnahme bei Abweichung Pflicht, nie ändern, Storno
-- nur durch Admin mit Grund.
-- Nicht im Umfang: Spalte «Betriebsende und Lagertemperatur» (Warmhaltung vor Ort, Entscheid Dominik 01.12.2026: muss nicht
-- rein) und Warenannahme von Lieferanten.
--
--  1. transport_grenze: Grenzwert pro Transportart (Annahme, änderbar)
--  2. transporttemperatur: eine Zeile pro Messung
--  3. transport_recht, transporttemperatur_erfassen, transporttemperatur_stornieren
--  4. transporttemperatur_liste, transport_kontrolle (Formular F 5.4), transport_stichprobe (Stand pro Spiel)

-- 1. Grenzwerte pro Transportart ----------------------------------------------------------------------------------
create table public.transport_grenze (
  transportart text primary key check (transportart in ('gekühlt', 'tiefgekühlt', 'ungekühlt')),
  grenze_min   numeric(4,1) check (grenze_min between -40 and 40),
  grenze_max   numeric(4,1) not null check (grenze_max between -40 and 40),
  annahme      boolean not null default true,
  bemerkung    text,
  check (grenze_min is null or grenze_min < grenze_max)
);
comment on table public.transport_grenze is 'Grenze der Kerntemperatur im Produkt beim Verladen und bei der Ankunft, pro Transportart. Gilt für neue Messungen; jede Messung hält die damalige fest.';
comment on column public.transport_grenze.annahme is 'true, solange GAMMA den Wert nicht bestätigt hat. Die App zeigt ihn dann gestrichelt.';

-- Entscheid Dominik (01.12.2026): Grenzen bestätigt; eine Stichprobe pro Spiel, Stufe und Transportart; Warmhaltung vor Ort gehört nicht dazu.
insert into public.transport_grenze (transportart, grenze_min, grenze_max, annahme, bemerkung) values
  ('gekühlt', null, 5.0, false, 'Kerntemperatur gekühlter Speisen beim Transport höchstens +5 °C (gelagert wird bei 0–2 °C). Bestätigt Dominik 01.12.2026.'),
  ('tiefgekühlt', null, -18.0, false, 'Höchstens −18 °C, wie die TK-Lagerung. Bestätigt Dominik 01.12.2026.'),
  ('ungekühlt', null, 18.0, false, 'Economat-Ware höchstens +18 °C, wie das Economat. Bestätigt Dominik 01.12.2026.');

alter table public.transport_grenze enable row level security;
create policy lesen on public.transport_grenze for select to authenticated using (true);
create policy aendern on public.transport_grenze for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()));
revoke all on public.transport_grenze from anon;
revoke insert, delete, truncate on public.transport_grenze from authenticated;

-- 2. Messungen ----------------------------------------------------------------------------------------------------
create table public.transporttemperatur (
  id            uuid primary key default gen_random_uuid(),
  kiste_id      uuid not null references public.kiste(id) on delete restrict,
  -- Aus der Kiste, damit Liste und Stand pro Spiel ohne Umweg filtern.
  service_id    uuid not null references public.service(id) on delete restrict,
  stufe         text not null check (stufe in ('verladen', 'angekommen')),
  gemessen_am   timestamptz not null default now(),
  temperatur    numeric(4,1) not null check (temperatur between -40 and 40),
  -- Stand der Kiste beim Messen: ändert sich der Inhalt später, bleibt die Messung gleich.
  produkt_id    uuid references public.produkt(id) on delete restrict,
  transportart  text check (transportart in ('gekühlt', 'tiefgekühlt', 'ungekühlt')),
  grenze_min    numeric(4,1),
  -- Leer, wenn die Transportart der Kiste fehlt (Lagerart fehlt oder gemischt): dann ohne Prüfung.
  grenze_max    numeric(4,1),
  abweichung    boolean not null,
  massnahme     text,
  -- F 5.4, Kopf: Auto und Nummernschild. Beim Verladen.
  fahrzeug      text check (length(fahrzeug) <= 60),
  -- F 5.4: Ort der Ankunft. Bei der Ankunft, Vorschlag aus dem Anlass.
  ort           text check (length(ort) <= 120),
  visum         text not null check (length(trim(visum)) between 1 and 10),
  bemerkung     text,
  erfasst_von   uuid references auth.users(id) on delete set null,
  storniert_am  timestamptz,
  storniert_von uuid references auth.users(id) on delete set null,
  storno_grund  text,
  check (not abweichung or length(trim(coalesce(massnahme, ''))) > 0),
  check ((storniert_am is null) = (storno_grund is null))
);
comment on table public.transporttemperatur is 'Formular F 5.4: Kerntemperatur einer Kiste (Stichprobe) beim Verladen und bei der Ankunft. Geschrieben nur über transporttemperatur_erfassen und _stornieren; nie geändert oder gelöscht.';
create index on public.transporttemperatur (kiste_id, stufe);
create index on public.transporttemperatur (service_id);
create index on public.transporttemperatur (produkt_id);
create index on public.transporttemperatur (erfasst_von);
create index on public.transporttemperatur (storniert_von);

alter table public.transporttemperatur enable row level security;
-- Lesen alle Stufen, auch «Scannen»: wer verlädt, misst und sieht, was schon gemessen ist.
create policy lesen on public.transporttemperatur for select to authenticated using (true);
revoke all on public.transporttemperatur from anon;
revoke insert, update, delete, truncate on public.transporttemperatur from authenticated;

-- 3. Rechte und Funktionen ----------------------------------------------------------------------------------------
create function public.transport_recht(p_recht text)
returns boolean
language sql
stable
set search_path = public
as $$
  select (select auth.uid()) is not null
     and case p_recht
           when 'erfassen' then lager_recht('packen')
           when 'stornieren' then ist_admin()
           else false
         end;
$$;
comment on function public.transport_recht(text) is 'Rechte der Transporttemperatur: erfassen (wer packen und scannen darf, auch «Scannen»), stornieren (Admin). Grenzwerte ändern Admin und Benutzer (Policy auf transport_grenze).';
revoke execute on function public.transport_recht(text) from public, anon;
grant execute on function public.transport_recht(text) to authenticated;

-- Misst eine Kiste beim Verladen oder bei der Ankunft. p_kiste: Code K-XXXXXX, allein oder in der Adresse des QR-Codes.
-- Antwort wie bei den Scans: farbe (gruen, gelb, rot) und meldung; ein Fehler kommt nur bei falscher Eingabe.
create function public.transporttemperatur_erfassen(
  p_kiste text, p_stufe text, p_temperatur numeric, p_visum text,
  p_fahrzeug text default null, p_ort text default null, p_massnahme text default null, p_bemerkung text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}');
  v_kiste kiste%rowtype;
  v_t numeric(4,1) := round(p_temperatur, 1);
  v_art text;
  v_grenze transport_grenze%rowtype;
  v_abw boolean := false;
  v_ort text := nullif(trim(p_ort), '');
  v_produkt text;
  v_id uuid;
  v_hinweise jsonb := '[]'::jsonb;
begin
  if not transport_recht('erfassen') then
    raise exception 'Keine Berechtigung, Transporttemperaturen zu erfassen.' using errcode = '42501';
  end if;
  if p_stufe is null or p_stufe not in ('verladen', 'angekommen') then
    raise exception 'Stufe: verladen oder angekommen.' using errcode = '22023';
  end if;
  if p_temperatur is null or p_temperatur < -40 or p_temperatur > 40 then
    raise exception 'Temperatur: eine Zahl von −40 bis +40 °C.' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_visum, ''))) not between 1 and 10 then
    raise exception 'Visum: 1 bis 10 Zeichen.' using errcode = '22023';
  end if;
  if length(coalesce(p_fahrzeug, '')) > 60 or length(coalesce(p_ort, '')) > 120 then
    raise exception 'Fahrzeug höchstens 60, Ort höchstens 120 Zeichen.' using errcode = '22023';
  end if;
  select * into v_kiste from kiste k where k.code = v_code;
  if not found then
    raise exception 'Unbekannte Kiste.' using errcode = 'P0002';
  end if;
  if v_kiste.zustand in ('abgeschlossen', 'aufgeloest') then
    raise exception 'Kiste % ist %.', v_kiste.laufnummer, case v_kiste.zustand when 'abgeschlossen' then 'abgeschlossen' else 'aufgelöst' end using errcode = '23514';
  end if;

  select g.transportart into v_art from kiste_gewicht g where g.kiste_id = v_kiste.id;
  if v_art is not null then
    select * into v_grenze from transport_grenze tg where tg.transportart = v_art;
    v_abw := v_t > v_grenze.grenze_max or (v_grenze.grenze_min is not null and v_t < v_grenze.grenze_min);
  else
    v_hinweise := v_hinweise || jsonb_build_object('code', 'ohne_grenze', 'text', 'Transportart der Kiste unbekannt (Lagerart fehlt oder Kiste leer): ohne Grenze erfasst.');
  end if;
  if v_abw and length(trim(coalesce(p_massnahme, ''))) = 0 then
    raise exception 'Abweichung: % °C liegt ausserhalb der Grenze. Bitte die Massnahme eintragen.', v_t using errcode = '23514';
  end if;
  if p_stufe = 'angekommen' and v_ort is null then
    select a.ort into v_ort from service s join anlass a on a.id = s.anlass_id where s.id = v_kiste.service_id;
  end if;
  select p.name into v_produkt from produkt p where p.id = v_kiste.produkt_id;

  insert into transporttemperatur (kiste_id, service_id, stufe, temperatur, produkt_id, transportart, grenze_min, grenze_max, abweichung,
                                   massnahme, fahrzeug, ort, visum, bemerkung, erfasst_von)
  values (v_kiste.id, v_kiste.service_id, p_stufe, v_t, v_kiste.produkt_id, v_art, v_grenze.grenze_min, v_grenze.grenze_max, v_abw,
          nullif(trim(p_massnahme), ''), case when p_stufe = 'verladen' then nullif(trim(p_fahrzeug), '') end,
          case when p_stufe = 'angekommen' then v_ort end, upper(trim(p_visum)), nullif(trim(p_bemerkung), ''), auth.uid())
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'farbe', case when v_abw then 'rot' when jsonb_array_length(v_hinweise) > 0 then 'gelb' else 'gruen' end,
    'abweichung', v_abw, 'temperatur', v_t, 'transportart', v_art, 'hinweise', v_hinweise,
    'meldung', 'Kiste ' || v_kiste.laufnummer || coalesce(' (' || v_produkt || ')', '') || ': '
               || replace(trim_scale(v_t)::text, '-', '−') || ' °C ' || case p_stufe when 'verladen' then 'beim Verladen' else 'bei der Ankunft' end
               || case when v_abw then ' erfasst, Abweichung mit Massnahme.' else ' erfasst.' end);
end;
$$;
comment on function public.transporttemperatur_erfassen(text, text, numeric, text, text, text, text, text) is 'Erfasst die Kerntemperatur einer Kiste beim Verladen oder bei der Ankunft (F 5.4), mit der Grenze ihrer Transportart. Bei Abweichung ist die Massnahme Pflicht.';
revoke execute on function public.transporttemperatur_erfassen(text, text, numeric, text, text, text, text, text) from public, anon;
grant execute on function public.transporttemperatur_erfassen(text, text, numeric, text, text, text, text, text) to authenticated;

create function public.transporttemperatur_stornieren(p_messung uuid, p_grund text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not transport_recht('stornieren') then
    raise exception 'Nur Admins dürfen Messungen stornieren.' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_grund, ''))) = 0 then
    raise exception 'Bitte einen Grund für das Storno angeben.' using errcode = '22023';
  end if;
  update transporttemperatur set storniert_am = now(), storniert_von = auth.uid(), storno_grund = trim(p_grund)
  where id = p_messung and storniert_am is null;
  if not found then
    raise exception 'Messung nicht gefunden oder schon storniert.' using errcode = 'P0002';
  end if;
end;
$$;
comment on function public.transporttemperatur_stornieren(uuid, text) is 'Storniert eine falsch erfasste Transporttemperatur (nur Admin). Die Zeile bleibt mit Grund sichtbar.';
revoke execute on function public.transporttemperatur_stornieren(uuid, text) from public, anon;
grant execute on function public.transporttemperatur_stornieren(uuid, text) to authenticated;

-- 4. Views --------------------------------------------------------------------------------------------------------
create view public.transporttemperatur_liste with (security_invoker = true) as
select m.id, m.kiste_id, ki.code as kiste_code, ki.laufnummer, m.service_id, sv.name as service, sv.datum as service_datum,
       sv.anlass_id, a.name as anlass, m.stufe, m.gemessen_am, (m.gemessen_am at time zone 'Europe/Zurich')::date as tag,
       m.temperatur, m.produkt_id, p.name as produkt, m.transportart, m.grenze_min, m.grenze_max, m.abweichung, m.massnahme,
       m.fahrzeug, m.ort, m.visum, m.bemerkung, m.storniert_am, m.storno_grund,
       case when m.storniert_am is not null then 'storniert' when m.abweichung then 'abweichung'
            when m.grenze_max is null then 'ohne_grenze' else 'ok' end as status
from transporttemperatur m
join kiste ki on ki.id = m.kiste_id
join service sv on sv.id = m.service_id
join anlass a on a.id = sv.anlass_id
left join produkt p on p.id = m.produkt_id;
comment on view public.transporttemperatur_liste is 'Alle Transporttemperaturen mit Kiste, Spiel und Produkt. status: ok, abweichung, ohne_grenze (Transportart fehlt), storniert.';

-- Formular F 5.4: eine Zeile pro gemessener Kiste, Abfahrt und Ankunft nebeneinander (je die letzte gültige Messung).
create view public.transport_kontrolle with (security_invoker = true) as
with gueltig as (
  select distinct on (m.kiste_id, m.stufe) m.*
  from transporttemperatur m
  where m.storniert_am is null
  order by m.kiste_id, m.stufe, m.gemessen_am desc
), paar as (
  select coalesce(v.kiste_id, n.kiste_id) as kiste_id, v as ab, n as an
  from (select * from gueltig where stufe = 'verladen') v
  full join (select * from gueltig where stufe = 'angekommen') n on n.kiste_id = v.kiste_id
)
select x.kiste_id, ki.code as kiste_code, ki.laufnummer, ki.service_id, sv.name as service, sv.datum as service_datum, sv.anlass_id, a.name as anlass,
       ((coalesce((x.ab).gemessen_am, (x.an).gemessen_am)) at time zone 'Europe/Zurich')::date as tag,
       coalesce((x.ab).produkt_id, (x.an).produkt_id) as produkt_id, p.name as produkt,
       coalesce((x.ab).transportart, (x.an).transportart) as transportart,
       coalesce((x.ab).grenze_min, (x.an).grenze_min) as grenze_min, coalesce((x.ab).grenze_max, (x.an).grenze_max) as grenze_max,
       (x.ab).id as abfahrt_id, (x.an).id as ankunft_id, (x.ab).fahrzeug,
       (x.ab).gemessen_am as abfahrt_am, (x.ab).temperatur as abfahrt_temperatur, (x.ab).abweichung as abfahrt_abweichung,
       (x.an).ort as ankunft_ort, (x.an).gemessen_am as ankunft_am, (x.an).temperatur as ankunft_temperatur, (x.an).abweichung as ankunft_abweichung,
       concat_ws(' / ', (x.ab).visum, nullif((x.an).visum, (x.ab).visum)) as visum,
       nullif(concat_ws('; ',
         case when (x.ab).massnahme is not null then 'Massnahme Abfahrt: ' || (x.ab).massnahme end, (x.ab).bemerkung,
         case when (x.an).massnahme is not null then 'Massnahme Ankunft: ' || (x.an).massnahme end, (x.an).bemerkung), '') as bemerkungen,
       case when coalesce((x.ab).abweichung, false) or coalesce((x.an).abweichung, false) then 'abweichung'
            when (x.ab).id is null or (x.an).id is null then 'offen'
            else 'ok' end as status
from paar x
join kiste ki on ki.id = x.kiste_id
join service sv on sv.id = ki.service_id
join anlass a on a.id = sv.anlass_id
left join produkt p on p.id = coalesce((x.ab).produkt_id, (x.an).produkt_id);
comment on view public.transport_kontrolle is 'Formular F 5.4 pro Kiste: Datum, Produkt, Abfahrtszeit und -temperatur, Fahrzeug, Ort, Zeit und Temperatur der Ankunft, Visum, Bemerkungen. status offen: eine der beiden Messungen fehlt noch.';

-- Stand der Stichproben pro Spiel und Transportart. Entscheid Dominik (01.12.2026): eine Messung pro Spiel, Stufe und
-- Transportart, sobald in dieser Stufe eine Kiste dieser Transportart gescannt ist.
create view public.transport_stichprobe with (security_invoker = true) as
with gescannt as (
  select s.service_id, s.stufe, g.transportart, count(distinct s.kiste_id)::int as kisten
  from scan s join kiste_gewicht g on g.kiste_id = s.kiste_id
  where s.ergebnis = 'ok' and g.transportart is not null
  group by s.service_id, s.stufe, g.transportart
), gemessen as (
  select m.service_id, m.stufe, m.transportart, count(distinct m.kiste_id)::int as kisten,
         bool_or(m.abweichung) as abweichung
  from transporttemperatur m
  where m.storniert_am is null and m.transportart is not null
  group by m.service_id, m.stufe, m.transportart
)
select coalesce(g.service_id, m.service_id) as service_id, coalesce(g.stufe, m.stufe) as stufe, coalesce(g.transportart, m.transportart) as transportart,
       coalesce(g.kisten, 0) as kisten_gescannt, coalesce(m.kisten, 0) as kisten_gemessen, 1 as soll,
       case when coalesce(m.abweichung, false) then 'abweichung' when coalesce(m.kisten, 0) = 0 then 'offen' else 'ok' end as status
from gescannt g
full join gemessen m on m.service_id = g.service_id and m.stufe = g.stufe and m.transportart = g.transportart;
comment on view public.transport_stichprobe is 'Stichproben pro Spiel, Stufe und Transportart: gescannte und gemessene Kisten. Soll: 1 (Entscheid Dominik 01.12.2026).';

grant select on public.transporttemperatur_liste, public.transport_kontrolle, public.transport_stichprobe to authenticated;
