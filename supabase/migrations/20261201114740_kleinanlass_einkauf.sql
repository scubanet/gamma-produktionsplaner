-- Kleinanlässe im Einkauf (01.12.2026, Auftrag Dominik: «Kleinanlässe in sämtlichen Stufen»).
-- Migration kleinanlaesse hatte den Einkauf ausgeklammert: ein Kleinanlass hat keine Saison und fiel darum aus
-- einkauf_bedarf heraus. Neu:
--  1. einkauf_bedarf: dritter Weg «kleinanlass». Pro Kleinanlass (bestätigt oder durchgeführt) der ganze Bedarf aller
--     Komponenten am Produktionstag (erster Service minus Vorlauf, wie produktion_checkliste_anlass). saison_id bleibt leer.
--     Im Unterschied zum Weg «anlass» der Saison zählen auch Komponenten mit Haltbarkeit: ein Kleinanlass wird für sich
--     produziert, nicht in den Wellen.
--  2. einkauf_zutat und einkauf_position verbinden Bedarf und Zutaten über bezug_id und «saison_id is not distinct from»,
--     sonst fielen Zeilen ohne Saison bei der Verknüpfung weg. Spalten unverändert (Zeilentypen für einkauf_summe_von).
--  3. Herleitung der Position nennt den Kleinanlass und seinen Produktionstag.
--  4. Neue Funktion einkauf_liste_anlass(p_anlass): dieselbe Antwort wie einkauf_liste, für einen Kleinanlass.
--     Eigene Funktion statt eines zweiten Parameters an einkauf_liste, damit sich nichts mit Migration saison_pflege
--     (einkauf_liste mit saison_aktuell) überschneidet.
-- Kontrolle: Einkauf der Saison Winter 2026/27 bleibt gleich (einkauf_liste ohne Parameter, Summe vorher = nachher).

-- 1. Bedarf ---------------------------------------------------------------------------------------------------------
create or replace view public.einkauf_bedarf with (security_invoker = true) as
with e as (
  select coalesce((select wert from einstellung where schluessel = 'einkauf_vorlauf_tage'), 1)::int as vorlauf
), bedarf as (
  select wa.saison_id, 'welle'::text as bezug_typ, wa.quelle || ':' || wa.nr as bezug_id, wa.bezug, wa.nr as sortierung, wa.quelle,
         wa.datum as bedarf_am, wa.komponente_id, wa.einheit, wa.menge
  from wellen_aktuell wa
  union all
  select a.saison_id, 'anlass', 'anlass:' || a.id, a.name, 1000 + (dense_rank() over (order by a.datum, a.id))::int, 'anlass',
         a.datum - a.vorlauf_tage, b.komponente_id, b.einheit_total, b.menge
  from (
    select b0.anlass_id, b0.komponente_id, b0.einheit_total,
           case when count(*) filter (where b0.menge_total is null) = 0 then sum(b0.menge_total) end as menge
    from anlass_komponente_bedarf b0
    join komponente_zuteilung z0 on z0.id = b0.komponente_id
    where z0.haltbarkeit_tage is null
    group by b0.anlass_id, b0.komponente_id, b0.einheit_total
  ) b
  join anlass a on a.id = b.anlass_id
  where a.saison_id is not null
  union all
  -- Kleinanlass: ganzer Bedarf am Produktionstag, ohne Saison.
  select null::uuid, 'kleinanlass', 'kleinanlass:' || a.id, a.name, 2000 + (dense_rank() over (order by a.datum, a.id))::int, 'kleinanlass',
         (select min(s.datum) from service s where s.anlass_id = a.id) - a.vorlauf_tage, b.komponente_id, b.einheit_total, b.menge
  from (
    select b0.anlass_id, b0.komponente_id, b0.einheit_total,
           case when count(*) filter (where b0.menge_total is null) = 0 then sum(b0.menge_total) end as menge
    from anlass_komponente_bedarf b0
    where b0.komponente_id is not null
    group by b0.anlass_id, b0.komponente_id, b0.einheit_total
  ) b
  join anlass a on a.id = b.anlass_id
  where a.produktion = 'anlass' and a.status in ('bestaetigt', 'durchgefuehrt')
)
select b.saison_id, b.bezug_typ, b.bezug_id, b.bezug, b.sortierung, b.quelle, b.bedarf_am, b.bedarf_am - e.vorlauf as liefern_bis,
       e.vorlauf, b.komponente_id, b.einheit, b.menge
