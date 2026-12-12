-- Mep-Liste › «Mitnehmen» (Vorschlag 12.12.2026, von Dominik freigegeben: «ok... bau das»).
-- Eigene Seite in der Mep-Liste: was an Speisen, Lebensmitteln und Basisprodukten zum Service mit muss.
-- Kein Geschirr, kein Material (Entscheid Dominik 12.12.2026).
--
-- Die Zeilen mit und ohne Etikett kommen unverändert aus den bestehenden Views packliste und packliste_ohne_etikett;
-- neu sind nur:
--  1. mep_mitnehmen: freie Zeilen pro Service für alles, was das System nicht kennt (z. B. «2 kg Zitronen»).
--  2. mep_mitnehmen_haken: freiwilliges Häkchen «eingepackt» pro Service und Zeile, mit Kürzel. Keine Warnung, wenn leer.
--     Schlüssel: 'p:<produkt_id>:<einheit>' (mit Etikett), 'k:<komponente_id>:<einheit>' (ohne Etikett), 'f:<id>' (frei).
-- Schreiben dürfen alle ausser «Scannen», wie bei den übrigen Mep-Tabellen.

-- 1. Freie Zeilen ------------------------------------------------------------------------------------------------------
create table public.mep_mitnehmen (
  id            uuid primary key default gen_random_uuid(),
  service_id    uuid not null references public.service(id) on delete cascade,
  was           text not null check (char_length(btrim(was)) between 1 and 200),
  menge         text check (menge is null or char_length(menge) <= 60),
  kuerzel       text check (kuerzel is null or char_length(kuerzel) between 1 and 6),
  geaendert_am  timestamptz not null default now(),
  geaendert_von uuid references auth.users(id) on delete set null default auth.uid()
);
comment on table public.mep_mitnehmen is 'Mep-Liste › Mitnehmen: freie Zeilen pro Service (Lebensmittel, die nicht aus der Packliste kommen). Menge als Text, z. B. «2 kg».';
comment on column public.mep_mitnehmen.menge is 'Freier Text, z. B. «2 kg» oder «1 Kiste». Wird nicht gerechnet.';
create index on public.mep_mitnehmen (service_id);
create index on public.mep_mitnehmen (geaendert_von);

create function public.mep_mitnehmen_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.geaendert_am := now();
  new.geaendert_von := auth.uid();
  new.was := btrim(new.was);
  new.menge := nullif(btrim(new.menge), '');
  new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  return new;
end;
$$;
revoke execute on function public.mep_mitnehmen_stempel() from public, anon, authenticated;
create trigger mep_mitnehmen_stempel before insert or update on public.mep_mitnehmen for each row execute function public.mep_mitnehmen_stempel();

alter table public.mep_mitnehmen enable row level security;
create policy lesen on public.mep_mitnehmen for select to authenticated using (true);
create policy anlegen on public.mep_mitnehmen for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.mep_mitnehmen for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.mep_mitnehmen for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.mep_mitnehmen from anon;

-- 2. Häkchen «eingepackt» ----------------------------------------------------------------------------------------------
-- Zeile da = eingepackt; zurücknehmen = Zeile löschen. Stempel wie mep_haken (gleiche Spalten).
create table public.mep_mitnehmen_haken (
  service_id   uuid not null references public.service(id) on delete cascade,
  schluessel   text not null check (schluessel ~ '^[pkf]:'),
  kuerzel      text check (kuerzel is null or char_length(kuerzel) between 1 and 6),
  erledigt_am  timestamptz not null default now(),
  erledigt_von uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (service_id, schluessel)
);
comment on table public.mep_mitnehmen_haken is 'Mep-Liste › Mitnehmen: freiwilliges Häkchen «eingepackt» pro Service und Zeile (p: Produkt mit Etikett, k: Komponente ohne Etikett, f: freie Zeile). Keine Warnung, wenn leer.';
create index on public.mep_mitnehmen_haken (erledigt_von);
create trigger mep_mitnehmen_haken_stempel before insert or update on public.mep_mitnehmen_haken for each row execute function public.mep_haken_stempel();

alter table public.mep_mitnehmen_haken enable row level security;
create policy lesen on public.mep_mitnehmen_haken for select to authenticated using (true);
create policy anlegen on public.mep_mitnehmen_haken for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.mep_mitnehmen_haken for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.mep_mitnehmen_haken for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.mep_mitnehmen_haken from anon;

-- Freie Zeile gelöscht: ihr Häkchen mit.
create function public.mep_mitnehmen_haken_aufraeumen()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  delete from mep_mitnehmen_haken where service_id = old.service_id and schluessel = 'f:' || old.id;
  return old;
end;
$$;
revoke execute on function public.mep_mitnehmen_haken_aufraeumen() from public, anon, authenticated;
create trigger mep_mitnehmen_haken_aufraeumen after delete on public.mep_mitnehmen for each row execute function public.mep_mitnehmen_haken_aufraeumen();
