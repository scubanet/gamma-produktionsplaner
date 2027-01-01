-- Gleiche Gerichte über alle Menülinien eines Anlasses nur einmal erfassen (Auftrag Dominik 01.01.2027: «WEF genau so gut
-- abliefern wie den Spengler Cup»). Am WEF haben 779 von 1224 Gerichten keine Komponenten und fehlen darum in Produktion,
-- Einkauf und Packliste; es sind aber nur rund 150 verschiedene («07:30 Brioche nature – 45 Stk», «Morgen Brioche nature – 6 Stk»).
-- Der Name wird zerlegt: Uhrzeit oder Tageszeit vorne weg, Anzahl oder Gewicht hinten weg, der Rest ist der Kern.
-- Menge: bei Stück pro Stück, bei kg pro kg, sonst pro Gast. Umgerechnet wird hier, damit die Zahl in der Datenbank nachvollziehbar ist.

alter table public.menuelinie_gericht add column if not exists ohne_kueche boolean not null default false;
comment on column public.menuelinie_gericht.ohne_kueche is 'Für die Küche nichts zu planen (z. B. kommt vom Kongresszentrum): kein Prüfhinweis «Gericht ohne Komponenten».';

create or replace function public.gericht_kern(p_name text)
returns text language sql immutable
set search_path = public
as $$
  select btrim(regexp_replace(regexp_replace(btrim(p_name),
    '^(\d{1,2}[:.]\d{2}|Morgen|Vormittag|Mittag|Nachmittag|Abend|Apéro:)\s+', ''),
    '\s+[–-]\s+\d+([.,]\d+)?\s*(Stk|kg)\M.*$', ''))
$$;
comment on function public.gericht_kern(text) is 'Name eines Gerichts ohne Uhrzeit oder Tageszeit vorne und ohne Anzahl oder Gewicht hinten: «07:30 Brioche nature – 45 Stk» → «Brioche nature».';

create or replace function public.gericht_kern_menge(p_name text)
returns numeric language sql immutable
set search_path = public
as $$
  select replace((regexp_match(p_name, '\s[–-]\s+(\d+(?:[.,]\d+)?)\s*(?:Stk|kg)\M'))[1], ',', '.')::numeric
$$;
comment on function public.gericht_kern_menge(text) is 'Anzahl oder Gewicht aus dem Namen des Gerichts («– 45 Stk» → 45, «– 10 kg» → 10), sonst leer.';

create or replace function public.gericht_kern_art(p_name text)
returns text language sql immutable
set search_path = public
as $$
  select coalesce((regexp_match(p_name, '\s[–-]\s+\d+(?:[.,]\d+)?\s*(Stk|kg)\M'))[1], 'Gast')
$$;
comment on function public.gericht_kern_art(text) is 'Worauf sich die Menge bezieht: Stk (pro Stück), kg (pro Kilogramm) oder Gast (pro Gast).';

create or replace view public.gericht_sammelliste with (security_invoker = true) as
with linie as (
  select l.id, l.anlass_id, l.name, coalesce(sum(s.gaeste), 0) as gaeste, min(s.datum) as von, max(s.datum) as bis, count(s.id) as services
  from menuelinie l left join service s on s.menuelinie_id = l.id
  group by l.id, l.anlass_id, l.name
), leer as (
  select li.anlass_id, li.name as linie, li.gaeste, li.von, li.bis, li.services, mg.id, mg.gang, mg.anteil, mg.ohne_kueche,
         gericht_kern(mg.bezeichnung) as kern, gericht_kern_art(mg.bezeichnung) as art, gericht_kern_menge(mg.bezeichnung) as im_namen
  from linie li join menuelinie_gericht mg on mg.menuelinie_id = li.id
  where not exists (select 1 from menuelinie_komponente mk where mk.linie_gericht_id = mg.id)
)
select anlass_id, lower(kern) as schluessel, min(kern) as gericht, art, ohne_kueche,
       mode() within group (order by gang) as gang,
       count(*)::integer as anzahl, count(distinct linie)::integer as linien,
       min(von) as von, max(bis) as bis,
       round(sum(case when art = 'kg' then im_namen * services else gaeste * anteil end), 1) as menge_total,
       (count(*) filter (where gaeste = 0))::integer as ohne_gaeste,
       array_agg(id order by von, linie, id) as gericht_ids,
       array_agg(distinct linie order by linie) as linien_namen
