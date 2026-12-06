-- Persönliche Aufgaben einer anderen Person zuweisen (Entscheid Dominik 06.12.2026: «Ja, zuweisen bauen»).
--
-- user_id bleibt die Person, bei der die Aufgabe steht. Neu: erstellt_von = wer sie notiert hat. Wer eine Aufgabe
-- vergibt, sieht sie weiter (Stand: offen oder erledigt) und darf sie ändern oder löschen. Die Person, bei der sie
-- steht, darf sie ebenso abhaken, ändern und löschen. Zur Auswahl stehen alle Zugänge, die nicht gesperrt und nicht
-- reine Scan-Zugänge sind (Funktion aufgabe_personen), mit Namen; E-Mail-Adressen gibt die Funktion nicht heraus.
-- Rein additiv: neue Spalte, ALTER POLICY statt DROP (Supabase-Konnektor), neue Funktion.

alter table public.persoenliche_aufgabe
  add column erstellt_von uuid default auth.uid() references auth.users(id) on delete set null;
comment on column public.persoenliche_aufgabe.erstellt_von is 'Wer die Aufgabe notiert hat. Ungleich user_id: an eine andere Person vergeben.';
update public.persoenliche_aufgabe set erstellt_von = user_id where erstellt_von is null;
create index persoenliche_aufgabe_erstellt_von_idx on public.persoenliche_aufgabe (erstellt_von);

-- erstellt_von lässt sich nachträglich nicht ändern.
create or replace function public.persoenliche_aufgabe_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.text := btrim(new.text);
  new.geaendert_am := now();
  if tg_op = 'UPDATE' then
    new.erstellt_von := old.erstellt_von;
  end if;
  if new.erledigt_am is null then
    new.kuerzel := null;
  else
    new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  end if;
  return new;
end;
$$;

alter policy lesen on public.persoenliche_aufgabe
  using (user_id = (select auth.uid()) or erstellt_von = (select auth.uid()));
alter policy anlegen on public.persoenliche_aufgabe
  with check (erstellt_von = (select auth.uid()));
alter policy aendern on public.persoenliche_aufgabe
  using (user_id = (select auth.uid()) or erstellt_von = (select auth.uid()))
  with check (user_id = (select auth.uid()) or erstellt_von = (select auth.uid()));
alter policy loeschen on public.persoenliche_aufgabe
  using (user_id = (select auth.uid()) or erstellt_von = (select auth.uid()));

-- Personen zur Auswahl: Name (sonst Teil der E-Mail vor dem @), ohne gesperrte und ohne Scan-Zugänge.
create function public.aufgabe_personen()
returns table (id uuid, name text, ich boolean)
language sql
stable
security definer
set search_path = public
as $$
  select u.id,
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'name'), ''), split_part(u.email, '@', 1)) as name,
         u.id = (select auth.uid()) as ich
  from auth.users u
  where (select auth.uid()) is not null
    and (u.banned_until is null or u.banned_until < now())
    and not exists (select 1 from app_scannen s where s.user_id = u.id)
  order by 2;
$$;
comment on function public.aufgabe_personen() is 'Zugänge, denen man eine persönliche Aufgabe zuweisen kann: id, Name, ich. Ohne E-Mail.';
revoke execute on function public.aufgabe_personen() from public, anon;
grant execute on function public.aufgabe_personen() to authenticated;