from bedarf b
cross join e;

comment on view public.einkauf_bedarf is 'Einkauf: Bedarf pro Welle (Produktionstag), Anlass der Saison (Anlieferung) oder Kleinanlass (Produktionstag, ohne Saison) und Komponente; Grundlage für einkauf_position und einkauf_zutat. bezug_id ist der technische Schlüssel, bezug nur der Anzeigetext.';

-- 2. Zutaten aus dem Rezept (Verknüpfung auch ohne Saison) -----------------------------------------------------------
create or replace view public.einkauf_zutat with (security_invoker = true) as
with recursive b as (
  select eb.saison_id, eb.bezug_typ, eb.bezug_id, eb.bezug, eb.sortierung, eb.quelle, eb.bedarf_am, eb.liefern_bis,
         eb.komponente_id, eb.einheit, eb.menge, z.name as komponente, z.rezept_id,
         case when eb.einheit in ('kg', 'l') then eb.menge * 1000 end as menge_g
  from einkauf_bedarf eb
  join komponente_zuteilung z on z.id = eb.komponente_id
  where z.rezept_id is not null and z.status <> 'Zukauf'
), baum as (
  select b.saison_id, b.bezug_id, b.komponente_id, b.einheit, b.rezept_id, 1 as tiefe,
         b.menge_g / nullif(case when r.typ = 'gericht' then r.basis_portionen * r.portion_g else r.ergibt_g end, 0) as faktor
  from b
  join rezept r on r.id = b.rezept_id
  union all
  select t.saison_id, t.bezug_id, t.komponente_id, t.einheit, z.komponente_id, t.tiefe + 1,
         z.menge_g * t.faktor / nullif(case when r.typ = 'gericht' then r.basis_portionen * r.portion_g else r.ergibt_g end, 0)
  from baum t
  join zutatengruppe g on g.rezept_id = t.rezept_id
  join zutat z on z.gruppe_id = g.id and z.komponente_id is not null
  join rezept r on r.id = z.komponente_id
  where t.tiefe < 5
), k as (
  -- Knoten des Baums: das Rezept der Komponente (Stufe 1) und seine Unterrezepte, je mit dem Bedarf.
  select b.saison_id, b.bezug_typ, b.bezug_id, b.bezug, b.sortierung, b.quelle, b.bedarf_am, b.liefern_bis,
         b.komponente_id, b.komponente, b.einheit, b.menge as menge_komponente,
         b.rezept_id, rw.name as rezept, rw.status as rezept_status,
         r.id as zutat_rezept_id, r.name as zutat_rezept, t.tiefe, t.faktor,
         case when r.typ = 'gericht' then r.basis_portionen * r.portion_g else r.ergibt_g end as ergibt_g
  from baum t
  -- Kleinanlässe haben keine Saison: saison_id ist dort leer, darum «is not distinct from» (Migration kleinanlass_einkauf).
  join b on b.bezug_id = t.bezug_id and b.saison_id is not distinct from t.saison_id
        and b.komponente_id = t.komponente_id and b.einheit = t.einheit
  join rezept rw on rw.id = b.rezept_id
  join rezept r on r.id = t.rezept_id
), x as (
  select k.*,
         z.id as zutat_id, z.bezeichnung as zutat, z.menge_g as menge_basis_g, z.annahme as zutat_annahme,
         round(z.menge_g * k.faktor, 1) as menge_zutat_g,
         a.id as artikel_id, a.name as artikel, a.artikelnummer, a.einheit as artikel_einheit, a.preis_pro_einheit,
         coalesce(a.verlust_pct, 0) as verlust_pct, a.lieferant_id, l.name as lieferant,
         case
           when a.einheit in ('kg', 'Liter', 'l') then round(z.menge_g * k.faktor / 1000 * (1 + coalesce(a.verlust_pct, 0) / 100), 3)
           when a.einheit = 'Gramm' then round(z.menge_g * k.faktor * (1 + coalesce(a.verlust_pct, 0) / 100), 1)
         end as menge_artikel
  from k
  join zutatengruppe g on g.rezept_id = k.zutat_rezept_id
  join zutat z on z.gruppe_id = g.id and z.komponente_id is null
  left join artikel a on a.id = z.artikel_id
  left join lieferant l on l.id = a.lieferant_id
  union all
  -- Unterrezept ohne eine einzige Zutat: als offene Zeile führen, sonst gälte die Position als vollständig.
  select k.*,
         null::uuid, k.zutat_rezept || ' (Unterrezept ohne Zutaten)', null::numeric, false,
         null::numeric,
         null::uuid, null::text, null::text, null::text, null::numeric,
         0::numeric, null::uuid, null::text,
         null::numeric
  from k
  where k.tiefe > 1
    and not exists (select 1 from zutatengruppe g join zutat z on z.gruppe_id = g.id where g.rezept_id = k.zutat_rezept_id)
)
select saison_id, bezug_typ, bezug_id, bezug, sortierung, quelle, bedarf_am, liefern_bis,
       komponente_id, komponente, einheit, menge_komponente, rezept_id, rezept, rezept_status,
       zutat_rezept_id, zutat_rezept, zutat_id, zutat, menge_basis_g, menge_zutat_g,
       artikel_id, artikel, artikelnummer, artikel_einheit, preis_pro_einheit, verlust_pct,
       menge_artikel, round(menge_artikel * preis_pro_einheit, 2) as kosten_chf,
       lieferant_id, lieferant,
       -- Annahme: Rezept nicht freigegeben, Menge der Zutat als Annahme vermerkt, oder Liter als Kilogramm gerechnet.
       (rezept_status <> 'freigegeben' or zutat_annahme or einheit = 'l' or coalesce(artikel_einheit in ('Liter', 'l'), false)) as annahme,
       case
         when zutat_id is null then 'Unterrezept ohne Zutaten'
         when artikel_id is null then 'kein Artikel'
         when menge_komponente is null then 'Menge der Komponente fehlt'
         when einheit = 'Stk' then 'Stück nicht umrechenbar'
         when faktor is null then 'Ergibt-Menge des Rezepts fehlt'
         when menge_basis_g is null then 'Menge der Zutat fehlt'
         when menge_artikel is null then 'Einheit ' || coalesce(artikel_einheit, '[Einheit]') || ': Menge von Hand'
       end as offen_grund,
       concat_ws('; ',
         -- Stufe 1: Bedarf der Komponente ÷ Ergibt-Menge. Unterrezept: dessen Bedarf in Gramm (Faktor × Ergibt-Menge) ÷ Ergibt-Menge.
         case when tiefe = 1
              then coalesce(trim_scale(menge_komponente) || ' ' || einheit, '[Menge]') || ' ' || komponente
              else coalesce(trim_scale(round(faktor * ergibt_g, 1)) || ' g', '[Menge]') || ' ' || zutat_rezept || ' (Unterrezept für ' || komponente || ')'
         end
           || ' ÷ ' || coalesce(trim_scale(ergibt_g) || ' g', '[Menge]') || ' je Charge'
           || coalesce(' = Faktor ' || trim_scale(round(faktor, 3)), ''),
         zutat || ' ' || coalesce(trim_scale(menge_basis_g) || ' g', '[Menge]')
           || coalesce(' × ' || trim_scale(round(faktor, 3)) || ' = ' || trim_scale(menge_zutat_g) || ' g', ''),
         case
           when zutat_id is null then 'das Unterrezept hat noch keine Zutaten'
           when artikel_id is null then 'kein Artikel verknüpft'
           when menge_artikel is null and menge_zutat_g is not null
             then artikel || ' in ' || coalesce(artikel_einheit, '[Einheit]') || ': Menge von Hand'
           when menge_artikel is not null
             then artikel || ': ' || trim_scale(menge_artikel) || ' ' || artikel_einheit
                  || case when verlust_pct <> 0 then ' inkl. ' || trim_scale(verlust_pct) || ' % Verlust' else '' end
                  || coalesce(' × CHF ' || to_char(preis_pro_einheit, 'FM999999990.00') || ' = CHF '
                              || to_char(round(menge_artikel * preis_pro_einheit, 2), 'FM999999990.00'), '; [Preis]')
         end,
         case when rezept_status <> 'freigegeben' then 'Rezept ' || rezept_status end
       ) as herleitung
