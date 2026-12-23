-- Desserts ausblenden (23.12.2026): Kontrolle und Leitstand ohne Patisserie. Stichtag fest: Mittwoch 06.03.2030.
-- Kleinanlass Do 07.03.2030, 100 Gäste, Vorlauf 1 → spätester Tag = heute. Pro Gast 50 g Sauce (Küche) und 30 g Creme
-- (Patisserie): fehlt 5 kg und 3 kg. Dazu ein Gericht «Dessert» und ein Gericht «Vorspeise» ohne Komponenten.
--   mit Patisserie:  heute spätestens 2 Produkte, 2 Gerichte ohne Komponenten
--   ohne Patisserie: heute spätestens 1 Produkt (Sauce 5 kg), 1 Gericht ohne Komponenten (Vorspeise)
begin;
select plan(8);

insert into pruefregel (code, farbe, text) values
  ('kontrolle_spaetestens_heute', 'rot', 'Heute ist der späteste Produktionstag, Menge fehlt noch'),
  ('gericht_ohne_komponenten', 'gelb', 'Gericht ohne Komponenten')
on conflict (code) do nothing;
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-e000-000000000001', 'Test Kollektion Dessert');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-e000-000000000002', 99921, 'Test Dessert Sauce', 'Test'),
  ('00000000-0000-4000-e000-000000000003', 99922, 'Test Dessert Creme', 'Test');
insert into rezept (id, slug, name, typ, status) values
  ('00000000-0000-4000-e000-000000000004', 'test-dessert-sauce', 'Test Dessert Sauce', 'komponente', 'freigegeben'),
  ('00000000-0000-4000-e000-000000000005', 'test-dessert-creme', 'Test Dessert Creme', 'komponente', 'freigegeben');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id, rezept_id, posten) values
  ('00000000-0000-4000-e000-000000000011', '00000000-0000-4000-e000-000000000001', 'Test', 1, 'Test Dessert Sauce', array['SV'], true, 21, '00000000-0000-4000-e000-000000000002', '00000000-0000-4000-e000-000000000004', 'Küche'),
  ('00000000-0000-4000-e000-000000000012', '00000000-0000-4000-e000-000000000001', 'Test', 2, 'Test Dessert Creme', array['SV'], true, 21, '00000000-0000-4000-e000-000000000003', '00000000-0000-4000-e000-000000000005', 'Patisserie');
insert into saison (id, name) values ('00000000-0000-4000-e000-000000000006', 'Test Saison Dessert');
insert into anlass (id, name, status, produktion, vorlauf_tage) values
  ('00000000-0000-4000-e000-000000000101', 'Test Dessert Anlass', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-e000-000000000201', '00000000-0000-4000-e000-000000000101', 'Menü', 1);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-e000-000000000301', '00000000-0000-4000-e000-000000000101', '00000000-0000-4000-e000-000000000201', 'Abend', '2030-03-07', 100, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-e000-000000000401', '00000000-0000-4000-e000-000000000201', 'Hauptgang', 'Test Teller', 1, 1),
  ('00000000-0000-4000-e000-000000000402', '00000000-0000-4000-e000-000000000201', 'Dessert', 'Test Kuchen', 1, 2),
  ('00000000-0000-4000-e000-000000000403', '00000000-0000-4000-e000-000000000201', 'Vorspeise', 'Test Salat', 1, 3);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-e000-000000000401', '00000000-0000-4000-e000-000000000011', 'Test Dessert Sauce', 50, 'g', 1),
  ('00000000-0000-4000-e000-000000000401', '00000000-0000-4000-e000-000000000012', 'Test Dessert Creme', 30, 'g', 2);

create temp table m on commit drop as select * from kontrolle('2030-03-06', 21, false) where anlass = 'Test Dessert Anlass';
create temp table o on commit drop as select * from kontrolle('2030-03-06', 21, true) where anlass = 'Test Dessert Anlass';
select is((select anzahl from m where code = 'kontrolle_spaetestens_heute'), 2, 'Mit Patisserie: Sauce und Creme');
select is((select bezuege from o where code = 'kontrolle_spaetestens_heute'), array['Test Dessert Sauce 5 kg (07.03., spätestens 06.03.)'],
  'Ohne Patisserie: nur die Sauce, 100 × 50 g = 5 kg');
select is((select anzahl from m where code = 'gericht_ohne_komponenten'), 2, 'Mit Patisserie: Kuchen und Salat ohne Komponenten');
select is((select bezuege from o where code = 'gericht_ohne_komponenten'), array['Menü: Test Salat'], 'Ohne Patisserie: Dessert ohne Komponenten fällt weg');
select results_eq(
  $$select code, anzahl from kontrolle('2030-03-06', 21) where anlass = 'Test Dessert Anlass' order by code$$,
  $$select code, anzahl from m order by code$$, 'Aufruf ohne Wahl zählt weiter alles');

-- Leitstand: derselbe Anlass in einer Saison, je ein freigegebenes Rezept Küche und Patisserie
update anlass set produktion = 'wellen', saison_id = '00000000-0000-4000-e000-000000000006' where id = '00000000-0000-4000-e000-000000000101';
select results_eq(
  $$select rezepte, freigegeben, rezepte_kueche, freigegeben_kueche from leitstand_rezepte where saison_id = '00000000-0000-4000-e000-000000000006'$$,
  $$values (2, 2, 1, 1)$$, 'Rezepte: 2 mit, 1 ohne Patisserie');
select results_eq(
  $$select sum(aufgaben)::int, sum(aufgaben_kueche)::int from leitstand_wellen where saison_id = '00000000-0000-4000-e000-000000000006'$$,
  $$values (2, 1)$$, 'Wellen: 2 Aufgaben mit, 1 ohne Patisserie');
select ok((select 'statement_timeout=30s' = any(proconfig) from pg_proc where oid = 'einkauf_liste(uuid)'::regprocedure), 'Einkaufsliste darf 30 s rechnen');

select * from finish();
rollback;
