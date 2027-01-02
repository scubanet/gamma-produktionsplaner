-- Zukauf auf der Lagerliste (Dominik 02.01.2027: Economat-Produkte fehlen dort). Menge und Datum der letzten Zählung
-- aus der Inventur, offen oder gebucht, ohne verworfene. Verbrauch und Lieferungen danach sind nicht abgezogen:
-- der Planer führt für Zukauf weiterhin keinen laufenden Bestand.
--   * Pro Lagerort und Produkt gilt die neuste Inventur, in der es dort gezählt ist; mehrere Zeilen darin zählen zusammen.
--   * Was eine neuere Inventur an diesem Ort nicht zählt, bleibt mit dem alten Datum stehen (wie bei den Beuteln).
--   * Mit 0 gezählt = nicht mehr da, fällt weg.
--   * Zukauf ohne Artikel ist dasselbe Produkt, wenn Bezeichnung und Einheit gleich sind (Gross und Klein egal).
create view public.lager_zukauf with (security_invoker = true) as
with zeile as (
  select z.lagerort_id, z.artikel_id, z.bezeichnung, z.einheit, z.menge, z.gezaehlt_am, i.id as inventur_id, i.gebucht_am is not null as gebucht,
         coalesce(z.artikel_id::text, lower(btrim(z.bezeichnung)) || '|' || lower(z.einheit)) as schluessel, i.gestartet_am
  from inventur_zaehlung z join inventur i on i.id = z.inventur_id
  where z.produkt_id is null and i.verworfen_am is null
), rang as (
  select z.*, dense_rank() over (partition by z.lagerort_id, z.schluessel order by z.gestartet_am desc, z.inventur_id) as nr from zeile z
), summe as (
  select r.lagerort_id, r.schluessel, r.artikel_id, lower(r.einheit) as einheit_klein, min(r.einheit) as einheit, min(r.bezeichnung) as bezeichnung,
         sum(r.menge) as menge, max(r.gezaehlt_am) as gezaehlt_am, bool_and(r.gebucht) as gebucht
  from rang r where r.nr = 1 group by 1, 2, 3, 4
)
select s.lagerort_id || '|' || s.schluessel || '|' || s.einheit_klein as id, s.lagerort_id, k.name as lagerort, s.artikel_id,
       coalesce(a.name, s.bezeichnung) as produkt, l.name as lieferant, s.menge, s.einheit,
       (s.gezaehlt_am at time zone 'Europe/Zurich')::date as gezaehlt_am, s.gebucht
from summe s
join kuehlstelle k on k.id = s.lagerort_id
left join artikel a on a.id = s.artikel_id
left join lieferant l on l.id = a.lieferant_id
where s.menge > 0;
comment on view public.lager_zukauf is 'Zukauf pro Lagerort: Menge und Datum der letzten Zählung (Inventur). Verbrauch und Lieferungen danach sind nicht eingerechnet.';

grant select on public.lager_zukauf to authenticated;
revoke all on public.lager_zukauf from anon;
