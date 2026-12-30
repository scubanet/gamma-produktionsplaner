-- Tempo: die langsamsten Seiten (Heute, Küchenpass, Kontrolle, Einkauf) schneller rechnen.
-- Es ändert sich keine Zahl, nur der Rechenweg:
--  1. wellen_vorschlag und bedarf_service_welle rechnen den Bedarf der Services einmal statt mehrmals.
--  2. vorausplanung summiert das Lager einmal pro Produkt und Tag statt viermal pro Zeile.
--  3. packliste_fortschritt zählt direkt, ohne die Texte und Lagerstände der Packliste zu bauen.
--  4. einkauf_position rechnet die Zutaten einmal statt einmal pro Komponente.
--  5. Vier Funktionen ohne «Nested Loop»: der Planer schätzt dort viel zu wenige Zeilen und rechnet sonst im Kreis.
--     Achtung: «create or replace function» ohne diese Einstellung nimmt sie wieder weg (pg_get_functiondef enthält sie).
--  6. produktionsliste_anlass rechnet nicht mehr die Produktionsliste der ganzen Saison mit.
--  7. Artikel-Vorschläge vergleichen nur Namen mit genug gemeinsamen Dreiergruppen (artikel_aehnlich).
--  8. analyze: für viele kleine Tabellen gab es noch nie eine Statistik.

set search_path = public, extensions;

create or replace view public.wellen_vorschlag with (security_invoker = true) as
with basis as materialized (
  select b.saison_id, b.komponente_id, b.einheit_total, b.service, b.reihenfolge, b.datum, b.anlieferung, b.menge, b.zeilen_ohne_menge,
         z.haltbarkeit_tage, z.name, z.kategorie, z.status
  from public.service_komponente_bedarf b
  join public.komponente_zuteilung z on z.id = b.komponente_id
  where b.saison_id is not null and z.haltbarkeit_tage is not null
), hb as (
  select distinct saison_id, haltbarkeit_tage from basis
), termine as materialized (
  -- Produktionstage pro Saison und Haltbarkeit als aufsteigende Liste; die Stelle in der Liste ist die Nummer der Welle
  select hb.saison_id, hb.haltbarkeit_tage, w.tage
  from hb
  cross join lateral (select array_agg(distinct x.produktion_am order by x.produktion_am) as tage
                      from public.wellen_termine(hb.saison_id, hb.haltbarkeit_tage) x) w
), zu as materialized (
  -- Welle eines Services = letzter Produktionstag vor dem Service (Anzahl Produktionstage bis zum Vortag; 0 = keine)
  select b.*, t.tage, nullif(width_bucket(b.datum - 1, t.tage), 0) as nr
  from basis b
  join termine t on t.saison_id = b.saison_id and t.haltbarkeit_tage = b.haltbarkeit_tage
), k as materialized (
  select saison_id, komponente_id, einheit_total, min(haltbarkeit_tage) as haltbarkeit_tage, min(name) as komponente,
         min(kategorie) as kategorie, min(status) as status, min(tage) as tage,
         count(*) filter (where datum is null) as services_ohne_datum,
         count(*) filter (where datum is not null and nr is null) as services_ohne_welle
  from zu
  group by saison_id, komponente_id, einheit_total
), n as (
  select saison_id, komponente_id, einheit_total, nr, sum(menge) as menge, sum(zeilen_ohne_menge) as zeilen_ohne_menge,
         min(anlieferung) as erste_anlieferung, max(datum) as letzter_service,
         string_agg(service || ' ' || coalesce(trim_scale(round(menge, 3))::text, '[Menge]') || ' ' || einheit_total, ' + ' order by datum, reihenfolge) as services
  from zu
  where nr is not null
  group by saison_id, komponente_id, einheit_total, nr
), v as (
  select k.saison_id, k.komponente_id, k.komponente, k.kategorie, k.status, k.einheit_total, k.haltbarkeit_tage,
         t.nr::integer as nr, t.produktion_am, t.produktion_am + k.haltbarkeit_tage as haltbar_bis,
         k.services_ohne_datum, k.services_ohne_welle,
         case when k.services_ohne_datum = 0 and k.services_ohne_welle = 0 and coalesce(n.zeilen_ohne_menge, 0) = 0
              then round(coalesce(n.menge, 0), 3) end as menge,
         n.erste_anlieferung, n.letzter_service, n.services,
         case when k.services_ohne_datum = 0 and k.services_ohne_welle = 0 then round(n.menge, 3) end as menge_bekannt
  from k
  cross join lateral unnest(k.tage) with ordinality t(produktion_am, nr)
  left join n on n.saison_id = k.saison_id and n.komponente_id = k.komponente_id and n.einheit_total = k.einheit_total and n.nr = t.nr
)
select saison_id, komponente_id, komponente, kategorie, status, einheit_total, haltbarkeit_tage, nr, produktion_am, haltbar_bis,
       menge, erste_anlieferung, letzter_service, services_ohne_datum, services_ohne_welle,
       greatest(letzter_service - haltbar_bis, 0) as tage_ueber_haltbarkeit,
       coalesce(produktion_am >= erste_anlieferung, false) as anlieferung_knapp,
       case when services_ohne_datum > 0 then 'Service-Datum fehlt bei ' || services_ohne_datum || ' Service(s): Verteilung auf die Wellen unbekannt'
            when services_ohne_welle > 0 then services_ohne_welle || ' Service(s) liegen vor der ersten Welle: Datum von Service und Anlass prüfen'
            else coalesce(services, 'kein Service in diesem Fenster') end as herleitung,
       menge_bekannt
