-- Kategorie von Komponente und Produkt ändern (Wunsch Dominik 08.12.2026: in der Systemzuteilung und im Lager).
--
-- Die App schreibt einfach komponente.kategorie bzw. produkt.kategorie; die Trigger hier halten beides gleich:
--  * Produkt und alle seine Komponenten haben dieselbe Kategorie. Wer eine Komponente umstellt, stellt ihr Produkt
--    (und damit allfällige Komponenten anderer Kollektionen) mit um; wer im Lager das Produkt umstellt, seine Komponenten.
--  * komponente ist eindeutig über (kollektion_id, kategorie, quelle_zeile). Ist die Excel-Zeile in der neuen Kategorie
--    schon besetzt, bekommt die Komponente die nächste freie Zeile ihrer neuen Kategorie (wie beim eigenen Gericht, Migration
--    20261205202215). Die alte Herkunft steht danach in herkunft_alt.
-- Rechte: wie bisher über RLS (ändern dürfen Planer und Admins); die Trigger laufen mit den Rechten des Aufrufers.

alter table public.komponente add column herkunft_alt text;
comment on column public.komponente.herkunft_alt is
  'Ursprüngliche Excel-Herkunft «Kategorie, Zeile n», wenn die Kategorie geändert wurde und die Zeile dabei neu vergeben werden musste.';

create or replace function public.komponente_kategorie_vor()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kategorie is not distinct from old.kategorie then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('komponente_quelle_zeile:' || new.kollektion_id::text || ':' || new.kategorie));
  if exists (
    select 1 from komponente k
    where k.kollektion_id = new.kollektion_id and k.kategorie = new.kategorie and k.quelle_zeile = new.quelle_zeile and k.id <> new.id
  ) then
    new.herkunft_alt := coalesce(old.herkunft_alt, old.kategorie || ', Zeile ' || old.quelle_zeile);
    new.quelle_zeile := (select coalesce(max(k.quelle_zeile), 0) + 1 from komponente k
                         where k.kollektion_id = new.kollektion_id and k.kategorie = new.kategorie);
  end if;
  return new;
end;
$$;
comment on function public.komponente_kategorie_vor() is
  'Neue Kategorie: ist die Excel-Zeile dort besetzt, nächste freie Zeile der Kategorie vergeben und Herkunft merken.';

create trigger komponente_kategorie_vor
  before update of kategorie on public.komponente
  for each row execute function public.komponente_kategorie_vor();

create or replace function public.komponente_kategorie_nach()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.produkt_id is not null and new.kategorie is distinct from old.kategorie then
    update produkt set kategorie = new.kategorie where id = new.produkt_id and kategorie is distinct from new.kategorie;
  end if;
  return null;
end;
$$;
comment on function public.komponente_kategorie_nach() is 'Kategorie der Komponente auf ihr Produkt übertragen.';

create trigger komponente_kategorie_nach
  after update of kategorie on public.komponente
  for each row execute function public.komponente_kategorie_nach();

create or replace function public.produkt_kategorie_nach()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kategorie is not null and new.kategorie is distinct from old.kategorie then
    update komponente set kategorie = new.kategorie where produkt_id = new.id and kategorie is distinct from new.kategorie;
  end if;
  return null;
end;
$$;
comment on function public.produkt_kategorie_nach() is 'Kategorie des Produkts auf alle seine Komponenten übertragen.';

create trigger produkt_kategorie_nach
  after update of kategorie on public.produkt
  for each row execute function public.produkt_kategorie_nach();
