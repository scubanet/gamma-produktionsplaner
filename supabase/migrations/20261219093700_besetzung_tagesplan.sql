-- Besetzung und Tagesplan mit Zuteilung (Vorschlag «Personal für die Produktion planen», Stufen 1 und 4; Ja Dominik 19.12.2026).
--   Stammliste Produktion (mitarbeiter): auch Leute ohne Zugang zum Planer (Freelancer). Übliche Zeit 08:00–18:00 mit
--   15 + 15 + 30 min Pause = 9 h Arbeitszeit (Dominik 19.12.2026).
--   Besetzung pro Tag (besetzung): wer an einem Produktionstag da ist, von–bis, Pause. Eine Zeile = die Person ist da.
--   Zuteilung pro Tag (tageszuteilung): eine Zeile der Liste «Heute» (schluessel) einer Person zuteilen. Gilt für den Tag
--   der Liste (der Freitag enthält das Wochenende). Ersetzt das Feld «zuständig» nicht, überlagert es auf «Heute».
--   Kein pauschaler Abzug für Reinigung oder Packen: Routinen stehen mit ihrer Dauer auf der Liste und lassen sich zuteilen.
--   Zu viel zugeteilt ist nur ein Hinweis (info), nie ein Fehler.

-- 1. Stammliste ----------------------------------------------------------------------------------------------------------
create table public.mitarbeiter (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(btrim(name)) between 1 and 80),
  posten      text not null default 'Küche' check (posten in ('Küche', 'Patisserie')),
  art         text not null default 'fest' check (art in ('fest', 'freelancer')),
  beginn      time not null default '08:00',
  ende        time not null default '18:00',
  pause_min   int not null default 60 check (pause_min between 0 and 240),
  aktiv       boolean not null default true,
  reihenfolge int not null default 0,
  bemerkung   text check (bemerkung is null or length(bemerkung) <= 300),
  check (ende > beginn)
);
comment on table public.mitarbeiter is 'Stammliste Produktion: Personen, die an Produktionstagen eingeteilt werden, mit oder ohne Zugang zum Planer. Übliche Zeit als Vorgabe für die Besetzung.';

-- 2. Besetzung pro Tag ---------------------------------------------------------------------------------------------------
create table public.besetzung (
  tag            date not null,
  mitarbeiter_id uuid not null references public.mitarbeiter(id) on delete cascade,
  beginn         time not null,
  ende           time not null,
  pause_min      int not null check (pause_min between 0 and 240),
  bemerkung      text check (bemerkung is null or length(bemerkung) <= 300),
  erfasst_am     timestamptz not null default now(),
  erfasst_von    uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (tag, mitarbeiter_id),
  check (ende > beginn)
);
comment on table public.besetzung is 'Wer an einem Tag in der Produktion arbeitet. Eine Zeile = die Person ist da; Zeiten aus der Stammliste, pro Tag änderbar.';
create index on public.besetzung (mitarbeiter_id);
create index on public.besetzung (erfasst_von);

-- 3. Zuteilung pro Tag ---------------------------------------------------------------------------------------------------
create table public.tageszuteilung (
  tag            date not null,
  schluessel     text not null check (length(schluessel) between 1 and 300),
  mitarbeiter_id uuid not null references public.mitarbeiter(id) on delete cascade,
  erfasst_am     timestamptz not null default now(),
  erfasst_von    uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (tag, schluessel)
);
comment on table public.tageszuteilung is 'Zeile der Liste «Heute» (tagesliste.schluessel) einer Person zugeteilt, für den Tag der Liste.';
create index on public.tageszuteilung (mitarbeiter_id);
create index on public.tageszuteilung (erfasst_von);