from v
where menge is distinct from 0;

-- wellen und start_ab hängen nur an Saison und Haltbarkeit: direkt rechnen statt die ganze Produktionsliste der Saison dazuzurechnen
create or replace view public.produktionsliste_anlass with (security_invoker = true) as
with bedarf as (
  select b.anlass_id, a.saison_id, b.komponente_id, b.einheit_total,
         case when count(*) filter (where b.menge_total is null) = 0 then sum(b.menge_total) end as menge_total,
         count(*) filter (where b.menge_total is null) as zeilen_ohne_menge
  from public.anlass_komponente_bedarf b
  join public.anlass a on a.id = b.anlass_id
  where b.komponente_id is not null
  group by b.anlass_id, a.saison_id, b.komponente_id, b.einheit_total
)
select b.anlass_id, b.saison_id, k.kategorie, k.name as komponente, k.status, b.menge_total, b.einheit_total, k.haltbarkeit_tage,
       case when s.id is not null then public.wellen_anzahl(b.saison_id, k.haltbarkeit_tage) end as wellen,
       case when s.id is not null and k.haltbarkeit_tage is not null
            then greatest(s.produktion_ab, (select min(x.datum - x.vorlauf_tage) from public.anlass x where x.saison_id = b.saison_id) - k.haltbarkeit_tage) end as start_ab,
       k.id as komponente_id, b.zeilen_ohne_menge
from bedarf b
join public.komponente_zuteilung k on k.id = b.komponente_id
left join public.saison s on s.id = b.saison_id;

create or replace view public.bedarf_service_welle with (security_invoker = true) as
with basis as materialized (
  select b.saison_id, b.komponente_id, b.einheit_total, b.service_id, b.service, b.reihenfolge, b.datum, b.menge, b.zeilen_ohne_menge, z.haltbarkeit_tage
  from public.service_komponente_bedarf b
  join public.komponente_zuteilung z on z.id = b.komponente_id
  where b.saison_id is not null and z.haltbarkeit_tage is not null and not z.ab_lager
), termine as materialized (
  select hb.saison_id, hb.haltbarkeit_tage, w.tage
  from (select distinct saison_id, haltbarkeit_tage from basis) hb
  cross join lateral (select array_agg(distinct x.produktion_am order by x.produktion_am) as tage
                      from public.wellen_termine(hb.saison_id, hb.haltbarkeit_tage) x) w
)
select b.saison_id, b.komponente_id, b.einheit_total,
       -- letzter Produktionstag vor dem Service, als Nummer in der Liste der Produktionstage
       nullif(width_bucket(b.datum - 1, t.tage), 0) as welle_nr,
       b.service_id, b.service, b.reihenfolge, b.datum, b.menge, b.zeilen_ohne_menge
