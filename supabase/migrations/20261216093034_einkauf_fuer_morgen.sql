-- Einkaufsliste pro Produktionstag (Wunsch Dominik 16.12.2026): «Wenn ich Gerichte oder Komponenten für einen nächsten
-- Tag plane, ist es wichtig, dass ich schon am Vortag eine Shoppingliste habe, was alles vor Ort sein müsste.»
-- Entscheid 16.12. (Karte «Ja, so bauen»): Reiter Einkauf › Für morgen.
--
-- Der bisherige Einkauf (einkauf_bedarf) rechnet pro Welle mit dem theoretischen Produktionstag. Diese Funktion nimmt
-- stattdessen, was an einem Tag tatsächlich produziert wird, mit denselben Quellen wie die Liste «Heute»:
--   * Wellen der Saison am Produktionstag laut Wellenplan/-vorschlag (wenn nicht als Ganzes umgeplant),
--   * Kleinanlässe am Produktionstag (erster Service minus Vorlauf, Lager angerechnet), wenn nicht umgeplant,
--   * Termine «Einplanen» an diesem Tag (mit Menge = Teilmenge, ohne Menge = ganze Welle bzw. ganzer Anlass),
--   * Lagerproduktion an diesem Tag.
-- Nur Offenes (nicht abgehakt). Lagerware (ab_lager) fällt weg. Überfälliges von früheren Tagen zählt nicht mit
-- (Annahme: dafür wurde schon eingekauft).
-- Über die Rezepte (mit Unterrezepten, wie einkauf_zutat) werden die Zutaten pro Artikel zusammengezählt; Komponenten
-- ohne Rezept mit Hauptartikel kommen als Artikel; Zukauf (CF 4/5) wird markiert.
--
-- Grundvorräte (Dominik 16.12.: «Salz, Mehl, Öl und so weiter musst du nicht auf die Liste nehmen») stehen in der
-- Tabelle einkauf_grundvorrat: pro Artikel oder, für Zutaten ohne Artikel, pro Bezeichnung. Auf der Liste lässt sich
-- jede Zeile als Grundvorrat markieren oder zurückholen. Die Erstbefüllung unten ist eine Annahme.

-- 1. Grundvorräte ------------------------------------------------------------------------------------------------------
create table public.einkauf_grundvorrat (
  id           uuid primary key default gen_random_uuid(),
  artikel_id   uuid unique references public.artikel(id) on delete cascade,
  bezeichnung  text unique check (bezeichnung = lower(trim(bezeichnung)) and bezeichnung <> ''),
  annahme      boolean not null default false,
  erfasst_am   timestamptz not null default now(),
  erfasst_von  uuid references auth.users(id) on delete set null default auth.uid(),
  check ((artikel_id is null) <> (bezeichnung is null))
);
comment on table public.einkauf_grundvorrat is 'Grundvorräte (Salz, Mehl, Öl …), die nicht auf die Einkaufsliste «Für morgen» kommen: pro Artikel oder, für Rezept-Zutaten ohne Artikel, pro Bezeichnung (klein geschrieben). annahme = aus der Erstbefüllung 16.12.2026, nicht von Hand.';
create index on public.einkauf_grundvorrat (erfasst_von);

alter table public.einkauf_grundvorrat enable row level security;
create policy lesen on public.einkauf_grundvorrat for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.einkauf_grundvorrat for insert to authenticated with check ((select public.ist_planer()));
create policy loeschen on public.einkauf_grundvorrat for delete to authenticated using ((select public.ist_planer()));
revoke all on public.einkauf_grundvorrat from anon;

-- Erstbefüllung (Annahme): Salz, Wasser, Mehl, gängige Öle.
insert into public.einkauf_grundvorrat (artikel_id, annahme)
select a.id, true from public.artikel a
where a.name ~* '^(speisesalz|fleur de sel|weissmehl|high oleic sonnenblumenöl|olivenöl)'
on conflict do nothing;

insert into public.einkauf_grundvorrat (bezeichnung, annahme)
select distinct lower(trim(z.bezeichnung)), true
from public.zutat z
where z.artikel_id is null and z.komponente_id is null
  and (lower(trim(z.bezeichnung)) ~ '^(salz|speisesalz|meersalz|fleur de sel|prise salz|grosse prise salz|pr salz|tlsalz)([ ,(&].*)?$'
    or lower(trim(z.bezeichnung)) ~ '^(g |eis|pasta|salz)?wasser([ ,(].*)?$'
    or lower(trim(z.bezeichnung)) ~ '^(weiss|halbweiss|weizen)?mehl([ ,(].*)?$'
    or lower(trim(z.bezeichnung)) ~ '^(raps|sonnenblumen|erdnuss|pflanzen|speise|oliven)?öl([ ,(].*)?$'
    or lower(trim(z.bezeichnung)) ~ '^(neutrales öl|erdnuss- oder rapsöl|natives olivenöl extra)')
on conflict do nothing;

-- 2. Einkauf eines Produktionstags ---------------------------------------------------------------------------------------
create function public.einkauf_tag(p_tag date)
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
              when exists (select 1 from zut where zut.nr = b.nr) then 'rezept'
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
  'ohne_weg', coalesce((select jsonb_agg(jsonb_build_object(
      'komponente_id', w.komponente_id, 'komponente', w.komponente, 'bezug', w.bezug, 'menge', w.menge, 'einheit', w.einheit, 'weg', w.weg) order by w.komponente)
    from weg w where w.weg = 'offen' or (w.weg = 'zukauf' and w.hauptartikel_id is null)), '[]'::jsonb)
)
$function$;
comment on function public.einkauf_tag(date) is 'Einkaufsliste eines Produktionstags: was an p_tag eingeplant ist (Welle, Kleinanlass, Termin, Lagerproduktion; nur Offenes, ohne Lagerware) über die Rezepte zu Artikeln summiert, ohne Grundvorräte. JSON mit tag, produktion, positionen, grundvorrat, ohne_weg.';
revoke execute on function public.einkauf_tag(date) from public, anon;
grant execute on function public.einkauf_tag(date) to authenticated;
