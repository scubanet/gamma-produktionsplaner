-- Lager im Anlass: Kilo und Liter gleichsetzen (16.12.2026)
--
-- Befund 16.12.: Familien Weihnachtsdinner MLD plant Portweinjus in kg, die Beutel im Lager sind in l (0.8 l). Die
-- Anrechnung verglich nur gleiche Einheiten und fand darum 0 im Lager; gleich bei der Basis-Vinaigrette (g/l).
-- Neu: kg und l zählen als eine Einheit (Annahme 1 l = 1 kg, wie in der Küche üblich für Saucen, Jus, Dressings).
-- Die Herleitung nennt die Annahme, wenn Beutel in der anderen Einheit stehen.

create or replace view public.anlass_lager_anrechnung
with (security_invoker = true)
as
with anl as materialized (
  select a.id, (select min(s.datum) from public.service s where s.anlass_id = a.id) as datum
  from public.anlass a
  where a.produktion = 'anlass' and a.status = 'bestaetigt'
), bestand as materialized (
  -- Ein Topf pro Produkt und Einheit, egal aus welcher Welle oder Lagerproduktion
  -- Liter und Kilo gelten als gleich (Annahme 1 l = 1 kg): Planung und Beutel stehen nicht immer in derselben Einheit
  select e.produkt_id, e.einheit, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe, e.verbrauchen_bis, sum(e.menge) as menge
  from public.lager_einheit e
  where e.zustand = 'im_lager' and not e.abgelaufen and e.menge is not null and e.produkt_id is not null
  group by e.produkt_id, e.einheit, e.verbrauchen_bis
), pla as materialized (
  select p.anlass_id, n.datum, p.komponente_id, k.produkt_id, k.ab_lager,
         (k.produktion = array['Minute']) as nur_vor_ort, p.status, p.einheit_total, p.menge_total
  from public.produktionsliste_anlass p
  join anl n on n.id = p.anlass_id
  join public.komponente k on k.id = p.komponente_id
  where n.datum is null or n.datum >= current_date
), gepackt_service as materialized (
  -- Schon in Kisten gepackt: zählt für den Service der Kiste, egal aus welcher Charge
  select ki.service_id, c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe, sum(e.menge) as menge
  from public.lagereinheit e
  join public.charge c on c.id = e.charge_id
  join public.kiste ki on ki.id = e.kiste_id
  where e.zustand = 'in_kiste' and ki.service_id is not null and e.menge is not null
  group by ki.service_id, c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end)
), gepackt_anlass as materialized (
  select s.anlass_id, g.produkt_id, g.gruppe, sum(g.menge) as menge
  from gepackt_service g
  join public.service s on s.id = g.service_id
  group by s.anlass_id, g.produkt_id, g.gruppe
), kandidat as materialized (
  select p.anlass_id, p.datum, p.komponente_id, p.produkt_id, p.einheit_total as einheit, (case when p.einheit_total in ('kg', 'l') then 'kg|l' else p.einheit_total end) as gruppe,
         p.menge_total as bedarf, q.quelle as wahl
  from pla p
  left join public.anlass_quelle q on q.anlass_id = p.anlass_id and q.komponente_id = p.komponente_id
  left join public.produktion_aufgabe_anlass t on t.anlass_id = p.anlass_id and t.komponente_id = p.komponente_id
  where p.status = 'ok' and not p.ab_lager and not p.nur_vor_ort and p.produkt_id is not null and p.menge_total > 0
    and t.erledigt_am is null
    and not exists (select 1 from public.charge c where c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)
), netto as materialized (
  -- Alle offenen Bedarfe nach Abzug des schon Gepackten: Services der Wellen ab heute ...
  select w.datum, 'w|' || w.datum::text as reihe, w.produkt_id, w.gruppe,
         greatest(w.menge - coalesce(g.menge, 0), 0) as offen
  from (
    select w.service_id, w.datum, k.produkt_id, (case when w.einheit_total in ('kg', 'l') then 'kg|l' else w.einheit_total end) as gruppe, sum(w.menge) as menge
    from public.bedarf_service_welle w
    join public.komponente k on k.id = w.komponente_id
    where k.produkt_id is not null and not k.ab_lager and (w.datum is null or w.datum >= current_date)
    group by w.service_id, w.datum, k.produkt_id, (case when w.einheit_total in ('kg', 'l') then 'kg|l' else w.einheit_total end)
  ) w
  left join gepackt_service g on g.service_id = w.service_id and g.produkt_id = w.produkt_id and g.gruppe = w.gruppe
  union all
  -- ... und alle Kleinanlässe (von Hand «frisch» braucht kein Lager)
  select p.datum, 'a|' || p.anlass_id::text, p.produkt_id, p.gruppe,
         greatest(p.menge - coalesce(g.menge, 0), 0)
  from (
    select p.anlass_id, p.datum, p.produkt_id, (case when p.einheit_total in ('kg', 'l') then 'kg|l' else p.einheit_total end) as gruppe, sum(p.menge_total) as menge
    from pla p
    left join public.anlass_quelle q on q.anlass_id = p.anlass_id and q.komponente_id = p.komponente_id
    where p.produkt_id is not null and not p.ab_lager and q.quelle is distinct from 'frisch'
    group by p.anlass_id, p.datum, p.produkt_id, (case when p.einheit_total in ('kg', 'l') then 'kg|l' else p.einheit_total end)
  ) p
  left join gepackt_anlass g on g.anlass_id = p.anlass_id and g.produkt_id = p.produkt_id and g.gruppe = p.gruppe
), vorher as materialized (
  -- Pro Kleinanlass: was frühere Events (Datum; bei gleichem Datum Anlässe vor Services der Wellen) aus dem Topf brauchen
  select d.anlass_id, d.komponente_id, d.einheit,
         coalesce(sum(n.offen) filter (where n.produkt_id is not null), 0) as menge
  from kandidat d
  left join netto n on n.produkt_id = d.produkt_id and n.gruppe = d.gruppe
    and n.reihe <> 'a|' || d.anlass_id::text
    and (d.datum is null
         or (n.datum is not null and (n.datum < d.datum or (n.datum = d.datum and n.reihe < 'a|' || d.anlass_id::text))))
  group by d.anlass_id, d.komponente_id, d.einheit
), topf as materialized (
  select d.anlass_id, d.komponente_id, d.einheit,
         coalesce(sum(b.menge), 0) as bestand,
         coalesce(sum(b.menge) filter (where d.datum is null or b.verbrauchen_bis >= d.datum), 0) as haltbar,
         coalesce(bool_or(b.einheit <> d.einheit), false) as umgerechnet
  from kandidat d
  left join bestand b on b.produkt_id = d.produkt_id and b.gruppe = d.gruppe
  group by d.anlass_id, d.komponente_id, d.einheit
), ergebnis as materialized (
  select x.*,
         case when x.wahl = 'frisch' then 0
              when x.wahl = 'lager' then x.bedarf
              else x.gepackt + greatest(least(x.bedarf - x.gepackt, x.haltbar - x.vorher), 0) end as aus_lager
  from (
    select d.anlass_id, d.datum, d.komponente_id, d.produkt_id, d.einheit, d.bedarf, d.wahl,
           t.bestand, t.haltbar, t.umgerechnet, v.menge as vorher,
           greatest(t.haltbar - v.menge, 0) as frei,
           least(d.bedarf, coalesce(g.menge, 0)) as gepackt
    from kandidat d
    join topf t using (anlass_id, komponente_id, einheit)
    join vorher v using (anlass_id, komponente_id, einheit)
    left join gepackt_anlass g on g.anlass_id = d.anlass_id and g.produkt_id = d.produkt_id and g.gruppe = d.gruppe
  ) x
)
select anlass_id, komponente_id, einheit, produkt_id,
       round(bedarf, 3) as menge_bedarf,
       round(aus_lager, 3) as menge_aus_lager,
       round(bedarf - aus_lager, 3) as menge_rest,
       wahl,
       case when wahl = 'frisch' then 'frisch'
            when wahl = 'lager' or aus_lager >= bedarf then 'lager'
            when aus_lager > 0 then 'teilweise'
            else null end as ergebnis,
       round(bestand, 3) as menge_im_lager,
       round(least(vorher, haltbar), 3) as menge_verplant,
       round(frei, 3) as menge_frei,
       concat_ws('; ',
         'Bedarf ' || trim_scale(round(bedarf, 3)) || ' ' || einheit,
         case when gepackt > 0 then 'schon für diesen Anlass gepackt ' || trim_scale(round(gepackt, 3)) || ' ' || einheit end,
         'im Lager ' || trim_scale(round(bestand, 3)) || ' ' || einheit
           || ', davon haltbar ' || coalesce('bis mindestens ' || to_char(datum, 'DD.MM.YYYY'), '(Anlass ohne Datum)')
           || ': ' || trim_scale(round(haltbar, 3)) || ' ' || einheit,
         case when umgerechnet then 'Beutel in anderer Einheit, 1 l = 1 kg angenommen' end,
         case when vorher > 0 then 'davon gehen ' || trim_scale(round(least(vorher, haltbar), 3)) || ' ' || einheit
                                   || ' an frühere Anlässe und Services' end,
         case when wahl = 'frisch' then 'von Hand: frisch produzieren'
              when wahl = 'lager' then 'von Hand: aus dem Lager'
              when aus_lager >= bedarf then 'ganz aus dem Lager'
              when aus_lager > 0 then trim_scale(round(aus_lager, 3)) || ' ' || einheit || ' aus dem Lager, Rest '
                                      || trim_scale(round(bedarf - aus_lager, 3)) || ' ' || einheit || ' produzieren'
              else 'nichts frei: produzieren' end
       ) as herleitung
from ergebnis;

comment on view public.anlass_lager_anrechnung is 'Lager im Kleinanlass anrechnen (14.12.2026, Regel «erstes Event zuerst», Gepacktes nach Kiste, kg = l 16.12.2026): Bestand ist nicht pro Welle reserviert; alle offenen Bedarfe (Services der Wellen ab heute, Kleinanlässe) werden nach Datum bedient; schon in Kisten Gepacktes zählt für den Service der Kiste; kg und l gelten als gleich (Annahme 1 l = 1 kg). Pro Anlass und Komponente Bedarf, Bestand, was frühere Events brauchen, Menge aus dem Lager, Rest zum Produzieren. ergebnis: lager, teilweise, frisch (von Hand) oder leer (produzieren).';
