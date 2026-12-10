-- Name einer Komponente in der Systemzuteilung ändern (Wunsch Dominik 10.12.2026: «sämtliche Einstellungen der
-- Systemzuteilung selbst ändern»). Die App schreibt komponente.name; die Trigger hier halten den Namen des Produkts
-- (Lager, Etiketten) und der übrigen Komponenten desselben Produkts gleich, wie bei der Kategorie (Migration 20261208092947).
-- Nur Namen, die vorher gleich waren, werden mitgezogen: bewusst abweichende Namen bleiben stehen.
-- Rechte: wie bisher über RLS (ändern dürfen Planer und Admins); die Trigger laufen mit den Rechten des Aufrufers.

alter table public.komponente add constraint komponente_name_check check (btrim(name) <> '');

create or replace function public.komponente_name_nach()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.produkt_id is not null and new.name is distinct from old.name then
    update produkt set name = new.name where id = new.produkt_id and name = old.name;
  end if;
  return null;
end;
$$;
comment on function public.komponente_name_nach() is 'Neuer Name der Komponente auf ihr Produkt übertragen (wenn es gleich hiess).';

create trigger komponente_name_nach
  after update of name on public.komponente
  for each row execute function public.komponente_name_nach();

create or replace function public.produkt_name_nach()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.name is distinct from old.name then
    update komponente set name = new.name where produkt_id = new.id and name = old.name;
  end if;
  return null;
end;
$$;
comment on function public.produkt_name_nach() is 'Neuer Name des Produkts auf seine Komponenten übertragen (die gleich hiessen).';

create trigger produkt_name_nach
  after update of name on public.produkt
  for each row execute function public.produkt_name_nach();