from basis b
join termine t on t.saison_id = b.saison_id and t.haltbarkeit_tage = b.haltbarkeit_tage;

create or replace view public.packliste_fortschritt with (security_invoker = true) as
with z as (
  select p.service_id, true as mit_etikett, p.status = 'erreicht' as erledigt
  from public.packliste p
  where p.status <> 'zusaetzlich' and p.einheit is not null
  union all
  select o.service_id, false, a.service_id is not null
  from public.packliste_ohne_etikett o
  left join public.packliste_abgehakt a on a.service_id = o.service_id and a.komponente_id = o.komponente_id and a.einheit = o.einheit
), n as (
  select z.service_id,
         count(*)::integer as positionen,
         (count(*) filter (where z.erledigt))::integer as erledigt,
         (count(*) filter (where z.mit_etikett))::integer as beutel_positionen,
         (count(*) filter (where z.mit_etikett and z.erledigt))::integer as beutel_erledigt,
         (count(*) filter (where not z.mit_etikett))::integer as abhaken_positionen,
         (count(*) filter (where not z.mit_etikett and z.erledigt))::integer as abhaken_erledigt
  from z
  group by z.service_id
)
select sv.id as service_id, sv.anlass_id, a.name as anlass, a.produktion, sv.name as service, sv.datum, sv.reihenfolge,
       coalesce(n.positionen, 0) as positionen, coalesce(n.erledigt, 0) as erledigt,
       coalesce(n.beutel_positionen, 0) as beutel_positionen, coalesce(n.beutel_erledigt, 0) as beutel_erledigt,
       coalesce(n.abhaken_positionen, 0) as abhaken_positionen, coalesce(n.abhaken_erledigt, 0) as abhaken_erledigt,
       case when n.positionen > 0 then round(100.0 * n.erledigt / n.positionen)::integer end as prozent,
       coalesce(n.erledigt, 0) || ' von ' || coalesce(n.positionen, 0) || ' Positionen erledigt: '
         || coalesce(n.beutel_erledigt, 0) || ' von ' || coalesce(n.beutel_positionen, 0) || ' mit Etikett (Soll erreicht), '
         || coalesce(n.abhaken_erledigt, 0) || ' von ' || coalesce(n.abhaken_positionen, 0) || ' ohne Etikett (abgehakt)' as herleitung
from public.service sv
join public.anlass a on a.id = sv.anlass_id
left join n on n.service_id = sv.id
where a.status <> 'offerte';

create function pg_temp.ersetze(p_text text, p_alt text, p_neu text) returns text
language plpgsql as $f$
begin
  if (length(p_text) - length(replace(p_text, p_alt, ''))) / length(p_alt) <> 1 then
    raise exception 'Stelle nicht genau einmal gefunden: %', left(p_alt, 80);
  end if;
  return replace(p_text, p_alt, p_neu);
end
$f$;

