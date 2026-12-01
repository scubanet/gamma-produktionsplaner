-- Kühlboxen als Behälter neben den IFCO-Kisten (01.12.2026).
-- Auftrag Dominik (01.12.2026): «Für kleinere Anlässe setzen wir für den Transport auch diese Kühlboxen ein.» Foto: isolierte
-- Thermobox als Frontlader für Gastronorm-Behälter (GN 1/1), mit Einschubschienen; darin mehrere Produkte übereinander
-- (Salat im Beutel, GN-Behälter mit Folie).
-- Eine Kühlbox ist eine Kiste wie jede andere: eigener Code K-XXXXXX, Etikett, Laufnummer im Spiel, Scannen beim Verladen
-- und bei der Ankunft, Transporttemperatur. Unterschiede:
--   * Sie ist nicht sortenrein: verschiedene Produkte dürfen in dieselbe Kühlbox (bestätigt Dominik 01.12.2026: Kleinanlässe
--     liegen meist nahe bei Hünenberg). kiste.produkt_id bleibt bei einer Kühlbox leer, darum greift die Prüfung «anderes Produkt» nicht.
--   * Das Etikett nennt alle Produkte der Kühlbox.
--   * Fährt Economat-Ware (ungekühlt) mit gekühlter Ware in derselben Kiste, gilt die Transportart «gekühlt» und deren
--     Grenze (+5 °C). Das galt fachlich schon (Kommentar zu transportart, Migration 46), kam bei sortenreinen Kisten aber
--     nie vor. TK zusammen mit anderer Ware bleibt «gemischt», ohne Grenze.
-- Mass, Tara und Höchstbeladung der Kühlbox sind nicht bekannt: Platzhalter, in den Stammdaten zu erfassen.
--
--  1. gebinde.art (ifco, kuehlbox) und das Gebinde «Kühlbox Frontlader GN 1/1»
--  2. Trigger: eine Kühlbox bekommt kein Produkt (nicht sortenrein)
--  3. etikett_kiste: Gebinde, Art, Anzahl Produkte; Produkt bei der Kühlbox = alle Produkte
--  4. kiste_gewicht: gekühlt + ungekühlt = gekühlt
--  5. transporttemperatur_liste, transport_kontrolle: Produkt einer Kühlbox aus ihrem Inhalt

-- 1. Art des Gebindes ---------------------------------------------------------------------------------------------
alter table public.gebinde add column art text not null default 'ifco' check (art in ('ifco', 'kuehlbox'));
comment on column public.gebinde.art is 'ifco: IFCO-Kiste, sortenrein (ein Produkt pro Kiste). kuehlbox: isolierte Kühlbox, darf verschiedene Produkte enthalten (v.a. Kleinanlässe).';

insert into public.gebinde (name, art, bemerkung) values
  ('Kühlbox Frontlader GN 1/1', 'kuehlbox',
   'Isolierte Thermobox mit Tür vorne für Gastronorm 1/1, für Kleinanlässe (Foto Dominik 01.12.2026). Mass, Tara und Höchstbeladung noch erfassen. Darf verschiedene Produkte enthalten (bestätigt Dominik 01.12.2026).')
on conflict (name) do nothing;

-- 2. Kühlbox ohne Produkt -----------------------------------------------------------------------------------------
-- beutel_einpacken (Migration 49) setzt beim ersten Beutel das Produkt der Kiste und prüft danach «anderes Produkt».
-- Bei einer Kühlbox bleibt das Feld leer; die Funktion selbst muss dafür nicht geändert werden.
create function public.kiste_kuehlbox_ohne_produkt()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.produkt_id is not null and exists (select 1 from gebinde g where g.id = new.gebinde_id and g.art = 'kuehlbox') then
    new.produkt_id := null;
  end if;
  return new;
end
$$;
comment on function public.kiste_kuehlbox_ohne_produkt() is 'Eine Kühlbox ist nicht sortenrein: kiste.produkt_id bleibt leer, damit verschiedene Produkte hineinpassen.';
revoke execute on function public.kiste_kuehlbox_ohne_produkt() from public, anon, authenticated;

create trigger kuehlbox_ohne_produkt before insert or update of produkt_id, gebinde_id on public.kiste
for each row execute function public.kiste_kuehlbox_ohne_produkt();

-- 3. Etikett der Kiste --------------------------------------------------------------------------------------------
-- Spalten wie Migration 45, neue Spalten am Ende. produkt und produkt_code: bei einer IFCO-Kiste das Produkt der Kiste;
-- bei einer Kühlbox alle Produkte im Inhalt, der Code nur, wenn es genau eines ist.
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
  select count(distinct c.produkt_id)::int as produkte,
         string_agg(distinct pp.name, ', ') as namen,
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
    select e.einheit, count(*) as beutel, sum(e.menge) as menge, min(c.verbrauchen_bis) as fruehestes,
           count(*) filter (where e.klaeren is not null) as zu_klaeren
    from lagereinheit e join charge c on c.id = e.charge_id
    where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
    group by e.einheit
  ) m
) i on true;

comment on view public.etikett_kiste is 'Alle Felder des Kisten-Etiketts und der Stand jeder Kiste oder Kühlbox: Anlass, Menülinie, Spiel, Produkt (Kühlbox: alle Produkte) mit Anzahl Beutel und Menge, frühestes Verbrauchsdatum, Gebinde und Art (ifco, kuehlbox).';

