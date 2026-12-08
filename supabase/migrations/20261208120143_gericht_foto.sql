-- Anrichtefotos pro Gericht (Wunsch Dominik 08.12.2026, Tasting UBS): Fotos der angerichteten Teller, damit das Team
-- am Anlass wieder genau gleich anrichtet.
--
-- Ein Foto hängt am Katalog-Gericht (gericht_id). Damit erscheint ein Foto vom Tasting automatisch auch beim echten
-- Anlass, sobald dort dasselbe Katalog-Gericht steht (auch nach «Anlass kopieren»). anlass_id hält fest, wo das Foto
-- entstanden ist (Anzeige «Tasting UBS, 08.12.»). Für ein eigenes Gericht (nur im Anlass, ohne Katalog) hängt das
-- Foto an der Zeile menuelinie_gericht (linie_gericht_id).
--
-- Rechte: Hochladen und Löschen dürfen alle ausser «Scannen», also auch der Küchenzugang. Ansehen alle Angemeldeten.
-- Die Bilder liegen im privaten Speicher-Bucket «gericht-foto» (nur angemeldete Benutzer, nur Bilder, höchstens 10 MB;
-- die App verkleinert vor dem Hochladen auf rund 1600 px).

create table public.gericht_foto (
  id               uuid primary key default gen_random_uuid(),
  gericht_id       uuid references public.gericht_katalog(id) on delete set null,
  linie_gericht_id uuid references public.menuelinie_gericht(id) on delete set null,
  anlass_id        uuid references public.anlass(id) on delete set null,
  pfad             text not null unique check (length(pfad) between 1 and 300),
  bemerkung        text check (bemerkung is null or length(bemerkung) <= 300),
  erstellt_von     uuid default auth.uid() references auth.users(id) on delete set null,
  erstellt_am      timestamptz not null default now()
);
comment on table public.gericht_foto is 'Anrichtefotos: Foto eines angerichteten Gerichts. Hängt am Katalog-Gericht (gilt für alle Anlässe mit diesem Gericht) oder bei eigenem Gericht an der Zeile der Menülinie. Datei im Bucket gericht-foto unter pfad.';
comment on column public.gericht_foto.anlass_id is 'Anlass, bei dem das Foto entstanden ist (z. B. Tasting). Nur zur Anzeige.';
comment on column public.gericht_foto.pfad is 'Pfad der Datei im Speicher-Bucket gericht-foto.';

create index gericht_foto_gericht_idx on public.gericht_foto (gericht_id);
create index gericht_foto_linie_gericht_idx on public.gericht_foto (linie_gericht_id);
create index gericht_foto_anlass_idx on public.gericht_foto (anlass_id);
create index gericht_foto_erstellt_von_idx on public.gericht_foto (erstellt_von);

alter table public.gericht_foto enable row level security;
create policy lesen on public.gericht_foto for select to authenticated using (true);
create policy anlegen on public.gericht_foto for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.gericht_foto for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.gericht_foto for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.gericht_foto from anon;

-- Speicher-Bucket (privat) und Zugriffsregeln auf die Dateien.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gericht-foto', 'gericht-foto', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy gericht_foto_lesen on storage.objects for select to authenticated
  using (bucket_id = 'gericht-foto');
create policy gericht_foto_anlegen on storage.objects for insert to authenticated
  with check (bucket_id = 'gericht-foto' and not (select public.ist_scannen()));
create policy gericht_foto_loeschen on storage.objects for delete to authenticated
  using (bucket_id = 'gericht-foto' and not (select public.ist_scannen()));