from x;

-- 3. Positionen (Verknüpfung auch ohne Saison, Herleitung Kleinanlass) ------------------------------------------------
create or replace view public.einkauf_position with (security_invoker = true) as
with za as (
  select saison_id, bezug_id, komponente_id, einheit,
         min(rezept_id::text)::uuid as rezept_id, min(rezept) as rezept, min(rezept_status) as rezept_status,
         count(*)::int as zutaten,
         count(artikel_id)::int as zutaten_mit_artikel,
         count(*) filter (where artikel_id is null)::int as zutaten_ohne_artikel,
         count(*) filter (where artikel_id is not null and menge_artikel is null)::int as zutaten_ohne_menge,
         case when count(*) filter (where kosten_chf is null) = 0 then sum(kosten_chf) end as kosten_chf,
         string_agg(zutat, ', ' order by zutat) filter (where artikel_id is null) as namen_ohne_artikel,
         string_agg(zutat || ' (' || offen_grund || ')', ', ' order by zutat) filter (where artikel_id is not null and menge_artikel is null) as namen_ohne_menge
  from einkauf_zutat
  group by saison_id, bezug_id, komponente_id, einheit
), m as (
  select b.*, z.name as komponente, z.kategorie, z.status, z.nur_vor_ort,
         za.rezept_id, za.rezept, za.rezept_status, za.zutaten, za.zutaten_mit_artikel, za.zutaten_ohne_artikel, za.zutaten_ohne_menge,
         za.kosten_chf as kosten_rezept, za.namen_ohne_artikel, za.namen_ohne_menge,
         coalesce(za.zutaten_mit_artikel, 0) > 0 as ueber_rezept,
         ar.id as h_artikel_id, ar.name as h_artikel, ar.artikelnummer as h_artikelnummer, ar.einheit as h_einheit,
         ar.preis_pro_einheit as h_preis, coalesce(ar.verlust_pct, 0) as h_verlust,
         l.id as h_lieferant_id, l.name as h_lieferant,
         -- Nur gleiche Einheiten: kg ↔ kg, l ↔ Liter, Stk ↔ Stk. Gebinde (Schale, Bund …) lassen sich nicht umrechnen.
         coalesce((b.einheit = 'kg' and ar.einheit = 'kg') or (b.einheit = 'l' and ar.einheit in ('Liter', 'l')) or (b.einheit = 'Stk' and ar.einheit = 'Stk'), false) as umrechenbar
  from einkauf_bedarf b
  join komponente_zuteilung z on z.id = b.komponente_id
  -- Kleinanlässe haben keine Saison: saison_id ist dort leer, darum «is not distinct from».
  left join za on za.bezug_id = b.bezug_id and za.saison_id is not distinct from b.saison_id
              and za.komponente_id = b.komponente_id and za.einheit = b.einheit
  left join artikel ar on ar.id = z.hauptartikel_id
  left join lieferant l on l.id = ar.lieferant_id
), r as (
  select m.*,
         case when m.ueber_rezept then 'rezept' when m.h_artikel_id is not null then 'hauptartikel'
              when m.status = 'Zukauf' then 'zukauf' else 'offen' end as weg,
         case when not m.ueber_rezept and m.umrechenbar then round(m.menge * (1 + m.h_verlust / 100), 3) end as h_menge,
         t.liefertermin, t.bestellen_bis
  from m
  left join lateral lieferant_bestelltermin(case when m.ueber_rezept then null else m.h_lieferant_id end, m.liefern_bis) t on true
)
select saison_id, bezug_typ, bezug, sortierung, quelle, bedarf_am, liefern_bis,
       komponente_id, komponente, kategorie, status, nur_vor_ort,
       case weg when 'hauptartikel' then 'artikel' else weg end as typ,
       menge as menge_komponente, einheit,
       case when weg = 'hauptartikel' then h_artikel_id end as artikel_id,
       case when weg = 'hauptartikel' then h_artikel end as artikel,
       case when weg = 'hauptartikel' then h_artikelnummer end as artikelnummer,
       case when weg = 'hauptartikel' then h_einheit end as artikel_einheit,
       case when weg = 'hauptartikel' then h_preis end as preis_pro_einheit,
       case when weg = 'hauptartikel' then h_verlust end as verlust_pct,
       h_menge as menge_artikel,
       case weg when 'rezept' then kosten_rezept when 'hauptartikel' then round(h_menge * h_preis, 2) end as kosten_chf,
       case when weg = 'hauptartikel' then h_lieferant_id end as lieferant_id,
       case when weg = 'hauptartikel' then h_lieferant end as lieferant,
       liefertermin, bestellen_bis,
       concat_ws('; ',
         case bezug_typ
           when 'welle' then 'Bedarf der ' || bezug || ' am Produktionstag ' || coalesce(to_char(bedarf_am, 'DD.MM.YYYY'), '[Datum]')
           when 'kleinanlass' then 'Bedarf des Kleinanlasses ' || bezug || ' am Produktionstag ' || coalesce(to_char(bedarf_am, 'DD.MM.YYYY'), '[Datum]')
                || ' (erster Service minus Vorlauf)'
           else 'Bedarf des ganzen Anlasses ' || bezug || ' zur Anlieferung am ' || coalesce(to_char(bedarf_am, 'DD.MM.YYYY'), '[Datum]')
                || ' (Annahme: keine Verteilung auf die Tage)'
         end,
         case
           when weg = 'rezept' then 'über das Rezept ' || rezept || ' (' || rezept_status || '): ' || zutaten_mit_artikel || ' von ' || zutaten || ' Zutaten verknüpft'
                || coalesce('; ohne Artikel: ' || namen_ohne_artikel, '')
                || coalesce('; Menge von Hand: ' || namen_ohne_menge, '')
                || coalesce('; Kosten CHF ' || to_char(kosten_rezept, 'FM999999990.00'), '; Kosten [Preis], weil unvollständig')
           when weg = 'zukauf' then 'Zukauf: Artikel [Artikel] zuordnen'
           when weg = 'offen' then 'kein Rezept mit verknüpften Zutaten und kein Hauptartikel'
           when menge is null then 'Menge der Komponente fehlt'
           when not umrechenbar then 'Einheit ' || einheit || ' der Komponente passt nicht zu ' || coalesce(h_einheit, '[Einheit]') || ' des Artikels: Menge von Hand'
           else trim_scale(menge) || ' ' || einheit || ' × (1 + ' || trim_scale(h_verlust) || ' % Verlust) = ' || trim_scale(h_menge) || ' ' || h_einheit
                || coalesce(' × CHF ' || to_char(h_preis, 'FM999999990.00') || ' = CHF ' || to_char(round(h_menge * h_preis, 2), 'FM999999990.00'), '; [Preis]')
                || ' (Annahme: Hauptartikel statt Rezept)'
         end,
         case when weg = 'hauptartikel' and bedarf_am is not null
              then 'Lieferung bis ' || to_char(liefern_bis, 'DD.MM.YYYY') || ' (' || vorlauf || ' Tag(e) vor Bedarf)'
                   || case when h_lieferant_id is null then '; [Lieferant]'
                           when liefertermin is null then '; Liefertage von ' || h_lieferant || ' fehlen'
                           else '; ' || h_lieferant || ' liefert am ' || to_char(liefertermin, 'DD.MM.YYYY')
                                || ', bestellen bis ' || to_char(bestellen_bis, 'DD.MM.YYYY HH24') || ' Uhr' end
         end
       ) as herleitung,
       weg, rezept_id, rezept, rezept_status,
       coalesce(zutaten, 0) as zutaten,
       coalesce(zutaten_ohne_artikel, 0) as zutaten_ohne_artikel,
       coalesce(zutaten_ohne_menge, 0) as zutaten_ohne_menge,
       bezug_id