-- 4. Transportart pro Kiste ---------------------------------------------------------------------------------------
-- Wie Migration 47; neu: gekühlt und ungekühlt gemischt = gekühlt (Economat-Ware fährt gekühlt mit).
create or replace view public.kiste_gewicht with (security_invoker = true) as
select ki.id as kiste_id, ki.service_id, ki.code, ki.laufnummer, ki.zustand,
       i.transportart, i.beutel, i.netto_kg, i.beutel_stueck, i.liter_annahme,
       ki.gebinde_id, g.name as gebinde, round(g.tara_g / 1000, 3) as tara_kg,
       case when i.beutel > 0 and i.beutel_stueck = 0 and g.tara_g is not null then round(i.netto_kg + g.tara_g / 1000, 3) end as brutto_kg,
       case when i.beutel = 0 then 'Kiste ist leer'
            else concat_ws('; ',
              i.beutel - i.beutel_stueck || ' Beutel = ' || trim_scale(i.netto_kg)::text || ' kg',
              case when i.beutel_stueck > 0 then i.beutel_stueck || ' Beutel in Stück ohne Gewicht' end,
              case when i.liter_annahme then 'Annahme: 1 l = 1 kg' end,
              case when g.tara_g is not null then 'Tara ' || trim_scale(round(g.tara_g / 1000, 3))::text || ' kg (' || g.name || ')'
                   else 'Tara [Gewicht]: ' || coalesce('am Gebinde ' || g.name || ' nicht erfasst', 'Kiste ohne Gebinde') end,
              case when i.economat_mit then 'Economat-Ware fährt gekühlt mit' end,
              case when i.transportart is null then 'Lagerart fehlt oder gemischt' end
            ) end as herleitung
from kiste ki
left join gebinde g on g.id = ki.gebinde_id
cross join lateral (
  select x.beutel, x.netto_kg, x.beutel_stueck, x.liter_annahme,
         case when x.ohne_art = 0 and x.arten = 1 then x.eine_art
              when x.ohne_art = 0 and x.arten = 2 and x.gekuehlt and x.ungekuehlt then 'gekühlt' end as transportart,
         x.ohne_art = 0 and x.arten = 2 and x.gekuehlt and x.ungekuehlt as economat_mit
  from (
    select count(*)::int as beutel,
           coalesce(sum(e.menge) filter (where e.einheit in ('kg', 'l')), 0) as netto_kg,
           count(*) filter (where e.einheit = 'Stk')::int as beutel_stueck,
           coalesce(bool_or(e.einheit = 'l'), false) as liter_annahme,
           count(distinct transportart(k.lager_tk, k.lager_0_2, k.lager_trocken)) as arten,
           count(*) filter (where transportart(k.lager_tk, k.lager_0_2, k.lager_trocken) is null) as ohne_art,
           min(transportart(k.lager_tk, k.lager_0_2, k.lager_trocken)) as eine_art,
           coalesce(bool_or(transportart(k.lager_tk, k.lager_0_2, k.lager_trocken) = 'gekühlt'), false) as gekuehlt,
           coalesce(bool_or(transportart(k.lager_tk, k.lager_0_2, k.lager_trocken) = 'ungekühlt'), false) as ungekuehlt
    from lagereinheit e
    join charge c on c.id = e.charge_id
    join komponente k on k.id = c.komponente_id
    where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
  ) x
) i;

comment on view public.kiste_gewicht is 'Gewicht pro Kiste: Netto (Beutel in kg, 1 l = 1 kg), Tara aus dem Gebinde der Kiste, Brutto nur wenn vollständig. Beutel in Stück gezählt, ohne Gewicht. Transportart: eine Lagerart, oder gekühlt, wenn Economat-Ware mit gekühlter mitfährt.';

-- 5. Produkt einer Kühlbox in der Transporttemperatur ------------------------------------------------------------
-- Die Messung hält das Produkt der Kiste fest (Migration 20261201120000). Eine Kühlbox hat keines: Spalte «Produkt»
-- zeigt dann «Kühlbox: » und den heutigen Inhalt.
create or replace view public.transporttemperatur_liste with (security_invoker = true) as
select m.id, m.kiste_id, ki.code as kiste_code, ki.laufnummer, m.service_id, sv.name as service, sv.datum as service_datum,
       sv.anlass_id, a.name as anlass, m.stufe, m.gemessen_am, (m.gemessen_am at time zone 'Europe/Zurich')::date as tag,
       m.temperatur, m.produkt_id,
       coalesce(p.name, case when ek.gebinde_art = 'kuehlbox' then 'Kühlbox: ' || coalesce(ek.produkt, 'leer') end) as produkt,
       m.transportart, m.grenze_min, m.grenze_max, m.abweichung, m.massnahme,
       m.fahrzeug, m.ort, m.visum, m.bemerkung, m.storniert_am, m.storno_grund,
       case when m.storniert_am is not null then 'storniert' when m.abweichung then 'abweichung'
            when m.grenze_max is null then 'ohne_grenze' else 'ok' end as status
from transporttemperatur m
join kiste ki on ki.id = m.kiste_id
join service sv on sv.id = m.service_id
join anlass a on a.id = sv.anlass_id
left join produkt p on p.id = m.produkt_id
left join etikett_kiste ek on ek.kiste_id = m.kiste_id;

create or replace view public.transport_kontrolle with (security_invoker = true) as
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
       coalesce((x.ab).produkt_id, (x.an).produkt_id) as produkt_id,
       coalesce(p.name, case when ek.gebinde_art = 'kuehlbox' then 'Kühlbox: ' || coalesce(ek.produkt, 'leer') end) as produkt,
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
left join produkt p on p.id = coalesce((x.ab).produkt_id, (x.an).produkt_id)
left join etikett_kiste ek on ek.kiste_id = x.kiste_id;
