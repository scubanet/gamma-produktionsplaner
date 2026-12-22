-- Stand pro Anlass (22.12.2026): Gerichte pro Anlass und Komponente (View anlass_komponente_gericht).
-- Testdaten: Komponente «Test Fenchel» in zwei Menülinien eines Anlasses und in einem zweiten Anlass.
--   Linie 1 (Service 11.03.2030): «Test Pasta»
--   Linie 2 (Service 10.03.2030): «Test Suppe» (Reihe 2), «Test Pasta (Aufbau +25 %)» (Reihe 3), Gericht ohne Namen (Reihe 1)
--   Linie 3 (ohne Service): «Test Unbenutzt» zählt nicht
-- Von Hand: Anlass A: Suppe (10.03., Reihe 2), Pasta (erstes Mal 10.03., kleinste Reihe 3); Anlass B: nur «Test Salat».
begin;
select plan(3);

insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-d000-000000000001', 'Test Kollektion');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name) values
  ('00000000-0000-4000-d000-000000000011', '00000000-0000-4000-d000-000000000001', 'Test', 1, 'Test Fenchel');
insert into anlass (id, name, status, produktion) values
  ('00000000-0000-4000-d000-000000000101', 'Test Anlass A', 'bestaetigt', 'anlass'),
  ('00000000-0000-4000-d000-000000000102', 'Test Anlass B', 'bestaetigt', 'anlass');
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-d000-000000000201', '00000000-0000-4000-d000-000000000101', 'Test Linie 1', 1),
  ('00000000-0000-4000-d000-000000000202', '00000000-0000-4000-d000-000000000101', 'Test Linie 2', 2),
  ('00000000-0000-4000-d000-000000000203', '00000000-0000-4000-d000-000000000101', 'Test Linie 3', 3),
  ('00000000-0000-4000-d000-000000000204', '00000000-0000-4000-d000-000000000102', 'Test Linie B', 1);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-d000-000000000101', '00000000-0000-4000-d000-000000000201', 'Tag 2', '2030-03-11', 100, 2),
  ('00000000-0000-4000-d000-000000000101', '00000000-0000-4000-d000-000000000202', 'Tag 1', '2030-03-10', 100, 1),
  ('00000000-0000-4000-d000-000000000102', '00000000-0000-4000-d000-000000000204', 'Abendessen', '2030-03-12', 50, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-d000-000000000401', '00000000-0000-4000-d000-000000000201', 'Hauptgang', 'Test Pasta', 1, 4),
  ('00000000-0000-4000-d000-000000000402', '00000000-0000-4000-d000-000000000202', 'Vorspeise', 'Test Suppe', 1, 2),
  ('00000000-0000-4000-d000-000000000403', '00000000-0000-4000-d000-000000000202', 'Hauptgang', 'Test Pasta (Aufbau +25 %)', 1, 3),
  ('00000000-0000-4000-d000-000000000404', '00000000-0000-4000-d000-000000000202', 'Dessert', ' ', 1, 1),
  ('00000000-0000-4000-d000-000000000405', '00000000-0000-4000-d000-000000000203', 'Hauptgang', 'Test Unbenutzt', 1, 1),
  ('00000000-0000-4000-d000-000000000406', '00000000-0000-4000-d000-000000000204', 'Vorspeise', 'Test Salat', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select id, '00000000-0000-4000-d000-000000000011', 'Test Fenchel', 10, 'g', 1
  from menuelinie_gericht where id::text like '00000000-0000-4000-d000-0000000004%';

select is((select array_to_string(gerichte, ' | ') from anlass_komponente_gericht where anlass_id = '00000000-0000-4000-d000-000000000101'),
  'Test Suppe | Test Pasta', 'Anlass A: nach Datum und Reihenfolge, Pasta nur einmal, ohne Aufbau-Zusatz, ohne namenloses Gericht');
select is((select array_to_string(gerichte, ' | ') from anlass_komponente_gericht where anlass_id = '00000000-0000-4000-d000-000000000102'),
  'Test Salat', 'Anlass B: nur das eigene Gericht');
select is((select count(*)::int from anlass_komponente_gericht where komponente_id = '00000000-0000-4000-d000-000000000011'), 2,
  'Eine Zeile pro Anlass und Komponente');
-- Kein Test auf «anon darf nicht lesen»: der Schema-Abzug von live enthält nur GRANT, kein REVOKE; in der leeren
-- Prüf-Datenbank erhält anon darum die Standardrechte. Dass Views die Zeilenrechte beachten, prüft 04_datenbank_regeln.

select * from finish();
rollback;