from leer
group by anlass_id, lower(kern), art, ohne_kueche;
comment on view public.gericht_sammelliste is 'Gerichte ohne Komponenten pro Anlass, gleiche zusammengefasst (Kern des Namens und Bezug der Menge). menge_total: Stück, kg oder Portionen über alle Services.';

create or replace function public.gericht_vorlage(p_anlass uuid, p_gericht text)
returns table(komponente_id uuid, komponente text, menge numeric, einheit text, vorlage text)
language sql stable
set search_path = public
as $$
  with ziel as (
    select lower(regexp_replace(gericht_kern(p_gericht), '^[^:]{3,20}:\s+', '')) as kern
  ), quelle as (
    -- Bestes Vorbild: gleicher Anlass zuerst, dann mit Mengen, dann der jüngste Termin
    select mg.id, mg.bezeichnung, a.name as anlass
    from menuelinie_gericht mg
    join menuelinie l on l.id = mg.menuelinie_id
    join anlass a on a.id = l.anlass_id
    cross join ziel z
    where lower(regexp_replace(gericht_kern(mg.bezeichnung), '^[^:]{3,20}:\s+', '')) = z.kern
      and gericht_kern_art(mg.bezeichnung) <> 'kg'
      and exists (select 1 from menuelinie_komponente mk where mk.linie_gericht_id = mg.id and mk.komponente_id is not null)
    order by (a.id = p_anlass) desc,
             exists (select 1 from menuelinie_komponente mk where mk.linie_gericht_id = mg.id and mk.menge_pro_gast is null),
             a.datum desc nulls last, mg.id
    limit 1
  )
  select mk.komponente_id, coalesce(mk.bezeichnung, k.name), mk.menge_pro_gast, mk.einheit, q.bezeichnung || ' (' || q.anlass || ')'
  from quelle q join menuelinie_komponente mk on mk.linie_gericht_id = q.id join komponente k on k.id = mk.komponente_id
  order by mk.reihenfolge
$$;
comment on function public.gericht_vorlage(uuid, text) is 'Komponenten eines schon erfassten Gerichts mit gleichem Namen, als Vorschlag für gericht_sammelliste.';

