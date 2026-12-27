-- Produkt auf «Heute» als dringend markieren (Dominik, 27.12.2026).
--
-- tagesliste_dringend: eine Zeile = die Produktion mit diesem Schlüssel (tagesliste.schluessel) ist dringend. Ohne Tag,
-- damit die Markierung bleibt, bis die Produktion erledigt ist: der Schlüssel ist jeden Tag derselbe, auch wenn sie
-- überfällig wird. Er gehört zu einer Welle, einem Anlass, einem Termin oder einer Lagerproduktion; die nächste
-- Produktion desselben Produkts hat einen neuen Schlüssel und beginnt ohne Markierung.
-- tagesplan() liefert die Schlüssel als Feld «dringend» mit; Zeilen, Summen und Zuteilung bleiben gleich.

create table public.tagesliste_dringend (
  schluessel  text primary key check (length(schluessel) between 1 and 300),
  erfasst_am  timestamptz not null default now(),
  erfasst_von uuid default auth.uid() references auth.users(id) on delete set null
);
comment on table public.tagesliste_dringend is
  'Als dringend markierte Produktion auf «Heute» (tagesliste.schluessel). Gilt, bis die Produktion erledigt oder die Markierung entfernt ist.';
create index on public.tagesliste_dringend (erfasst_von);

-- Zugriff wie bei der Zuteilung: alle ausser «Scannen» lesen, markieren nur Planer.
alter table public.tagesliste_dringend enable row level security;
create policy lesen on public.tagesliste_dringend for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.tagesliste_dringend for insert to authenticated with check ((select public.ist_planer()));
create policy loeschen on public.tagesliste_dringend for delete to authenticated using ((select public.ist_planer()));
revoke all on public.tagesliste_dringend from anon;

create or replace function public.tagesplan(p_tag date default null)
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
    'dringend', coalesce((
      select jsonb_agg(d.schluessel order by d.schluessel)
      from tagesliste_dringend d
      where d.schluessel in (select x ->> 'schluessel' from jsonb_array_elements(l.j -> 'zeilen') x)), '[]'::jsonb),
    'personen', coalesce((select jsonb_agg(to_jsonb(p)) from t, tagesplan_personen(t.tag, l.j -> 'zeilen') p), '[]'::jsonb))
  from l
$$;