from r;

-- 4. Einkaufsliste eines Kleinanlasses --------------------------------------------------------------------------------
-- Antwort wie einkauf_liste: summe (saison_id leer, saison = Name des Anlasses, dazu anlass_id), artikel, positionen,
-- zutaten (Zutaten ohne Unterrezept in den Rezepten des Anlasses und davon mit Artikel verknüpft).
-- Kein Kleinanlass mit dieser id: Antwort null.
create function public.einkauf_liste_anlass(p_anlass uuid)
returns jsonb
language sql
stable
set search_path = public
as $$
  with recursive s as (
    select a.id, a.name
    from anlass a
    where a.id = p_anlass and a.produktion = 'anlass'
  ), p as materialized (
    select p as z from einkauf_position p where p.saison_id is null and p.bezug_id = 'kleinanlass:' || p_anlass
  ), a as materialized (
    select a as z from einkauf_artikel a where a.saison_id is null and a.bezug_id = 'kleinanlass:' || p_anlass
  ), rz as (
      select distinct c.rezept_id
      from produktionsliste_anlass pl
      join komponente c on c.id = pl.komponente_id
      where pl.anlass_id = p_anlass and c.rezept_id is not null
    union
      select z.komponente_id
      from rz
      join zutatengruppe g on g.rezept_id = rz.rezept_id
      join zutat z on z.gruppe_id = g.id and z.komponente_id is not null
  )
  select jsonb_build_object(
    'summe', (select to_jsonb(x) from (
                select null::uuid as saison_id, s.name as saison, s.id as anlass_id, v.*
                from einkauf_summe_von(array(select z from p), array(select z from a)) v) x),
    'artikel', coalesce((select jsonb_agg(to_jsonb(z) order by (z).sortierung, (z).artikel_id) from a), '[]'::jsonb),
    'positionen', coalesce((select jsonb_agg(to_jsonb(z) order by (z).sortierung, (z).komponente_id, (z).einheit) from p), '[]'::jsonb),
    'zutaten', (select jsonb_build_object('zutaten', count(z.id), 'verknuepft', count(z.artikel_id))
                from rz
                join zutatengruppe g on g.rezept_id = rz.rezept_id
                join zutat z on z.gruppe_id = g.id and z.komponente_id is null)
  )
  from s;
$$;

comment on function public.einkauf_liste_anlass(uuid) is 'Einkauf eines Kleinanlasses (produktion = anlass): Summe, Artikelzeilen, Positionen und Zutaten-Zähler wie einkauf_liste, Bedarf am Produktionstag.';
revoke execute on function public.einkauf_liste_anlass(uuid) from public, anon;
grant execute on function public.einkauf_liste_anlass(uuid) to authenticated;
