-- Persönliche Aufgaben («Meine Aufgaben» auf «Heute»; Wunsch Dominik 05.12.2026, für alle Benutzer).
--
-- Jeder angemeldete Benutzer führt eigene Aufgaben: Text, wahlweise ein Fälligkeitsdatum, abhaken, ändern, löschen.
-- Jeder sieht nur seine eigenen Zeilen, auch Admins sehen keine fremden. Persönlich heisst: pro Zugang. Auf einem
-- gemeinsamen Küchenzugang sehen darum alle, die mit diesem Zugang arbeiten, dieselben Aufgaben.
-- Die Aufgaben gehören nicht in tagesliste() und nicht in den Druck von «Heute».
-- Einer anderen Person eine Aufgabe zuweisen ist bewusst noch nicht dabei (später als zusätzliche Spalte möglich).

create table public.persoenliche_aufgabe (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text        text not null check (length(btrim(text)) between 1 and 300),
  faellig_am  date,
  erledigt_am timestamptz,
  kuerzel     text check (kuerzel is null or length(kuerzel) <= 6),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);
comment on table public.persoenliche_aufgabe is 'Persönliche Aufgaben eines Zugangs («Meine Aufgaben» auf «Heute»). Jeder sieht nur seine eigenen. Ohne Fälligkeit: steht, bis sie erledigt ist. Nicht im Druck.';
comment on column public.persoenliche_aufgabe.faellig_am is 'Optional. Ab diesem Tag unter «Fällig»; vorher unter «Später». Überfällige bleiben einfach stehen, ohne Warnung.';
comment on column public.persoenliche_aufgabe.kuerzel is 'Optional: Kürzel der Person beim Abhaken (gemeinsamer Küchenzugang).';

create index persoenliche_aufgabe_user_idx on public.persoenliche_aufgabe (user_id, erledigt_am);

-- geaendert_am nachführen, Text ohne Leerzeichen am Rand, Kürzel gross und leer, sobald nicht erledigt.
create function public.persoenliche_aufgabe_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.text := btrim(new.text);
  new.geaendert_am := now();
  if new.erledigt_am is null then
    new.kuerzel := null;
  else
    new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  end if;
  return new;
end;
$$;
revoke execute on function public.persoenliche_aufgabe_stempel() from public, anon, authenticated;
create trigger stempel before insert or update on public.persoenliche_aufgabe
  for each row execute function public.persoenliche_aufgabe_stempel();

alter table public.persoenliche_aufgabe enable row level security;
create policy lesen on public.persoenliche_aufgabe for select to authenticated using (user_id = (select auth.uid()));
create policy anlegen on public.persoenliche_aufgabe for insert to authenticated with check (user_id = (select auth.uid()));
create policy aendern on public.persoenliche_aufgabe for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy loeschen on public.persoenliche_aufgabe for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.persoenliche_aufgabe from anon;