do $do$
declare d text;
begin
  d := pg_get_functiondef('public.vorausplanung(date)'::regprocedure);
  d := pg_temp.ersetze(d, $t$), reihenfolge as materialized ($t$, $t$), lager_tag as materialized (
  -- Bestand pro Produkt, der an einem Bedarfstag noch haltbar ist: einmal pro Tag statt pro Zeile
  select b.produkt_id, b.gruppe, b.datum, sum(l.menge) as menge, bool_or(l.ohne_etikett) as ohne_etikett, max(l.stueck_g) as stueck_g
  from (select distinct n.produkt_id, n.gruppe, n.datum from netto n) b
  join lager l on l.produkt_id = b.produkt_id and l.gruppe = b.gruppe and l.verbrauchen_bis >= b.datum
  group by b.produkt_id, b.gruppe, b.datum
), reihenfolge as materialized ($t$);
  d := pg_temp.ersetze(d, $t$         (select coalesce(sum(l.menge), 0) from lager l
          where l.produkt_id = n.produkt_id and l.gruppe = n.gruppe and l.verbrauchen_bis >= n.datum) as im_lager_haltbar,
         (select coalesce(bool_or(l.gruppe = 'kg|l'), false) from lager l
          where l.produkt_id = n.produkt_id and l.gruppe = n.gruppe and n.gruppe = 'kg|l') as kg_l,
         exists (select 1 from lager l where l.ohne_etikett and l.produkt_id = n.produkt_id and l.gruppe = n.gruppe
                   and l.verbrauchen_bis >= n.datum) as mit_ohne_etikett,
         (select max(l.stueck_g) from lager l where l.produkt_id = n.produkt_id and l.gruppe = n.gruppe and l.verbrauchen_bis >= n.datum) as umgerechnet_g
  from netto n
$t$, $t$         coalesce(lt.menge, 0) as im_lager_haltbar,
         lk.produkt_id is not null as kg_l,
         coalesce(lt.ohne_etikett, false) as mit_ohne_etikett,
         lt.stueck_g as umgerechnet_g
  from netto n
  left join lager_tag lt on lt.produkt_id = n.produkt_id and lt.gruppe = n.gruppe and lt.datum = n.datum
  left join (select distinct l.produkt_id, l.gruppe from lager l where l.gruppe = 'kg|l') lk on lk.produkt_id = n.produkt_id and lk.gruppe = n.gruppe
$t$);
  execute d;

  d := pg_get_viewdef('public.einkauf_position'::regclass);
  d := pg_temp.ersetze(d, 'WITH za AS (', 'WITH za AS MATERIALIZED (');
  execute 'create or replace view public.einkauf_position with (security_invoker = true) as ' || d;
end
$do$;

alter function public.wellen_termine(uuid, integer) rows 10;
alter function public.vorausplanung(date) set enable_nestloop = off;
alter function public.lager_deckung(date) set enable_nestloop = off;
alter function public.bedarf_zeilen(date, boolean) set enable_nestloop = off;
alter function public.wellen_faellig(date) set enable_nestloop = off;

-- Vorschläge für Artikel: Ähnlichkeit nur für Paare rechnen, die genug gemeinsame Dreiergruppen haben. similarity und
-- word_similarity sind nie grösser als gemeinsame Dreiergruppen geteilt durch die des Suchnamens, darum geht kein Treffer verloren.
create or replace function public.artikel_aehnlich(p_namen text[], p_anzahl integer, p_schwelle numeric)
returns table(suchname text, rang integer, artikel_id uuid, artikel text, artikelnummer text, artikel_einheit text, preis_pro_einheit numeric, aehnlichkeit numeric)
language sql stable
set search_path = public, extensions
as $$
  with q as materialized (
    select n.name, show_trgm(n.name) as tri from (select distinct unnest(p_namen) as name) n
  ), a as materialized (
    select m.id, m.name, m.artikelnummer, m.einheit, m.preis_pro_einheit, show_trgm(m.name) as tri from artikel_mit_preis m where m.aktiv
  ), qt as materialized (
    select q.name, cardinality(q.tri) as n, t.tri from q cross join lateral unnest(q.tri) t(tri)
  ), at as materialized (
    select a.id, t.tri from a cross join lateral unnest(a.tri) t(tri)
  ), paar as materialized (
    select qt.name, at.id from qt join at on at.tri = qt.tri
    group by qt.name, qt.n, at.id
    having count(*) >= (p_schwelle - 0.01) * qt.n
  ), s as (
    select p.name as suchname, a.id, a.name, a.artikelnummer, a.einheit, a.preis_pro_einheit,
           round(greatest(similarity(p.name, a.name), word_similarity(p.name, a.name))::numeric, 2) as s
    from paar p join a on a.id = p.id
  ), r as (
    select s.*, (row_number() over (partition by s.suchname order by s.s desc, s.name))::int as rang from s where s.s >= p_schwelle
  )
  select r.suchname, r.rang, r.id, r.name, r.artikelnummer, r.einheit, r.preis_pro_einheit, r.s
  from r where r.rang <= greatest(p_anzahl, 1)
