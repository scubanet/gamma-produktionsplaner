-- Jede Komponente hat ein Produkt (Wunsch Dominik 21.12.2026: «Überprüfe sämtliche Komponenten, ob ein Produkt zugeteilt
-- ist»). Ohne Produkt gibt es keine Etiketten und keinen Lagerbestand (etikett_vorschlag: Status «kein Produkt»).
-- Am 21.12. hatten 179 von 938 Komponenten keins: neue Komponenten aus «eigenes Gericht» (Migration 20261205202215) und
-- von Hand angelegte bekamen nie eins. Die bestehenden wurden am 21.12. nachgetragen (P0758–P0934, dazu 2 Verweise auf
-- die gleichnamigen Basiskomponenten P0289 Essiggurke und P0380 Oliven).
--
-- 1. Trigger: neue Komponente ohne produkt_id bekommt ihr eigenes Produkt (eins zu eins, wie Migration 20261120000041),
--    mit Name und Kategorie der Komponente. Wer eine Komponente einem bestehenden Produkt zuordnen will, gibt
--    produkt_id beim Anlegen mit; dann tut der Trigger nichts.
-- 2. Nummernfolge von produkt.nr auf die höchste vergebene Nummer setzen: einzelne Nummern wurden von Hand vergeben,
--    darum stand die Folge zurück (die nächste Nummer 519 war schon besetzt).

create or replace function public.komponente_produkt_anlegen()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_nr integer;
begin
  if new.produkt_id is not null then
    return new;
  end if;
  -- Sperre gegen zwei gleichzeitige neue Produkte mit derselben Nummer.
  perform pg_advisory_xact_lock(hashtext('produkt_nr'));
  select coalesce(max(nr), 0) + 1 into v_nr from produkt;
  insert into produkt (nr, name, kategorie) values (v_nr, new.name, new.kategorie)
  returning id into new.produkt_id;
  return new;
end;
$$;
comment on function public.komponente_produkt_anlegen() is
  'Neue Komponente ohne Produkt: eigenes Produkt mit Name und Kategorie der Komponente und der nächsten freien Nummer anlegen.';

create trigger komponente_produkt_anlegen
  before insert on public.komponente
  for each row execute function public.komponente_produkt_anlegen();

select setval(pg_get_serial_sequence('public.produkt', 'nr'), (select coalesce(max(nr), 1) from public.produkt));
