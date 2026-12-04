-- Backform pro Rezept (Wunsch Dominik, 04.12.2026): Mengen für ein bestimmtes Blech im Rezept hinterlegen,
-- ohne das Original (Basis 10 Portionen) zu überschreiben. Die Backform sagt nur, wie viele Portionen
-- eine Form ergibt; die Skalierung rechnet wie bisher über rezept_faktor (Portionen / Basisportionen).
-- Die Rezeptseite bietet jede Backform als Voreinstellung an, z. B. «1 Blech GN 1/1».

create table public.rezept_backform (
  id          uuid primary key default gen_random_uuid(),
  rezept_id   uuid not null references public.rezept(id) on delete cascade,
  name        text not null check (btrim(name) <> ''),
  laenge_mm   integer check (laenge_mm > 0),
  breite_mm   integer check (breite_mm > 0),
  hoehe_mm    integer check (hoehe_mm > 0),
  portionen   numeric(10,2) not null check (portionen > 0),
  herleitung  text,
  annahme     boolean not null default false,
  reihenfolge integer not null default 1,
  unique (rezept_id, name)
);
comment on table public.rezept_backform is 'Backform oder Blech eines Rezepts: wie viele Portionen (Gericht) bzw. Chargen (Komponente) eine Form ergibt.';
comment on column public.rezept_backform.portionen is 'Portionen pro Form (Gericht) bzw. Chargen pro Form (Komponente); Faktor = Portionen / Basisportionen.';
alter table public.rezept_backform enable row level security;
create policy pilot_angemeldet on public.rezept_backform for all to authenticated using (true) with check (true);
create index on public.rezept_backform (rezept_id);

-- Quiche aux Oignons auf GN 1/1. Füllhöhe wie die Apéro-Quiches (25 g auf 4 x 4 cm), Originalform unbekannt.
insert into public.rezept_backform (rezept_id, name, laenge_mm, breite_mm, hoehe_mm, portionen, herleitung, annahme)
select id, 'Blech GN 1/1', 530, 325, 40, 19.2,
       'Fläche 1''722 cm² x 1.56 g/cm² = 2''690 g gebacken = 19.2 Portionen à 140 g (Faktor 1.92). '
       || 'Füllhöhe ca. 1.6 cm wie die Apéro-Quiches, Blechhöhe 40 mm, Originalform nicht hinterlegt (Annahmen). '
       || 'Ergibt ca. 104 Apéro-Stücke 4 x 4 cm à 25 g.',
       true
from public.rezept where slug = 'quiche';
