-- Kontrolle: abgehakt, aber kein Beutel (23.12.2026). Stichtag fest: Mittwoch 06.03.2030, 50 g pro Gast, 21 Tage haltbar.
--   Anlass A Fr 08.03., 100 Gäste: Bedarf je 5 kg, alle drei Produkte abgehakt, keine eigene Charge
--     «Schulter»  kein Beutel                                → Hinweis, 100 × 50 g = 5 kg
--     «Jus»       Beutel 2 kg im Lager, haltbar bis 22.03.    → kein Hinweis
--     «Creme»     Beutel 2 kg im Lager, haltbar bis 07.03.    → Hinweis, hält nicht bis zum Anlass
--   Anlass B Fr 08.03., 40 Gäste, «Schulter» nicht abgehakt    → kein Hinweis dieser Regel (fehlt normal)
--   Anlass C Mo 15.04., 40 Gäste, «Schulter» abgehakt, ausserhalb der 21 Tage → kein Hinweis
begin;
select plan(9);

insert into pruefregel (code, farbe, text) values
  ('kontrolle_ohne_beutel', 'gelb', 'Als produziert abgehakt, aber kein Beutel im Lager: Etikett fehlt oder nicht produziert')
on conflict (code) do nothing;
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-f000-000000000001', 'Test Kollektion Beutel');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-f000-000000000002', 99931, 'Test Beutel Schulter', 'Test'),
  ('00000000-0000-4000-f000-000000000003', 99932, 'Test Beutel Jus', 'Test'),
  ('00000000-0000-4000-f000-000000000004', 99933, 'Test Beutel Creme', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-f000-000000000011', '00000000-0000-4000-f000-000000000001', 'Test', 1, 'Test Beutel Schulter', array['SV'], true, 21, '00000000-0000-4000-f000-000000000002'),
  ('00000000-0000-4000-f000-000000000012', '00000000-0000-4000-f000-000000000001', 'Test', 2, 'Test Beutel Jus', array['SV'], true, 21, '00000000-0000-4000-f000-000000000003'),
  ('00000000-0000-4000-f000-000000000013', '00000000-0000-4000-f000-000000000001', 'Test', 3, 'Test Beutel Creme', array['SV'], true, 21, '00000000-0000-4000-f000-000000000004');
insert into anlass (id, name, status, produktion, vorlauf_tage) values
  ('00000000-0000-4000-f000-000000000101', 'Test Beutel A', 'bestaetigt', 'anlass', 1),
  ('00000000-0000-4000-f000-000000000102', 'Test Beutel B', 'bestaetigt', 'anlass', 1),
  ('00000000-0000-4000-f000-000000000103', 'Test Beutel C', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000101', 'Menü', 1),
  ('00000000-0000-4000-f000-000000000202', '00000000-0000-4000-f000-000000000102', 'Menü', 1),
  ('00000000-0000-4000-f000-000000000203', '00000000-0000-4000-f000-000000000103', 'Menü', 1);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-f000-000000000101', '00000000-0000-4000-f000-000000000201', 'Abend', '2030-03-08', 100, 1),
  ('00000000-0000-4000-f000-000000000102', '00000000-0000-4000-f000-000000000202', 'Abend', '2030-03-08', 40, 1),
  ('00000000-0000-4000-f000-000000000103', '00000000-0000-4000-f000-000000000203', 'Abend', '2030-04-15', 40, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-f000-000000000301', '00000000-0000-4000-f000-000000000201', 'Hauptgang', 'Test Teller A', 1, 1),
  ('00000000-0000-4000-f000-000000000302', '00000000-0000-4000-f000-000000000202', 'Hauptgang', 'Test Teller B', 1, 1),
  ('00000000-0000-4000-f000-000000000303', '00000000-0000-4000-f000-000000000203', 'Hauptgang', 'Test Teller C', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-f000-000000000301', '00000000-0000-4000-f000-000000000011', 'Test Beutel Schulter', 50, 'g', 1),
  ('00000000-0000-4000-f000-000000000301', '00000000-0000-4000-f000-000000000012', 'Test Beutel Jus', 50, 'g', 2),
  ('00000000-0000-4000-f000-000000000301', '00000000-0000-4000-f000-000000000013', 'Test Beutel Creme', 50, 'g', 3),
  ('00000000-0000-4000-f000-000000000302', '00000000-0000-4000-f000-000000000011', 'Test Beutel Schulter', 50, 'g', 1),
  ('00000000-0000-4000-f000-000000000303', '00000000-0000-4000-f000-000000000011', 'Test Beutel Schulter', 50, 'g', 1);
insert into produktion_aufgabe_anlass (anlass_id, komponente_id, erledigt_am) values
  ('00000000-0000-4000-f000-000000000101', '00000000-0000-4000-f000-000000000011', '2030-03-05 10:00+01'),
  ('00000000-0000-4000-f000-000000000101', '00000000-0000-4000-f000-000000000012', '2030-03-05 10:00+01'),
  ('00000000-0000-4000-f000-000000000101', '00000000-0000-4000-f000-000000000013', '2030-03-05 10:00+01'),
  ('00000000-0000-4000-f000-000000000103', '00000000-0000-4000-f000-000000000011', '2030-03-05 10:00+01');
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-f000-000000000501', '00000000-0000-4000-f000-000000000003', '00000000-0000-4000-f000-000000000012', '2030-03-01', 21, '2030-03-22'),
  ('00000000-0000-4000-f000-000000000502', '00000000-0000-4000-f000-000000000004', '00000000-0000-4000-f000-000000000013', '2030-02-14', 21, '2030-03-07');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values
  ('00000000-0000-4000-f000-000000000501', 'TESTFFA2', 1, 2, 'kg'),
  ('00000000-0000-4000-f000-000000000502', 'TESTFFB2', 1, 2, 'kg');

create temp table k on commit drop as select * from kontrolle('2030-03-06', 21) where anlass like 'Test Beutel %';
select results_eq(
  $$select anlass, farbe, anzahl, bezuege from k where code = 'kontrolle_ohne_beutel'$$,
  $$values ('Test Beutel A'::text, 'gelb'::text, 2, array['Test Beutel Creme 5 kg (08.03.)', 'Test Beutel Schulter 5 kg (08.03.)'])$$,
  'Nur Schulter (kein Beutel) und Creme (hält nicht) bei A, je 100 × 50 g = 5 kg');
select is((select count(*)::int from k where anlass = 'Test Beutel B' and code = 'kontrolle_ohne_beutel'), 0, 'Nicht abgehakt: andere Regel');
select is((select count(*)::int from k where anlass = 'Test Beutel C'), 0, 'Ausserhalb der 21 Tage: kein Hinweis');
select ok((select herleitung like '%Küchenpass abgehakt%' from k where code = 'kontrolle_ohne_beutel'), 'Herleitung nennt die Regel');

-- Ein haltbarer Beutel für die Schulter: nur die Creme bleibt
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-f000-000000000503', '00000000-0000-4000-f000-000000000002', '00000000-0000-4000-f000-000000000011', '2030-03-05', 21, '2030-03-26');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values ('00000000-0000-4000-f000-000000000503', 'TESTFFC2', 1, 5, 'kg');
select is((select bezuege from kontrolle('2030-03-06', 21) where anlass = 'Test Beutel A' and code = 'kontrolle_ohne_beutel'),
  array['Test Beutel Creme 5 kg (08.03.)'], 'Mit Beutel im Lager fällt der Hinweis weg');

-- «Ohne Etikett» (lose gelagert, 24.12.2026): Creme gilt nicht mehr als fehlender Beutel und wird auf der Packliste abgehakt
select is((select art from packliste_position where name = 'Test Beutel Creme'), 'beutel', 'Creme steht zuerst als Beutel auf der Packliste');
update komponente set ohne_etikett = true where id = '00000000-0000-4000-f000-000000000013';
select is((select count(*)::int from kontrolle('2030-03-06', 21) where anlass = 'Test Beutel A' and code = 'kontrolle_ohne_beutel'), 0, 'Ohne Etikett: kein Hinweis «kein Beutel»');
select results_eq(
  $$select art, grund, soll, einheit, erledigt from packliste_position where name = 'Test Beutel Creme'$$,
  $$values ('abhaken'::text, 'lose gelagert'::text, 5.000, 'kg'::text, false)$$,
  'Ohne Etikett: eine Position zum Abhaken, 100 × 50 g = 5 kg');
select is((select status || ' ' || haltbarkeit_tage from komponente_zuteilung where id = '00000000-0000-4000-f000-000000000013'), 'ok 21', 'Zuteilung und Haltbarkeit bleiben');

select * from finish();
rollback;