create or replace function public.gerichte_fuellen(p_gerichte uuid[], p_komponenten jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_ziele uuid[];
  v_komp uuid;
  v_erste uuid;
  v_n integer := 0;
  e record;
begin
  if not ist_planer() then
    raise exception 'Komponenten erfassen dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  if jsonb_typeof(p_komponenten) is distinct from 'array' or jsonb_array_length(p_komponenten) = 0 then
    raise exception 'Mindestens eine Komponente wählen' using errcode = '23514';
  end if;
  -- Sperren, dann nur noch leere Gerichte: was inzwischen jemand erfasst hat, bleibt unberührt.
  perform 1 from menuelinie_gericht mg where mg.id = any (p_gerichte) order by mg.id for update;
  select array_agg(mg.id order by mg.id) into v_ziele
  from menuelinie_gericht mg
  where mg.id = any (p_gerichte) and not exists (select 1 from menuelinie_komponente mk where mk.linie_gericht_id = mg.id);
  if v_ziele is null then return 0; end if;

  for e in
    select (x.w ->> 'komponente_id')::uuid as komponente_id, x.w ->> 'name' as name, x.w ->> 'kategorie' as kategorie,
           (x.w ->> 'menge')::numeric as menge, coalesce(x.w ->> 'einheit', 'g') as einheit, x.nr
    from jsonb_array_elements(p_komponenten) with ordinality x(w, nr) order by x.nr
  loop
    -- Das erste Gericht über die bestehende Funktion: prüft Einheit und Menge, findet gleichnamige, legt sonst neu an.
    v_erste := menuelinie_komponente_hinzufuegen(v_ziele[1], e.komponente_id, e.name, e.kategorie, e.menge, e.einheit);
    select mk.komponente_id into v_komp from menuelinie_komponente mk where mk.id = v_erste;
    insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, einheit, reihenfolge, menge_pro_gast)
    select z.id, v_komp, mk.bezeichnung, mk.einheit, mk.reihenfolge, null
    from unnest(v_ziele[2:]) z(id) cross join menuelinie_komponente mk where mk.id = v_erste;
    -- Menge pro Gast: bei Stück und Gast direkt (der Anteil kennt die Anzahl), bei kg über Gewicht und Gäste.
    update menuelinie_komponente mk
    set menge_pro_gast = case when g.art = 'kg' then round(e.menge * g.im_namen / nullif(g.gaeste * g.anteil, 0), 3) else e.menge end
    from (select mg.id, mg.anteil, gericht_kern_art(mg.bezeichnung) as art, gericht_kern_menge(mg.bezeichnung) as im_namen,
                 (select avg(s.gaeste) from service s where s.menuelinie_id = mg.menuelinie_id) as gaeste
          from menuelinie_gericht mg where mg.id = any (v_ziele)) g
    where mk.linie_gericht_id = g.id and mk.komponente_id = v_komp and mk.reihenfolge = (select m.reihenfolge from menuelinie_komponente m where m.id = v_erste);
  end loop;
  update menuelinie_gericht set ohne_kueche = false where id = any (v_ziele) and ohne_kueche;
  return cardinality(v_ziele);
end
$$;
comment on function public.gerichte_fuellen(uuid[], jsonb) is 'Schreibt dieselben Komponenten in mehrere noch leere Gerichte. Menge pro Stück, pro kg oder pro Gast (gericht_kern_art); bei kg wird auf die Gäste des Services umgerechnet, ohne Gäste bleibt [Menge]. Gibt die Zahl der gefüllten Gerichte zurück.';

-- Ersetzt eine Stelle im Live-Text und bricht ab, wenn sie nicht genau einmal vorkommt.
create or replace function pg_temp.ersetze(d text, alt text, neu text) returns text language plpgsql as $$
begin
  if (length(d) - length(replace(d, alt, ''))) / length(alt) <> 1 then
    raise exception 'Stelle nicht genau einmal gefunden: %', left(alt, 80);
  end if;
  return replace(d, alt, neu);
end $$;
-- pg_get_viewdef lässt das Schema nur weg, wenn public im Suchpfad liegt.
set search_path = public, extensions;
do $do$
declare d text := pg_get_viewdef('public.anlass_pruefhinweis'::regclass, true);
begin
  d := pg_temp.ersetze(d, E'mg.bezeichnung\n           FROM menuelinie l', E'mg.bezeichnung,\n            mg.ohne_kueche\n           FROM menuelinie l');
  d := pg_temp.ersetze(d, E'FROM gerichte g\n          WHERE NOT (EXISTS', E'FROM gerichte g\n          WHERE NOT g.ohne_kueche AND NOT (EXISTS');
  execute 'create or replace view public.anlass_pruefhinweis with (security_invoker = true) as ' || d;
end $do$;
reset search_path;

revoke all on public.gericht_sammelliste from anon;
grant select on public.gericht_sammelliste to authenticated;
revoke execute on function public.gericht_vorlage(uuid, text), public.gerichte_fuellen(uuid[], jsonb) from public, anon;
grant execute on function public.gericht_vorlage(uuid, text), public.gerichte_fuellen(uuid[], jsonb) to authenticated;
