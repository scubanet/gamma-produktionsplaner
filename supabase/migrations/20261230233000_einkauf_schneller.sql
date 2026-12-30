-- Tempo: Einkaufsliste. Es ändert sich keine Zahl, nur der Rechenweg:
--  1. lieferant_bestelltermin in plpgsql: der Plan bleibt pro Verbindung gemerkt (vorher wurde er für jede Position neu gemacht).
--  2. einkauf_artikel_von fasst Positionen und Zutaten pro Artikel zusammen; einkauf_liste gibt ihm die schon gerechneten
--     Positionen, statt sie über die View einkauf_artikel ein zweites Mal zu rechnen. einkauf_liste_anlass ebenso.
--  3. Beide Listen rechnen zuerst alle Positionen und filtern danach (materialized): der Filter auf eine Saison oder einen
--     Anlass mitten in der View brachte den Planer dazu, den Bedarf pro Komponente neu zu rechnen (10 s statt 0.4 s).

create or replace function public.lieferant_bestelltermin(p_lieferant uuid, p_liefern_bis date)
returns table(liefertermin date, bestellen_bis timestamp without time zone)
language plpgsql stable
set search_path = public
as $$
begin
  if p_lieferant is null or p_liefern_bis is null then return; end if;
  return query
    select d::date, (d::date - l.vorlauf_tage) + make_interval(hours => l.bestellschluss_stunde)
    from lieferant l
    cross join lateral generate_series(p_liefern_bis::timestamp, p_liefern_bis::timestamp - interval '13 days', interval '-1 day') d
    where l.id = p_lieferant
      and extract(isodow from d)::int = any (l.liefertage)
    order by d desc
    limit 1;
end
$$;

create function public.einkauf_artikel_von(p_positionen public.einkauf_position[], p_zutaten public.einkauf_zutat[])
returns table(saison_id uuid, bezug_typ text, bezug text, sortierung integer, quelle text, bedarf_am date, liefern_bis date,
              lieferant_id uuid, lieferant text, artikel_id uuid, artikel text, artikelnummer text, artikel_einheit text, preis_pro_einheit numeric,
              komponenten bigint, komponenten_namen text, menge_artikel numeric, kosten_chf numeric, liefertermin date,
              bestellen_bis timestamp without time zone, herleitung text, wege text, annahme boolean, komponenten_nicht_freigegeben bigint, bezug_id text)
language sql stable
set search_path = public
as $$
  with zeilen as (
    select p.saison_id, p.bezug_typ, p.bezug_id, p.bezug, p.sortierung, p.quelle, p.bedarf_am, p.liefern_bis, p.lieferant_id, p.lieferant,
           p.artikel_id, p.artikel, p.artikelnummer, p.artikel_einheit, p.preis_pro_einheit, p.komponente, p.menge_artikel, p.kosten_chf,
           p.herleitung, 'hauptartikel'::text as weg, true as annahme, false as nicht_freigegeben
    from unnest(p_positionen) p
    where p.weg = 'hauptartikel'
    union all
    select z.saison_id, z.bezug_typ, z.bezug_id, z.bezug, z.sortierung, z.quelle, z.bedarf_am, z.liefern_bis, z.lieferant_id, z.lieferant,
           z.artikel_id, z.artikel, z.artikelnummer, z.artikel_einheit, z.preis_pro_einheit, z.komponente, z.menge_artikel, z.kosten_chf,
           z.herleitung, 'rezept', z.annahme, z.rezept_status <> 'freigegeben'
    from unnest(p_zutaten) z
    where z.artikel_id is not null
  ), g as (
    select z.saison_id, z.bezug_typ, z.bezug_id, z.bezug, z.sortierung, z.quelle, z.bedarf_am, z.liefern_bis, z.lieferant_id, z.lieferant,
           z.artikel_id, z.artikel, z.artikelnummer, z.artikel_einheit, z.preis_pro_einheit,
           count(distinct z.komponente) as komponenten,
           string_agg(distinct z.komponente, ', ' order by z.komponente) as komponenten_namen,
           case when count(*) filter (where z.menge_artikel is null) = 0 then sum(z.menge_artikel) end as menge_artikel,
           case when count(*) filter (where z.kosten_chf is null) = 0 then sum(z.kosten_chf) end as kosten_chf,
           string_agg(z.komponente || ': ' || z.herleitung, ' | ' order by z.komponente, z.herleitung) as herleitung,
           string_agg(distinct z.weg, ', ' order by z.weg) as wege,
           bool_or(z.annahme) as annahme,
           count(distinct z.komponente) filter (where z.nicht_freigegeben) as komponenten_nicht_freigegeben
    from zeilen z
    group by z.saison_id, z.bezug_typ, z.bezug_id, z.bezug, z.sortierung, z.quelle, z.bedarf_am, z.liefern_bis, z.lieferant_id, z.lieferant,
             z.artikel_id, z.artikel, z.artikelnummer, z.artikel_einheit, z.preis_pro_einheit
  )
  select g.saison_id, g.bezug_typ, g.bezug, g.sortierung, g.quelle, g.bedarf_am, g.liefern_bis, g.lieferant_id, g.lieferant,
         g.artikel_id, g.artikel, g.artikelnummer, g.artikel_einheit, g.preis_pro_einheit, g.komponenten, g.komponenten_namen,
         g.menge_artikel, g.kosten_chf, t.liefertermin, t.bestellen_bis, g.herleitung, g.wege, g.annahme,
         g.komponenten_nicht_freigegeben, g.bezug_id
  from g
  left join lateral lieferant_bestelltermin(g.lieferant_id, g.liefern_bis) t on true