$$;
comment on function public.artikel_aehnlich(text[], integer, numeric) is
  'Ähnlichste aktive Artikel je Name (pg_trgm), Grundlage der Artikel-Vorschläge für Komponenten und Zutaten. Schwelle grösser als 0.01.';
revoke execute on function public.artikel_aehnlich(text[], integer, numeric) from public, anon;
grant execute on function public.artikel_aehnlich(text[], integer, numeric) to authenticated;

create or replace function public.komponente_artikel_vorschlag(p_saison uuid, p_anzahl integer default 3, p_schwelle numeric default 0.5)
returns table(komponente_id uuid, komponente text, kategorie text, status text, rang integer, artikel_id uuid, artikel text, artikelnummer text, artikel_einheit text, preis_pro_einheit numeric, aehnlichkeit numeric)
language sql stable
set search_path = public, extensions
as $$
  with k as materialized (
    select distinct p.komponente_id, p.komponente, p.kategorie, p.status
    from produktionsliste p
    join komponente c on c.id = p.komponente_id
    where p.saison_id = p_saison and c.hauptartikel_id is null
  )
  select k.komponente_id, k.komponente, k.kategorie, k.status,
         t.rang, t.artikel_id, t.artikel, t.artikelnummer, t.artikel_einheit, t.preis_pro_einheit, t.aehnlichkeit
  from k
  left join artikel_aehnlich(array(select x.komponente from k x), p_anzahl, p_schwelle) t on t.suchname = k.komponente
$$;

create or replace function public.zutat_artikel_vorschlag(p_saison uuid, p_anzahl integer default 3, p_schwelle numeric default 0.5)
returns table(schluessel text, bezeichnung text, anzahl integer, rezepte_anzahl integer, rezepte text[], weitere integer, rang integer, artikel_id uuid, artikel text, artikelnummer text, artikel_einheit text, preis_pro_einheit numeric, aehnlichkeit numeric)
language sql stable
set search_path = public, extensions
as $$
  with alle as materialized (
    select z.id, z.gruppe_id, lower(btrim(z.bezeichnung)) as schluessel, z.bezeichnung
    from zutat z
    where z.artikel_id is null and z.komponente_id is null and btrim(z.bezeichnung) <> ''
  ), gesamt as (
    select a.schluessel, count(*) as n from alle a group by a.schluessel
  ), offen as materialized (
    select a.schluessel, min(a.bezeichnung) as bezeichnung, count(*)::int as anzahl,
           count(distinct r.name)::int as rezepte_anzahl,
           (array_agg(distinct r.name order by r.name))[1:5] as rezepte
    from saison_rezepte(p_saison) s(rezept_id)
    join rezept r on r.id = s.rezept_id
    join zutatengruppe g on g.rezept_id = r.id
    join alle a on a.gruppe_id = g.id
    group by a.schluessel
  )
  select o.schluessel, o.bezeichnung, o.anzahl, o.rezepte_anzahl, o.rezepte, (n.n - o.anzahl)::int as weitere,
         t.rang, t.artikel_id, t.artikel, t.artikelnummer, t.artikel_einheit, t.preis_pro_einheit, t.aehnlichkeit
  from offen o
  join gesamt n on n.schluessel = o.schluessel
  left join artikel_aehnlich(array(select x.bezeichnung from offen x), p_anzahl, p_schwelle) t on t.suchname = o.bezeichnung
$$;

reset search_path;

analyze;
