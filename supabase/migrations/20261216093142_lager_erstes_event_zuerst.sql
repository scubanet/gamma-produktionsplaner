-- Lager im Anlass anrechnen: das erste Event zuerst (16.12.2026)
--
-- Regel Dominik 16.12.2026: Was produziert ist, ist nicht für eine Welle reserviert. Das zeitlich erste Event
-- wird zuerst mit dem Lagerbestand ausgerüstet; für spätere Events wird bei Bedarf nachproduziert.
--
-- Bisher: Bestand gehörte seiner Herkunft (Welle oder Anlass), deren offener Bedarf war reserviert, nur der Rest war frei.
-- Neu: Der ganze Bestand eines Produkts ist ein Topf. Alle offenen Bedarfe (Services der Wellen ab heute, Kleinanlässe)
-- werden nach Datum geordnet; ein Kleinanlass bekommt, was nach den früheren Bedarfen vom bis zu seinem Datum
-- haltbaren Bestand übrig bleibt. Bereits Gepacktes ist nicht mehr im Lager und deckt die frühesten Services seiner
-- Herkunft. Spalten und Bedeutung von ergebnis/menge_aus_lager bleiben gleich, damit Checkliste, Einkauf und Etiketten
-- ohne Änderung weiterlaufen. menge_verplant = Menge, die an frühere Events geht.

create or replace view public.anlass_lager_anrechnung
with (security_invoker = true)
as
with anl as materialized (
  select a.id, (select min(s.datum) from public.service s where s.anlass_id = a.id) as datum
  from public.anlass a
  where a.produktion = 'anlass' and a.status = 'bestaetigt'
), bestand as materialized (
  -- Ein Topf pro Produkt und Einheit, egal aus welcher Welle oder Lagerproduktion
  select e.produkt_id, e.einheit, e.verbrauchen_bis, sum(e.menge) as menge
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
), gepackt as materialized (
  -- Schon in Kisten: nicht mehr im Lager, deckt die frühesten Bedarfe seiner Herkunft
  select c.produkt_id, e.einheit, concat_ws('|', c.saison_id, c.welle_nr, c.anlass_id) as herkunft, sum(e.menge) as menge
  from public.lagereinheit e
  join public.charge c on c.id = e.charge_id
  where e.zustand = 'in_kiste'
  group by c.produkt_id, e.einheit, c.saison_id, c.welle_nr, c.anlass_id
), kandidat as materialized (
  select p.anlass_id, p.datum, p.komponente_id, p.produkt_id, p.einheit_total as einheit, p.menge_total as bedarf,
         q.quelle as wahl
  from pla p
  left join public.anlass_quelle q on q.anlass_id = p.anlass_id and q.komponente_id = p.komponente_id
  left join public.produktion_aufgabe_anlass t on t.anlass_id = p.anlass_id and t.komponente_id = p.komponente_id
  where p.status = 'ok' and not p.ab_lager and not p.nur_vor_ort and p.produkt_id is not null and p.menge_total > 0
    and t.erledigt_am is null
    and not exists (select 1 from public.charge c where c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)
), roh as materialized (
  -- Alle offenen Bedarfe: Services der Wellen ab heute ...
  select concat_ws('|', w.saison_id, w.welle_nr) as herkunft, w.datum, 'w|' || w.datum::text as reihe,
         k.produkt_id, w.einheit_total as einheit, sum(w.menge) as menge
  from public.bedarf_service_welle w
  join public.komponente k on k.id = w.komponente_id
  where k.produkt_id is not null and not k.ab_lager and (w.datum is null or w.datum >= current_date)
  group by w.saison_id, w.welle_nr, w.datum, k.produkt_id, w.einheit_total
  union all
  -- ... und alle Kleinanlässe (von Hand «frisch» braucht kein Lager)
  select p.anlass_id::text, p.datum, 'a|' || p.anlass_id::text,
         p.produkt_id, p.einheit_total, sum(p.menge_total)
  from pla p
  left join public.anlass_quelle q on q.anlass_id = p.anlass_id and q.komponente_id = p.komponente_id
  where p.produkt_id is not null and not p.ab_lager and q.quelle is distinct from 'frisch'
  group by p.anlass_id, p.datum, p.produkt_id, p.einheit_total
), netto as materialized (
  -- Gepacktes deckt pro Herkunft die frühesten Bedarfe zuerst
  select r.*,
         greatest(r.kumuliert - coalesce(g.menge, 0), 0)
           - greatest(r.kumuliert - r.menge - coalesce(g.menge, 0), 0) as offen
  from (
    select r.*, sum(r.menge) over (partition by r.herkunft, r.produkt_id, r.einheit
                                   order by r.datum nulls last, r.reihe) as kumuliert
    from roh r
  ) r
  left join gepackt g on g.herkunft = r.herkunft and g.produkt_id = r.produkt_id and g.einheit = r.einheit
), vorher as materialized (
  -- Pro Kleinanlass: was frühere Events (Datum; bei gleichem Datum Anlässe vor Services der Wellen) aus dem Topf brauchen
  select d.anlass_id, d.komponente_id, d.einheit,
         coalesce(sum(n.offen) filter (where n.produkt_id is not null), 0) as menge
  from kandidat d
  left join netto n on n.produkt_id = d.produkt_id and n.einheit = d.einheit
    and n.reihe <> 'a|' || d.anlass_id::text
    and (d.datum is null
         or (n.datum is not null and (n.datum < d.datum or (n.datum = d.datum and n.reihe < 'a|' || d.anlass_id::text))))
  group by d.anlass_id, d.komponente_id, d.einheit
), topf as materialized (
  select d.anlass_id, d.komponente_id, d.einheit,
         coalesce(sum(b.menge), 0) as bestand,
         coalesce(sum(b.menge) filter (where d.datum is null or b.verbrauchen_bis >= d.datum), 0) as haltbar
  from kandidat d
  left join bestand b on b.produkt_id = d.produkt_id and b.einheit = d.einheit
  group by d.anlass_id, d.komponente_id, d.einheit
), ergebnis as materialized (
  select d.anlass_id, d.datum, d.komponente_id, d.produkt_id, d.einheit, d.bedarf, d.wahl,
         t.bestand, t.haltbar, v.menge as vorher,
         greatest(t.haltbar - v.menge, 0) as frei,
         case when d.wahl = 'frisch' then 0
              when d.wahl = 'lager' then d.bedarf
              else greatest(least(d.bedarf, t.haltbar - v.menge), 0) end as aus_lager
  from kandidat d
  join topf t using (anlass_id, komponente_id, einheit)
  join vorher v using (anlass_id, komponente_id, einheit)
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
         'im Lager ' || trim_scale(round(bestand, 3)) || ' ' || einheit
           || ', davon haltbar ' || coalesce('bis mindestens ' || to_char(datum, 'DD.MM.YYYY'), '(Anlass ohne Datum)')
           || ': ' || trim_scale(round(haltbar, 3)) || ' ' || einheit,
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

comment on view public.anlass_lager_anrechnung is 'Lager im Kleinanlass anrechnen (14.12.2026, Regel «erstes Event zuerst» 16.12.2026): Bestand ist nicht pro Welle reserviert; alle offenen Bedarfe (Services der Wellen ab heute, Kleinanlässe) werden nach Datum bedient. Pro Anlass und Komponente Bedarf, Bestand, was frühere Events brauchen, Menge aus dem Lager, Rest zum Produzieren. ergebnis: lager, teilweise, frisch (von Hand) oder leer (produzieren).';
