-- Einkauf morgen: Bestelltes abhaken (Wunsch Dominik 16.12.2026: «Bei Einkauf morgen muss ich die Möglichkeit haben,
-- Produkte abzuhaken, die ich schon bestellt habe.»)
-- Ein Häkchen pro Produktionstag und Position (schluessel aus einkauf_tag: Artikel-ID oder «zutat:<bezeichnung>»),
-- mit Kürzel und Zeit, damit es auf jedem Gerät gilt. Zurücknehmen löscht das Häkchen.
-- Abhaken dürfen alle ausser der Stufe «Scannen» (wie auf «Heute»).

create table public.einkauf_tag_bestellt (
  tag          date not null,
  schluessel   text not null check (schluessel <> ''),
  kuerzel      text,
  erfasst_am   timestamptz not null default now(),
  erfasst_von  uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (tag, schluessel)
);
comment on table public.einkauf_tag_bestellt is 'Einkauf morgen: Position eines Produktionstags als bestellt abgehakt (schluessel wie in einkauf_tag: Artikel-ID oder zutat:<bezeichnung>).';
create index on public.einkauf_tag_bestellt (erfasst_von);

alter table public.einkauf_tag_bestellt enable row level security;
create policy lesen on public.einkauf_tag_bestellt for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.einkauf_tag_bestellt for insert to authenticated
  with check (not (select public.ist_scannen()) and erfasst_von = (select auth.uid()));
create policy aendern on public.einkauf_tag_bestellt for update to authenticated
  using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.einkauf_tag_bestellt for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.einkauf_tag_bestellt from anon;
