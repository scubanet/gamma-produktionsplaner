-- Mep-Liste Patisserie: Stückgewicht und Total pro Komponente (Dominik 16.12.2026).
--
-- 1. komponente.stueck_g: Gewicht eines Stücks in Gramm (Brownie, Stück Apfelkuchen). Eigenes Feld, nicht die Menge pro Gast
--    («Nein, eigenes Stückgewicht»). Gilt für alle Komponenten desselben Produkts (Trigger wie beim Posten).
-- 2. mep_liste bekommt stueck_g und stueck = Gäste × Anteil × Menge pro Gast ÷ Stückgewicht, aufgerundet
--    (bei ml gilt 1 ml = 1 g, Annahme wie in Planung und Einkauf; bei Stk ist die Stückzahl die Menge selbst).
-- 3. View mep_patisserie_summe (unten).

alter table public.komponente
  add column stueck_g numeric constraint komponente_stueck_g_check check (stueck_g is null or stueck_g > 0);
comment on column public.komponente.stueck_g is
  'Gewicht eines Stücks in g (z. B. Brownie 40 g), für die Stückzahl auf der Mep-Liste. Leer = unbekannt. Gilt für alle Komponenten desselben Produkts.';

create or replace function public.komponente_stueck_g_nach()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.produkt_id is not null and new.stueck_g is distinct from old.stueck_g then
    update komponente set stueck_g = new.stueck_g
     where produkt_id = new.produkt_id and id <> new.id and stueck_g is distinct from new.stueck_g;
  end if;
  return null;
end;
$$;
comment on function public.komponente_stueck_g_nach() is 'Stückgewicht auf alle Komponenten desselben Produkts übertragen.';

create trigger komponente_stueck_g_nach
  after update of stueck_g on public.komponente
  for each row execute function public.komponente_stueck_g_nach();

-- Views: Spalte hinten anhängen (abhängige Views bleiben unverändert), wie in Migration 20261215080000.
do $$
declare
  d text;
  n text;
begin
  d := pg_get_viewdef('public.komponente_zuteilung'::regclass);
  n := replace(d, E'    sauce_etikett\n   FROM komponente k;', E'    sauce_etikett,\n    stueck_g\n   FROM komponente k;');
  if n = d then raise exception 'komponente_zuteilung: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.komponente_zuteilung with (security_invoker = true) as ' || n;

  d := pg_get_viewdef('public.mep_liste'::regclass);
  n := replace(d, E'    h.kuerzel AS mep_kuerzel\n   FROM',
    E'    h.kuerzel AS mep_kuerzel,\n    k.stueck_g,\n'
    || E'    CASE WHEN mk.menge_pro_gast IS NULL OR k.stueck_g IS NULL THEN NULL::numeric\n'
    || E'         WHEN mk.einheit = ''Stk''::text THEN ceil(s.gaeste::numeric * mg.anteil * mk.menge_pro_gast)\n'
    || E'         ELSE ceil(s.gaeste::numeric * mg.anteil * mk.menge_pro_gast / k.stueck_g) END AS stueck\n   FROM');
  if n = d then raise exception 'mep_liste: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.mep_liste with (security_invoker = true) as ' || n;
end $$;

-- 4. Total pro Komponente
-- Summe pro Komponente über den ganzen Anlass (Dominik 16.12.2026:
-- «nicht die Mengen der Zutaten, sondern die Mengen der Komponenten»).
-- Zählt die Mengen aus mep_liste (Menge pro Gast × Gäste × Anteil) über alle Services und Gerichte des Anlasses zusammen.
-- Dazu Stückgewicht und Stück total (Summe der aufgerundeten Stückzahl pro Service), Menge pro Gast (kleinste/grösste)
-- und Portionen total = Gäste × Anteil des Gerichts.
-- Fehlt bei einer Zeile die Menge, bleibt die Summe leer (Platzhalter in der App) und fehlend zählt die Zeilen ohne Menge.
-- Nur lesen: View mit security_invoker, Rechte wie mep_liste.

create view public.mep_patisserie_summe with (security_invoker = true) as
with z as (
  select m.anlass_id, m.komponente_id, m.komponente, m.einheit_total, m.service_id, m.service, m.service_datum,
         m.service_reihenfolge, m.menge, m.menge_pro_gast, m.einheit, m.gaeste * coalesce(m.anteil, 1) as portionen, m.stueck_g, m.stueck
  from mep_liste m
  where m.posten = 'Patisserie' and m.linie_komponente_id is not null
), s as (
  -- pro Service zuerst zusammenzählen (dieselbe Komponente in mehreren Gerichten eines Services)
  select anlass_id, komponente_id, komponente, einheit_total, service_id, service, service_datum, service_reihenfolge,
         sum(menge) as menge, count(*) filter (where menge is null) as fehlend,
         min(menge_pro_gast) as portion_min, max(menge_pro_gast) as portion_max, min(einheit) as portion_einheit,
         sum(portionen) as portionen, min(stueck_g) as stueck_g,
         case when count(*) filter (where stueck is null) = 0 then sum(stueck) end as stueck
  from z
  group by anlass_id, komponente_id, komponente, einheit_total, service_id, service, service_datum, service_reihenfolge
)
select anlass_id, komponente_id, komponente, einheit_total,
       case when sum(fehlend) = 0 then sum(menge) end as menge,
       sum(fehlend)::int as fehlend,
       count(*)::int as services,
       min(service_datum) as erstes_datum,
       min(portion_min) as portion_min, max(portion_max) as portion_max, min(portion_einheit) as portion_einheit,
       sum(portionen) as portionen,
       min(stueck_g) as stueck_g,
       case when count(*) filter (where stueck is null) = 0 then sum(stueck) end as stueck,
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
