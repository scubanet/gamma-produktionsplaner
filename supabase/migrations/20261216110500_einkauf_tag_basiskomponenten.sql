-- Einkauf morgen: Basiskomponenten nicht in Rohware auflösen (Entscheid Dominik 16.12.2026, Karte
-- «Basiskomponenten nicht aufteilen»). Anlass: Gemüsefond in vier Salaten der Welle 1 brachte 13.4 kg Futterrüebli,
-- Sellerie, Pastinaken und Stangensellerie auf die Liste, obwohl der Fond in eigenen Chargen produziert wird.
-- Regel: Ein Unterrezept, das eine eigene Komponente hat (Basiskomponente, z. B. Gemüsefond, Jus ohne Alkohol),
-- wird nicht aufgelöst. Es erscheint im neuen Teil «basiskomponenten» mit Menge und Herleitung (eigene Charge oder
-- aus dem Lager, mit Lagerbestand ohne Abgelaufenes). Seine Rohware kommt nur auf die Liste, wenn die Basiskomponente selbst an dem Tag eingeplant ist.

create or replace function public.einkauf_tag(p_tag date)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $function$
with recursive
t as (select p_tag as tag),
wv as materialized (
  select saison_id, komponente_id, nr, menge, einheit_total from public.wellen_vorschlag
),
pc as materialized (
  select c.saison_id, c.komponente_id, c.welle_nr, c.produktion_am
  from public.produktion_checkliste c, t
  where c.produktion_am = t.tag and c.erledigt_am is null and c.welle_nr > 0
),
pca as materialized (
  select c.anlass_id, c.anlass, c.komponente_id, c.menge, c.einheit_total, c.art, c.produktion_am, c.erledigt_am, c.anlass_status
  from public.produktion_checkliste_anlass c
),
pt as materialized (
  select p.* from public.produktion_termin p, t where p.tag = t.tag and p.erledigt_am is null
),
-- Alles, was an diesem Tag produziert wird (gleiche Quellen wie die Liste «Heute», nur dieser Tag, nur nicht Erledigtes)
roh as (
  -- Welle der Saison am Produktionstag laut Wellenplan/-vorschlag, sofern nicht als Ganzes umgeplant
  select 'welle'::text as quelle, c.komponente_id, s.name || ', Welle ' || c.welle_nr as bezug, v.menge, v.einheit_total as einheit,
         'Produktionstag ' || to_char(c.produktion_am, 'DD.MM.YYYY') || ' laut Wellenplan; Menge = ganze Welle laut Wellenvorschlag' as herleitung
  from pc c
  join public.saison s on s.id = c.saison_id
  join wv v on v.saison_id = c.saison_id and v.komponente_id = c.komponente_id and v.nr = c.welle_nr
  where not exists (select 1 from public.produktion_termin x where x.menge is null and x.anlass_id is null and x.saison_id = c.saison_id
                      and x.welle_nr = c.welle_nr and x.komponente_id = c.komponente_id)
  union all
  -- Kleinanlass am Produktionstag (erster Service minus Vorlauf), sofern nicht als Ganzes umgeplant; Lager angerechnet
  select 'kleinanlass', c.komponente_id, c.anlass, c.menge, c.einheit_total,
         'Produktionstag ' || to_char(c.produktion_am, 'DD.MM.YYYY') || ' des Kleinanlasses (erster Service minus Vorlauf); Menge laut Planung, Lagerbestand angerechnet'
  from pca c, t
  where c.produktion_am = t.tag and c.erledigt_am is null and c.art in ('ok', 'offen')
    and c.anlass_status not in ('durchgefuehrt', 'abgerechnet')
    and not exists (select 1 from public.produktion_termin x where x.menge is null and x.anlass_id = c.anlass_id and x.komponente_id = c.komponente_id)
  union all
  -- Eingeplant mit Menge (Teilmenge)
  select 'termin', p.komponente_id, coalesce(s.name || ', Welle ' || p.welle_nr, a.name), p.menge,
         coalesce(p.einheit,
                  (select min(v.einheit_total) from wv v where v.saison_id = p.saison_id and v.komponente_id = p.komponente_id and v.nr = p.welle_nr),
                  (select min(c.einheit_total) from pca c where c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)),
         'Eingeplant auf ' || to_char(p.tag, 'DD.MM.YYYY') || ' mit Menge'
  from pt p
  left join public.saison s on s.id = p.saison_id
  left join public.anlass a on a.id = p.anlass_id
  where p.menge is not null
  union all
  -- Eingeplant ohne Menge: ganze Welle
  select 'termin', p.komponente_id, s.name || ', Welle ' || p.welle_nr, v.menge, v.einheit_total,
         'Eingeplant auf ' || to_char(p.tag, 'DD.MM.YYYY') || '; Menge = ganze Welle laut Wellenvorschlag'
  from pt p
  join public.saison s on s.id = p.saison_id
  join wv v on v.saison_id = p.saison_id and v.komponente_id = p.komponente_id and v.nr = p.welle_nr
  where p.menge is null and p.anlass_id is null
  union all
  -- Eingeplant ohne Menge: ganzer Kleinanlass (Lager angerechnet)
  select 'termin', p.komponente_id, c.anlass, c.menge, c.einheit_total,
         'Eingeplant auf ' || to_char(p.tag, 'DD.MM.YYYY') || '; Menge laut Planung des Anlasses, Lagerbestand angerechnet'
  from pt p
  join pca c on c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id
  where p.menge is null and p.anlass_id is not null and c.art in ('ok', 'offen') and c.erledigt_am is null
  union all
  -- Ans Lager produzieren
  select 'lager', l.komponente_id, 'ans Lager', l.menge, l.einheit,
         'Lagerproduktion geplant auf ' || to_char(l.tag, 'DD.MM.YYYY')
  from public.lagerproduktion l, t
  where l.tag = t.tag and l.erledigt_am is null
),
b as (
  select row_number() over (order by z.name, r.bezug) as nr, r.*, z.name as komponente, z.status, z.rezept_id, z.hauptartikel_id,
         case when r.einheit in ('kg', 'l') then r.menge * 1000 end as menge_g
  from roh r
  join public.komponente_zuteilung z on z.id = r.komponente_id
  where not z.ab_lager
),
baum as (
  select b.nr, b.rezept_id, 1 as tiefe,
         b.menge_g / nullif(case when r.typ = 'gericht' then r.basis_portionen::numeric * r.portion_g else r.ergibt_g end, 0) as faktor
  from b join public.rezept r on r.id = b.rezept_id
  where b.status is distinct from 'Zukauf'
  union all
  select t.nr, z.komponente_id, t.tiefe + 1,
         z.menge_g * t.faktor / nullif(case when r.typ = 'gericht' then r.basis_portionen::numeric * r.portion_g else r.ergibt_g end, 0)
  from baum t
  join public.zutatengruppe g on g.rezept_id = t.rezept_id
  join public.zutat z on z.gruppe_id = g.id and z.komponente_id is not null
  join public.rezept r on r.id = z.komponente_id
  where t.tiefe < 5
    -- Basiskomponenten (Unterrezept mit eigener Komponente, z. B. Gemüsefond) nicht in Rohware auflösen
    and not exists (select 1 from public.komponente k where k.rezept_id = z.komponente_id)
),
-- Basiskomponenten, die in den Rezepten des Tages stecken: eigene Charge oder aus dem Lager, nicht einkaufen
eigen as (
  select r.id as rezept_id, r.name as komponente,
         case when count(*) filter (where z.menge_g is null or t.faktor is null) = 0 then round(sum(z.menge_g * t.faktor) / 1000, 3) end as menge_kg,
         string_agg(distinct b.komponente, ', ') as fuer,
         string_agg(b.komponente || ' (' || coalesce(b.bezug, '[Bezug]') || '): '
                    || coalesce(trim_scale(round(z.menge_g * t.faktor / 1000, 3)) || ' kg', '[Menge]'), '; ' order by b.komponente, b.bezug) as herleitung,
         exists (select 1 from b x join public.komponente k on k.id = x.komponente_id where k.rezept_id = r.id) as auch_eingeplant,
         (select sum(lb.menge) - sum(lb.menge_abgelaufen) from public.lager_bestand lb join public.komponente k on k.produkt_id = lb.produkt_id where k.rezept_id = r.id) as im_lager,
         (select min(lb.einheit) from public.lager_bestand lb join public.komponente k on k.produkt_id = lb.produkt_id where k.rezept_id = r.id) as lager_einheit
  from baum t
  join b on b.nr = t.nr
  join public.zutatengruppe g on g.rezept_id = t.rezept_id
  join public.zutat z on z.gruppe_id = g.id and z.komponente_id is not null
  join public.rezept r on r.id = z.komponente_id
  where exists (select 1 from public.komponente k where k.rezept_id = z.komponente_id)
  group by r.id, r.name
),
zut as (
  select t.nr, z.id as zutat_id, z.bezeichnung as zutat, z.menge_g as menge_basis_g, round(z.menge_g * t.faktor, 1) as menge_zutat_g,
         a.id as artikel_id, a.einheit as artikel_einheit, coalesce(a.verlust_pct, 0) as verlust_pct,
         case when a.einheit in ('kg', 'Liter', 'l') then round(z.menge_g * t.faktor / 1000 * (1 + coalesce(a.verlust_pct, 0) / 100), 3)
              when a.einheit = 'Gramm' then round(z.menge_g * t.faktor * (1 + coalesce(a.verlust_pct, 0) / 100), 1) end as menge_artikel
  from baum t
  join public.zutatengruppe g on g.rezept_id = t.rezept_id
  join public.zutat z on z.gruppe_id = g.id and z.komponente_id is null
  left join public.artikel a on a.id = z.artikel_id
),
-- Weg pro Komponente wie im Einkauf: Rezept mit Zutaten, sonst Hauptartikel, sonst Zukauf/offen
weg as (
  select b.*,
         case when b.status = 'Zukauf' then 'zukauf'
              when exists (select 1 from zut where zut.nr = b.nr)
                or exists (select 1 from public.zutatengruppe g join public.zutat z on z.gruppe_id = g.id
                           where g.rezept_id = b.rezept_id and z.komponente_id is not null) then 'rezept'
              when b.hauptartikel_id is not null then 'hauptartikel'
              else 'offen' end as weg
  from b
),
zeilen as (
  -- Zutaten aus den Rezepten
  select w.nr, w.komponente, w.bezug, w.menge, w.einheit, z.artikel_id, z.zutat, z.menge_artikel, z.artikel_einheit,
         z.menge_zutat_g, z.verlust_pct,
         case when z.artikel_id is null then 'kein Artikel'
              when w.menge is null then 'Menge der Komponente fehlt'
              when w.einheit not in ('kg', 'l') then 'Einheit ' || w.einheit || ' nicht umrechenbar'
              when z.menge_basis_g is null then 'Menge der Zutat fehlt'
              when z.menge_artikel is null then 'Einheit ' || coalesce(z.artikel_einheit, '[Einheit]') || ': Menge von Hand' end as offen_grund
  from weg w join zut z on z.nr = w.nr
  where w.weg = 'rezept'
  union all
  -- Hauptartikel statt Rezept, auch Zukauf mit Artikel
  select w.nr, w.komponente, w.bezug, w.menge, w.einheit, a.id, w.komponente,
         case when (w.einheit = 'kg' and a.einheit = 'kg') or (w.einheit = 'l' and a.einheit in ('Liter', 'l')) or (w.einheit = 'Stk' and a.einheit = 'Stk')
              then round(w.menge * (1 + coalesce(a.verlust_pct, 0) / 100), 3) end,
         a.einheit, null, coalesce(a.verlust_pct, 0),
         case when w.menge is null then 'Menge der Komponente fehlt'
              when not ((w.einheit = 'kg' and a.einheit = 'kg') or (w.einheit = 'l' and a.einheit in ('Liter', 'l')) or (w.einheit = 'Stk' and a.einheit = 'Stk'))
              then 'Einheit ' || coalesce(w.einheit, '[Einheit]') || ' der Komponente passt nicht zu ' || coalesce(a.einheit, '[Einheit]') || ': Menge von Hand' end
  from weg w join public.artikel a on a.id = w.hauptartikel_id
  where w.weg in ('hauptartikel', 'zukauf')
)
,
pos as (
  select coalesce(z.artikel_id::text, 'zutat:' || lower(trim(z.zutat))) as schluessel,
         z.artikel_id,
         min(z.zutat) as zutat,
         bool_or(w.weg = 'zukauf') as zukauf,
         case when count(*) filter (where z.offen_grund is not null) = 0 then sum(z.menge_artikel) end as menge,
         sum(z.menge_artikel) as menge_bekannt,
         case when z.artikel_id is null and count(*) filter (where z.menge_zutat_g is null) = 0 then round(sum(z.menge_zutat_g) / 1000, 3) end as menge_rezept_kg,
         string_agg(distinct z.offen_grund, ', ') as offen_grund,
         string_agg(distinct z.komponente, ', ') as fuer,
         string_agg(z.komponente || ' (' || coalesce(z.bezug, '[Bezug]') || '): '
                    || case when z.menge_artikel is not null then trim_scale(z.menge_artikel) || ' ' || z.artikel_einheit
                            when z.menge_zutat_g is not null then trim_scale(z.menge_zutat_g) || ' g laut Rezept'
                            else '[Menge]' end
                    || case when z.verlust_pct <> 0 and z.menge_artikel is not null then ' inkl. ' || trim_scale(z.verlust_pct) || ' % Verlust' else '' end,
                    '; ' order by z.komponente, z.bezug) as herleitung
  from zeilen z
  join weg w on w.nr = z.nr
  group by 1, 2
),
pos2 as (
  select p.*, a.name as artikel, a.artikelnummer, a.einheit as artikel_einheit, a.preis_pro_einheit, a.lieferant_id, l.name as lieferant,
         exists (select 1 from public.einkauf_grundvorrat g
                  where g.artikel_id = p.artikel_id
                     or (p.artikel_id is null and g.bezeichnung = lower(trim(p.zutat)))) as grundvorrat,
         (select sum(bp.menge) from public.bestell_position bp where bp.bestellung_id is null and bp.artikel_id = p.artikel_id) as auf_bestellliste
  from pos p
  left join public.artikel_mit_preis a on a.id = p.artikel_id
  left join public.lieferant l on l.id = a.lieferant_id
)
select jsonb_build_object(
  'tag', (select tag from t),
  'produktion', coalesce((select jsonb_agg(jsonb_build_object(
      'komponente_id', w.komponente_id, 'komponente', w.komponente, 'bezug', w.bezug, 'quelle', w.quelle,
      'menge', w.menge, 'einheit', w.einheit, 'weg', w.weg, 'herleitung', w.herleitung) order by w.komponente, w.bezug) from weg w), '[]'::jsonb),
  'positionen', coalesce((select jsonb_agg(jsonb_build_object(
      'schluessel', p.schluessel, 'artikel_id', p.artikel_id, 'artikel', coalesce(p.artikel, p.zutat), 'zutat', p.zutat,
      'artikelnummer', p.artikelnummer, 'einheit', coalesce(p.artikel_einheit, case when p.artikel_id is null then 'kg' end),
      'menge', case when p.artikel_id is null then p.menge_rezept_kg else p.menge end,
      'menge_bekannt', p.menge_bekannt,
      'preis_pro_einheit', p.preis_pro_einheit,
      'kosten_chf', round(p.menge * p.preis_pro_einheit, 2),
      'lieferant_id', p.lieferant_id, 'lieferant', p.lieferant, 'zukauf', p.zukauf,
      'offen_grund', p.offen_grund, 'fuer', p.fuer, 'herleitung', p.herleitung,
      'auf_bestellliste', p.auf_bestellliste) order by coalesce(p.artikel, p.zutat))
    from pos2 p where not p.grundvorrat), '[]'::jsonb),
  'grundvorrat', coalesce((select jsonb_agg(jsonb_build_object('schluessel', p.schluessel, 'artikel_id', p.artikel_id, 'artikel', coalesce(p.artikel, p.zutat), 'zutat', p.zutat) order by coalesce(p.artikel, p.zutat))
    from pos2 p where p.grundvorrat), '[]'::jsonb),
  'basiskomponenten', coalesce((select jsonb_agg(jsonb_build_object(
      'rezept_id', e.rezept_id, 'komponente', e.komponente, 'menge_kg', e.menge_kg, 'fuer', e.fuer,
      'herleitung', e.herleitung, 'auch_eingeplant', e.auch_eingeplant, 'im_lager', e.im_lager, 'lager_einheit', e.lager_einheit) order by e.komponente) from eigen e), '[]'::jsonb),
  'ohne_weg', coalesce((select jsonb_agg(jsonb_build_object(
      'komponente_id', w.komponente_id, 'komponente', w.komponente, 'bezug', w.bezug, 'menge', w.menge, 'einheit', w.einheit, 'weg', w.weg) order by w.komponente)
    from weg w where w.weg = 'offen' or (w.weg = 'zukauf' and w.hauptartikel_id is null)), '[]'::jsonb)
)
$function$;

comment on function public.einkauf_tag(date) is 'Einkaufsliste eines Produktionstags: was an p_tag eingeplant ist (Welle, Kleinanlass, Termin, Lagerproduktion; nur Offenes, ohne Lagerware) über die Rezepte zu Artikeln summiert, ohne Grundvorräte; Basiskomponenten (Unterrezepte mit eigener Komponente) nicht aufgelöst. JSON mit tag, produktion, positionen, grundvorrat, basiskomponenten, ohne_weg.';
