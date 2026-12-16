-- Mep-Liste Patisserie: Summe pro Komponente über den ganzen Anlass (Dominik 16.12.2026:
-- «nicht die Mengen der Zutaten, sondern die Mengen der Komponenten»).
-- Zählt die Mengen aus mep_liste (Menge pro Gast × Gäste × Anteil) über alle Services und Gerichte des Anlasses zusammen.
-- Fehlt bei einer Zeile die Menge, bleibt die Summe leer (Platzhalter in der App) und fehlend zählt die Zeilen ohne Menge.
-- Nur lesen: View mit security_invoker, Rechte wie mep_liste.

create view public.mep_patisserie_summe with (security_invoker = true) as
with z as (
  select m.anlass_id, m.komponente_id, m.komponente, m.einheit_total, m.service_id, m.service, m.service_datum,
         m.service_reihenfolge, m.menge
  from mep_liste m
  where m.posten = 'Patisserie' and m.linie_komponente_id is not null
), s as (
  -- pro Service zuerst zusammenzählen (dieselbe Komponente in mehreren Gerichten eines Services)
  select anlass_id, komponente_id, komponente, einheit_total, service_id, service, service_datum, service_reihenfolge,
         sum(menge) as menge, count(*) filter (where menge is null) as fehlend
  from z
  group by anlass_id, komponente_id, komponente, einheit_total, service_id, service, service_datum, service_reihenfolge
)
select anlass_id, komponente_id, komponente, einheit_total,
       case when sum(fehlend) = 0 then sum(menge) end as menge,
       sum(fehlend)::int as fehlend,
       count(*)::int as services,
       min(service_datum) as erstes_datum,
       string_agg(
         coalesce(service, '[Service]') || ' ' || coalesce(to_char(service_datum, 'DD.MM.'), '') || ': '
           || coalesce(rtrim(rtrim(to_char(menge, 'FM999990.000'), '0'), '.') || ' ' || einheit_total, '[Menge]'),
         ' + ' order by service_datum nulls last, service_reihenfolge, service
       ) as herleitung
from s
group by anlass_id, komponente_id, komponente, einheit_total;

comment on view public.mep_patisserie_summe is
  'Mep-Liste Patisserie: Menge pro Komponente über alle Services des Anlasses, Herleitung = Mengen der Services.';

grant select on public.mep_patisserie_summe to authenticated;
