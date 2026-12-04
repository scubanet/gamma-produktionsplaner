-- Stufe «Planer» ausdrücklich, Standard «Küche» (Durchsicht 04.12.2026, Punkt S1; Auftrag Dominik 04.12.2026).
--
-- Bisher galt: Wer in keiner Stufen-Liste steht (app_admin, app_kueche, app_scannen), ist «Benutzer» und darf planen,
-- Preise sehen und alles ändern. Ein neuer Zugang war damit sofort voll berechtigt.
-- Neu: Planer stehen ausdrücklich in app_planer. Wer in keiner Liste steht, hat die Stufe «Küche» (lesen ohne Preise,
-- abhaken, Etiketten, Lager). Die heutigen «Benutzer» werden einmal in app_planer übernommen; für sie ändert sich nichts.
-- Der Wert von stufe() bleibt 'benutzer' für Planer, damit App und Edge Function ihn weiter verstehen.
--
--  1. app_planer, Übernahme der heutigen Benutzer
--  2. ist_kueche(): auch, wer in keiner Liste steht
--  3. rezept_backform: schreiben nur Planer (Punkt S7)
--  4. search_path für transportart, zpl_datum (Punkt S9)

-- 1. app_planer ----------------------------------------------------------------------------------------------------
create table public.app_planer (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  erstellt_am timestamptz not null default now()
);
comment on table public.app_planer is 'Benutzer der Stufe «Planer» (in der App «Benutzer»): planen, Preise sehen, ändern. Wer in keiner Stufen-Liste steht, hat die Stufe «Küche». Admin (app_admin) geht vor.';
alter table public.app_planer enable row level security;
create policy app_planer_eigene_zeile on public.app_planer
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.app_planer from anon;
revoke insert, update, delete, truncate on public.app_planer from authenticated;

insert into public.app_planer (user_id)
select u.id from auth.users u
where not exists (select 1 from public.app_admin a where a.user_id = u.id)
  and not exists (select 1 from public.app_kueche k where k.user_id = u.id)
  and not exists (select 1 from public.app_scannen s where s.user_id = u.id);

-- 2. ist_kueche ----------------------------------------------------------------------------------------------------
-- Küche: ausdrücklich in app_kueche, oder in keiner Liste. Admin geht vor; Planer und Scannen sind nicht Küche.
-- ist_scannen() und ist_planer() bleiben, wie sie sind: ist_planer() = angemeldet, nicht Küche, nicht Scannen.
create or replace function public.ist_kueche()
returns boolean
language sql
stable
set search_path = public
as $$
  select (select auth.uid()) is not null
     and not exists (select 1 from app_admin where user_id = (select auth.uid()))
     and (
       exists (select 1 from app_kueche where user_id = (select auth.uid()))
       or (not exists (select 1 from app_planer where user_id = (select auth.uid()))
           and not exists (select 1 from app_scannen where user_id = (select auth.uid())))
     );
$$;
comment on function public.ist_kueche() is 'Hat der angemeldete Benutzer die Stufe «Küche»? Ausdrücklich in app_kueche oder in keiner Stufen-Liste. Admin geht vor.';

-- 3. rezept_backform: wie rezept (lesen ausser Scannen, schreiben Planer) -------------------------------------------
drop policy if exists pilot_angemeldet on public.rezept_backform;
create policy lesen on public.rezept_backform for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.rezept_backform for insert to authenticated with check ((select public.ist_planer()));
create policy aendern on public.rezept_backform for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()));
create policy loeschen on public.rezept_backform for delete to authenticated using ((select public.ist_planer()));

-- 4. search_path ---------------------------------------------------------------------------------------------------
alter function public.transportart(boolean, boolean, boolean) set search_path = public;
alter function public.zpl_datum(date) set search_path = public;

-- Kontrolle: jeder heutige Zugang hat dieselbe Stufe wie vorher (Planer bleiben Planer).
do $$
begin
  if exists (
    select 1 from auth.users u
    where not exists (select 1 from public.app_admin a where a.user_id = u.id)
      and not exists (select 1 from public.app_kueche k where k.user_id = u.id)
      and not exists (select 1 from public.app_scannen s where s.user_id = u.id)
      and not exists (select 1 from public.app_planer p where p.user_id = u.id)
  ) then
    raise exception 'Ein heutiger Benutzer wurde nicht in app_planer übernommen';
  end if;
end $$;
