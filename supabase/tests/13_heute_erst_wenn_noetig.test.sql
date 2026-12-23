-- Heute zeigt eine Produktion erst zum Tag, an dem sie nötig ist (23.12.2026).
-- D = nächster Mittwoch, der mindestens 3 Tage entfernt ist. Zwei Anlässe einer Saison, Haltbarkeit 90 Tage, 50 g pro Gast:
--   A am D,         100 Gäste: Sauce 5 kg
--   B am D + 28 (Mittwoch), 200 Gäste: Sauce 10 kg, Butter 10 kg
-- Beide Komponenten sind Welle 1 mit Produktionstag D - 2 (Montag, bestehende Regel der Wellentermine). Von Hand gerechnet:
--   Sauce: erster Bedarf A → spätestens D - 1; bis D fehlen 5 kg von 15 kg
--   Butter: erster Bedarf B → spätestens D + 27 (Dienstag); fehlen 10 kg
-- Mit 5 l Sauce im Lager ist A gedeckt → auch die Sauce erst D + 27.
begin;
select plan(16);

create temp table tg on commit drop as
select (h + ((3 - extract(isodow from h)::int + 7) % 7))::date as d, (now() at time zone 'Europe/Zurich')::date as heute
from (select (now() at time zone 'Europe/Zurich')::date + 3 as h) x;

insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e100-000000000001', 'Test Kollektion Heute');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-e100-000000000002', 99931, 'Test Heute Sauce', 'Test'),
  ('00000000-0000-4000-e100-000000000003', 99932, 'Test Heute Butter', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-e100-000000000011', '00000000-0000-4000-e100-000000000001', 'Test', 1, 'Test Heute Sauce', array['SV'], true, 90, '00000000-0000-4000-e100-000000000002'),
  ('00000000-0000-4000-e100-000000000012', '00000000-0000-4000-e100-000000000001', 'Test', 2, 'Test Heute Butter', array['SV'], true, 90, '00000000-0000-4000-e100-000000000003');
insert into saison (id, name) values ('00000000-0000-4000-e100-000000000009', 'Test Saison Heute');
insert into anlass (id, name, status, produktion, vorlauf_tage, saison_id, datum)
  select '00000000-0000-4000-e100-000000000101'::uuid, 'Test H A', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e100-000000000009'::uuid, d from tg
  union all
  select '00000000-0000-4000-e100-000000000102'::uuid, 'Test H B', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e100-000000000009'::uuid, d + 28 from tg;
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-e100-000000000201', '00000000-0000-4000-e100-000000000101', 'Test Linie', 1),
  ('00000000-0000-4000-e100-000000000202', '00000000-0000-4000-e100-000000000102', 'Test Linie', 1);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  select '00000000-0000-4000-e100-000000000101'::uuid, '00000000-0000-4000-e100-000000000201'::uuid, 'Abendessen', d, 100, 1 from tg
  union all
  select '00000000-0000-4000-e100-000000000102'::uuid, '00000000-0000-4000-e100-000000000202'::uuid, 'Abendessen', d + 28, 200, 1 from tg;
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-e100-000000000301', '00000000-0000-4000-e100-000000000201', 'Hauptgang', 'Test', 1, 1),
  ('00000000-0000-4000-e100-000000000302', '00000000-0000-4000-e100-000000000202', 'Hauptgang', 'Test', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-e100-000000000301', '00000000-0000-4000-e100-000000000011', 'Test', 50, 'g', 1),
  ('00000000-0000-4000-e100-000000000302', '00000000-0000-4000-e100-000000000011', 'Test', 50, 'g', 1),
  ('00000000-0000-4000-e100-000000000302', '00000000-0000-4000-e100-000000000012', 'Test', 50, 'g', 2);

-- Zeilen der Testkomponenten auf der Liste eines Tages: Titel/abhaken/Status
create function pg_temp.liste(p_tag date) returns text language sql as $$
  select coalesce(string_agg(titel || '/' || abhaken || '/' || status, ', ' order by titel), '-') from tagesliste(p_tag)
  where bereich = 'produktion' and komponente_id in ('00000000-0000-4000-e100-000000000011', '00000000-0000-4000-e100-000000000012')
$$;
create function pg_temp.einkauf(p_tag date) returns text language sql as $$
  select coalesce(string_agg(x ->> 'komponente', ', ' order by x ->> 'komponente'), '-') from jsonb_array_elements(einkauf_tag(p_tag) -> 'produktion') x
  where x ->> 'komponente' like 'Test Heute %'
$$;

select is((select string_agg(distinct (c.produktion_am - tg.d)::text, ',') from produktion_checkliste c, tg where c.saison_id = '00000000-0000-4000-e100-000000000009' and c.welle_nr = 1),
  '-2', 'Ausgangslage: Welle 1 beginnt für beide Komponenten zwei Tage vor dem ersten Anlass der Saison');
select is((select (f.faellig_am - tg.d) || ' ' || (f.bald_bis - tg.d) || ' ' || trim_scale(f.menge_bald) from wellen_faellig(tg.heute) f where f.komponente_id = '00000000-0000-4000-e100-000000000011'),
  '-1 0 5', 'Sauce: spätestens D - 1, bis D fehlen 5 kg') from tg;
select is((select (f.faellig_am - tg.d) || ' ' || (f.bald_bis - tg.d) || ' ' || trim_scale(f.menge_bald) from wellen_faellig(tg.heute) f where f.komponente_id = '00000000-0000-4000-e100-000000000012'),
  '27 28 10', 'Butter: spätestens D + 27, 10 kg') from tg;

select is(pg_temp.liste(d - 1), 'Test Heute Sauce/produktion/offen', 'D - 1: nur die Sauce, die Butter ist noch nicht nötig') from tg;
select is((select detail from tagesliste(tg.d - 1) where komponente_id = '00000000-0000-4000-e100-000000000011' and bereich = 'produktion'),
  '15 kg · Test Saison Heute, Welle 1 · bis ' || to_char(tg.d, 'DD.MM.') || ' fehlen 5 kg', 'Menge der Welle und was davon bald fehlt') from tg;
select is(pg_temp.liste(d), '-', 'D: die Sauce von D - 1 steht im Voraus nicht nochmals da') from tg;
select is(pg_temp.liste(d + 27), 'Test Heute Butter/produktion/offen', 'D + 27: die Butter') from tg;
select is((select string_agg(komponente || ' ' || (faellig_am - tg.d), ', ') from heute_spaeter(tg.d - 1) where komponente like 'Test Heute %'), 'Test Heute Butter 27', 'Hinweis: Butter erst später') from tg;
select is(pg_temp.einkauf(d - 1), 'Test Heute Sauce', 'Einkauf D - 1: nur die Sauce') from tg;
select is(pg_temp.einkauf(d + 27), 'Test Heute Butter', 'Einkauf D + 27: die Butter') from tg;

-- Alter Termin auf die ganze Zeile: im Küchenpass abgehakt gilt auch auf Heute
insert into produktion_termin (komponente_id, saison_id, welle_nr, tag)
  select '00000000-0000-4000-e100-000000000012', '00000000-0000-4000-e100-000000000009', 1, heute from tg;
select is(pg_temp.liste(heute), 'Test Heute Butter/termin/offen', 'Eingeplant auf heute') from tg;
insert into produktion_aufgabe (saison_id, komponente_id, welle_nr, erledigt_am) values
  ('00000000-0000-4000-e100-000000000009', '00000000-0000-4000-e100-000000000012', 1, now());
select is(pg_temp.liste(heute), 'Test Heute Butter/produktion/erledigt', 'Zeile abgehakt: der Termin ist erledigt, das Häkchen gehört der Zeile') from tg;
update produktion_aufgabe set erledigt_am = null where komponente_id = '00000000-0000-4000-e100-000000000012';
select is(pg_temp.liste(heute), 'Test Heute Butter/termin/offen', 'Häkchen zurück: der Termin ist wieder offen') from tg;
delete from produktion_termin where komponente_id = '00000000-0000-4000-e100-000000000012';

-- 5 l Sauce im Lager decken A
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis)
  select '00000000-0000-4000-e100-000000000501', '00000000-0000-4000-e100-000000000002', '00000000-0000-4000-e100-000000000011', heute, 90, heute + 90 from tg;
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values ('00000000-0000-4000-e100-000000000501', 'TESTHWNA', 1, 5, 'l');
select is(pg_temp.liste(d - 1), '-', 'A aus dem Lager gedeckt: am D - 1 nichts') from tg;
select is(pg_temp.liste(d + 27), 'Test Heute Butter/produktion/offen, Test Heute Sauce/produktion/offen', 'D + 27: beide für B') from tg;
select is((select detail from tagesliste(tg.d + 27) where komponente_id = '00000000-0000-4000-e100-000000000011' and bereich = 'produktion'),
  '15 kg · Test Saison Heute, Welle 1 · bis ' || to_char(tg.d + 28, 'DD.MM.') || ' fehlen 10 kg', 'Lager abgezogen: 10 von 15 kg') from tg;

select * from finish();
rollback;