-- Zugriff: alle ausser «Scannen» lesen (auch Küche: jeder sieht seine Liste); einteilen und zuteilen nur Planer.
do $$
declare t text;
begin
  foreach t in array array['mitarbeiter', 'besetzung', 'tageszuteilung'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy lesen on public.%I for select to authenticated using (not (select public.ist_scannen()))', t);
    execute format('create policy anlegen on public.%I for insert to authenticated with check ((select public.ist_planer()))', t);
    execute format('create policy aendern on public.%I for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()))', t);
    execute format('create policy loeschen on public.%I for delete to authenticated using ((select public.ist_planer()))', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end
$$;

-- 4. Arbeitszeit pro Person und Tag, mit Herleitung ----------------------------------------------------------------------
create view public.besetzung_tag with (security_invoker = true) as
select b.tag, b.mitarbeiter_id, m.name, m.posten, m.art, m.reihenfolge, b.beginn, b.ende, b.pause_min, b.bemerkung,
       (extract(epoch from (b.ende - b.beginn)) / 60)::int - b.pause_min as arbeit_min,
       to_char(b.beginn, 'HH24:MI') || '–' || to_char(b.ende, 'HH24:MI') || ' = '
         || trim_scale(round(extract(epoch from (b.ende - b.beginn)) / 3600.0, 2)) || ' h − ' || b.pause_min || ' min Pause = '
         || trim_scale(round(((extract(epoch from (b.ende - b.beginn)) / 60) - b.pause_min) / 60.0, 2)) || ' h' as herleitung
from public.besetzung b
join public.mitarbeiter m on m.id = b.mitarbeiter_id;

-- Summe pro Tag und Posten (Wochenraster).
create view public.besetzung_tag_summe with (security_invoker = true) as
select tag, posten, count(*)::int as personen, sum(arbeit_min)::int as arbeit_min,
       count(*) || ' Personen: ' || string_agg(name || ' ' || trim_scale(round(arbeit_min / 60.0, 2)) || ' h', ' + ' order by reihenfolge, name)
         || ' = ' || trim_scale(round(sum(arbeit_min) / 60.0, 2)) || ' h' as herleitung
from public.besetzung_tag
group by tag, posten;

-- 5. Besetzung einer Woche übernehmen (z. B. «wie letzte Woche») ---------------------------------------------------------
-- Kopiert die 7 Tage ab p_von auf die 7 Tage ab p_nach; nur aktive Personen; bestehende Einträge bleiben unverändert.
create function public.besetzung_kopieren(p_von date, p_nach date)
returns int
language sql
security invoker
set search_path = public
as $$
  with neu as (
    insert into besetzung (tag, mitarbeiter_id, beginn, ende, pause_min, bemerkung)
    select b.tag + (p_nach - p_von), b.mitarbeiter_id, b.beginn, b.ende, b.pause_min, b.bemerkung
    from besetzung b
    join mitarbeiter m on m.id = b.mitarbeiter_id and m.aktiv
    where b.tag between p_von and p_von + 6
    on conflict (tag, mitarbeiter_id) do nothing
    returning 1
  )
  select count(*)::int from neu
$$;
revoke all on function public.besetzung_kopieren(date, date) from public, anon;
grant execute on function public.besetzung_kopieren(date, date) to authenticated;

-- 6. Stunden pro Person an einem Tag: Arbeitszeit laut Besetzung gegen zugeteilte Zeilen der Liste ------------------------
-- p_zeilen = die Zeilen der Tagesliste (jsonb, Felder schluessel und aktiv_min). Zuteilungen auf Zeilen, die nicht (mehr) auf
-- der Liste stehen, zählen nicht. Personen erscheinen, wenn sie eingeteilt sind oder etwas zugeteilt haben.
create function public.tagesplan_personen(p_tag date, p_zeilen jsonb)
returns table (
  mitarbeiter_id uuid, name text, posten text, art text, da boolean, arbeit_min int,
  zugeteilt_min numeric, zeilen int, ohne_zeit int, frei_min numeric, hinweis text, herleitung text
)
language sql
stable
security invoker
set search_path = public
as $$
  with z as (
    select x ->> 'schluessel' as schluessel, nullif(x ->> 'aktiv_min', '')::numeric as aktiv_min
    from jsonb_array_elements(coalesce(p_zeilen, '[]'::jsonb)) x
  ),
  zu as (
    select t.mitarbeiter_id, count(*)::int as n, count(*) filter (where z.aktiv_min is null)::int as ohne,
           coalesce(sum(z.aktiv_min), 0) as minuten
    from tageszuteilung t
    join (select distinct on (schluessel) * from z) z on z.schluessel = t.schluessel
    where t.tag = p_tag
    group by t.mitarbeiter_id
  )
  select m.id, m.name, m.posten, m.art, b.mitarbeiter_id is not null, b.arbeit_min,
         coalesce(zu.minuten, 0), coalesce(zu.n, 0), coalesce(zu.ohne, 0),
         b.arbeit_min - coalesce(zu.minuten, 0),
         case
           when b.mitarbeiter_id is null then 'Nicht in der Besetzung eingetragen'
           when coalesce(zu.minuten, 0) > b.arbeit_min then 'Mehr zugeteilt als Arbeitszeit: verschieben oder Hilfe einplanen'
         end,
         coalesce('Arbeitszeit ' || b.herleitung, 'Nicht in der Besetzung') || '; zugeteilt '
           || coalesce(zu.n, 0) || case when coalesce(zu.n, 0) = 1 then ' Aufgabe' else ' Aufgaben' end
           || ' = ' || trim_scale(round(coalesce(zu.minuten, 0))) || ' min'
           || case when coalesce(zu.ohne, 0) > 0 then ' (' || zu.ohne || ' ohne Zeit, nicht mitgezählt)' else '' end
  from mitarbeiter m
  left join besetzung_tag b on b.mitarbeiter_id = m.id and b.tag = p_tag
  left join zu on zu.mitarbeiter_id = m.id
  where b.mitarbeiter_id is not null or zu.n > 0
  order by m.posten, m.reihenfolge, m.name
$$;
revoke all on function public.tagesplan_personen(date, jsonb) from public, anon;
grant execute on function public.tagesplan_personen(date, jsonb) to authenticated;

-- 7. Tagesplan: Tagesliste mit Summen (ein Aufruf wie bisher) plus Zuteilung und Stunden pro Person --------------------------
create function public.tagesplan(p_tag date default null)
returns jsonb
language sql
stable
security invoker
set search_path = public
set statement_timeout = '30s'
as $$
  with t as (select coalesce(p_tag, (now() at time zone 'Europe/Zurich')::date) as tag),
  l as materialized (select tagesliste_mit_summen(p_tag) as j)
  select l.j || jsonb_build_object(
    'zuteilung', coalesce((
      select jsonb_agg(jsonb_build_object('schluessel', z.schluessel, 'mitarbeiter_id', z.mitarbeiter_id, 'name', m.name) order by z.schluessel)
      from tageszuteilung z join mitarbeiter m on m.id = z.mitarbeiter_id, t
      where z.tag = t.tag), '[]'::jsonb),
    'personen', coalesce((select jsonb_agg(to_jsonb(p)) from t, tagesplan_personen(t.tag, l.j -> 'zeilen') p), '[]'::jsonb))
  from l
$$;
revoke all on function public.tagesplan(date) from public, anon;
grant execute on function public.tagesplan(date) to authenticated;