$$;
comment on function public.einkauf_artikel_von(public.einkauf_position[], public.einkauf_zutat[]) is
  'Einkauf pro Artikel aus den Positionen über den Hauptartikel und den Zutaten der Rezepte; Grundlage der View einkauf_artikel und der Einkaufsliste.';
revoke execute on function public.einkauf_artikel_von(public.einkauf_position[], public.einkauf_zutat[]) from public, anon;
grant execute on function public.einkauf_artikel_von(public.einkauf_position[], public.einkauf_zutat[]) to authenticated;

create or replace view public.einkauf_artikel with (security_invoker = true) as
select v.saison_id, v.bezug_typ, v.bezug, v.sortierung, v.quelle, v.bedarf_am, v.liefern_bis, v.lieferant_id, v.lieferant, v.artikel_id,
       v.artikel, v.artikelnummer, v.artikel_einheit, v.preis_pro_einheit, v.komponenten, v.komponenten_namen, v.menge_artikel, v.kosten_chf,
       v.liefertermin, v.bestellen_bis, v.herleitung, v.wege, v.annahme, v.komponenten_nicht_freigegeben, v.bezug_id
from public.einkauf_artikel_von(array(select p from public.einkauf_position p where p.weg = 'hauptartikel'),
                                array(select z from public.einkauf_zutat z where z.artikel_id is not null)) v;

create or replace function public.einkauf_liste(p_saison uuid default null)
returns jsonb
language sql stable
set search_path = public
set statement_timeout = '30s'
set enable_nestloop = off
as $$
  with s as (
    select sa.id, sa.name
    from saison sa
    where sa.id = coalesce(p_saison, saison_aktuell())
  ), pos as materialized (
    select p as z, p.saison_id from einkauf_position p
  ), zut as materialized (
    select z, z.saison_id from einkauf_zutat z where z.artikel_id is not null
  ), p as materialized (
    select pos.z from pos join s on s.id = pos.saison_id
  ), a as materialized (
    select row(v.*)::einkauf_artikel as z
    from einkauf_artikel_von(array(select z from p), array(select zut.z from zut join s on s.id = zut.saison_id)) v
  )
  select jsonb_build_object(
    'summe', (select to_jsonb(x) from (
                select s.id as saison_id, s.name as saison, v.*
                from einkauf_summe_von(array(select z from p), array(select z from a)) v) x),
    'artikel', coalesce((select jsonb_agg(to_jsonb(z) order by (z).sortierung, (z).artikel_id) from a), '[]'::jsonb),
    'positionen', coalesce((select jsonb_agg(to_jsonb(z) order by (z).sortierung, (z).komponente_id, (z).einheit) from p), '[]'::jsonb),
    'zutaten', (select jsonb_build_object('zutaten', e.zutaten, 'verknuepft', e.verknuepft)
                from einkauf_zutaten_stand e where e.saison_id = s.id)
  )
  from s;
$$;

create or replace function public.einkauf_liste_anlass(p_anlass uuid)
returns jsonb
language sql stable
set search_path = public
set statement_timeout = '30s'
set enable_nestloop = off
as $$
  with recursive s as (
    select a.id, a.name
    from anlass a
    where a.id = p_anlass and a.produktion = 'anlass'
  ), pos as materialized (
    select p as z, p.saison_id, p.bezug_id from einkauf_position p
  ), zut as materialized (
    select z, z.saison_id, z.bezug_id from einkauf_zutat z where z.artikel_id is not null
  ), p as materialized (
    select pos.z from pos where pos.saison_id is null and pos.bezug_id = 'kleinanlass:' || p_anlass
  ), a as materialized (
    select row(v.*)::einkauf_artikel as z
    from einkauf_artikel_von(array(select z from p), array(select zut.z from zut where zut.saison_id is null and zut.bezug_id = 'kleinanlass:' || p_anlass)) v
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
