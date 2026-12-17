-- Rechenlogik Mengen: vom Gast zur Menge pro Menülinie und pro Service.
-- Feste Testdaten («Testbetrieb»), Erwartungswerte von Hand gerechnet. Nachgebaut nach den Kontrollwerten der
-- GAMMA-Excel (Spengler Cup 2026): 30 g × 6050 Gäste = 181.5 kg; 120 g × 1100 Gäste × 60 % = 79.2 kg; 25 g × 1100 = 27.5 kg.
-- Läuft in einer Transaktion und wird am Schluss zurückgerollt: nichts bleibt in der Datenbank.
begin;
select plan(12);

insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-a000-000000000001', 'Test Kollektion');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name) values
  ('00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000001', 'Test', 1, 'Test Trockenfleisch'),
  ('00000000-0000-4000-a000-000000000012', '00000000-0000-4000-a000-000000000001', 'Test', 2, 'Test Entrecote'),
  ('00000000-0000-4000-a000-000000000013', '00000000-0000-4000-a000-000000000001', 'Test', 3, 'Test Blattsalat'),
  ('00000000-0000-4000-a000-000000000014', '00000000-0000-4000-a000-000000000001', 'Test', 4, 'Test Brötli'),
  ('00000000-0000-4000-a000-000000000015', '00000000-0000-4000-a000-000000000001', 'Test', 5, 'Test Suppe'),
  ('00000000-0000-4000-a000-000000000016', '00000000-0000-4000-a000-000000000001', 'Test', 6, 'Test ohne Menge');

insert into anlass (id, name, status, produktion, vorlauf_tage)
values ('00000000-0000-4000-a000-000000000100', 'Test Cup', 'bestaetigt', 'wellen', 1);

-- Linie A: zwei Spiele mit je 550 Gästen (zusammen 1100). Linie B: vier Spiele, zusammen 4950 Gäste.
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-a000-000000000201', '00000000-0000-4000-a000-000000000100', 'Test Spiel 1 und 6', 1),
  ('00000000-0000-4000-a000-000000000202', '00000000-0000-4000-a000-000000000100', 'Test Spiel 2 bis 5', 2);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-a000-000000000301', '00000000-0000-4000-a000-000000000100', '00000000-0000-4000-a000-000000000201', 'Spiel 1', '2026-12-26', 550, 1),
  ('00000000-0000-4000-a000-000000000306', '00000000-0000-4000-a000-000000000100', '00000000-0000-4000-a000-000000000201', 'Spiel 6', '2026-12-29', 550, 6),
  ('00000000-0000-4000-a000-000000000302', '00000000-0000-4000-a000-000000000100', '00000000-0000-4000-a000-000000000202', 'Spiel 2', '2026-12-27', 1200, 2),
  ('00000000-0000-4000-a000-000000000303', '00000000-0000-4000-a000-000000000100', '00000000-0000-4000-a000-000000000202', 'Spiel 3', '2026-12-27', 1250, 3),
  ('00000000-0000-4000-a000-000000000304', '00000000-0000-4000-a000-000000000100', '00000000-0000-4000-a000-000000000202', 'Spiel 4', '2026-12-28', 1250, 4),
  ('00000000-0000-4000-a000-000000000305', '00000000-0000-4000-a000-000000000100', '00000000-0000-4000-a000-000000000202', 'Spiel 5', '2026-12-28', 1250, 5);

insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000201', 'Vorspeise', 'Plättli', 1, 1),
  ('00000000-0000-4000-a000-000000000402', '00000000-0000-4000-a000-000000000201', 'Hauptgang', 'Entrecote', 0.6, 2),
  ('00000000-0000-4000-a000-000000000403', '00000000-0000-4000-a000-000000000201', 'Vorspeise', 'Salat', 1, 3),
  ('00000000-0000-4000-a000-000000000404', '00000000-0000-4000-a000-000000000201', 'Suppe', 'Suppe', 1, 4),
  ('00000000-0000-4000-a000-000000000405', '00000000-0000-4000-a000-000000000202', 'Vorspeise', 'Plättli', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000011', 'Test Trockenfleisch', 30, 'g', 1),
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000014', 'Test Brötli', 1, 'Stk', 2),
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000016', 'Test ohne Menge', null, 'g', 3),
  ('00000000-0000-4000-a000-000000000402', '00000000-0000-4000-a000-000000000012', 'Test Entrecote', 120, 'g', 1),
  ('00000000-0000-4000-a000-000000000403', '00000000-0000-4000-a000-000000000013', 'Test Blattsalat', 25, 'g', 1),
  ('00000000-0000-4000-a000-000000000404', '00000000-0000-4000-a000-000000000015', 'Test Suppe', 250, 'ml', 1),
  ('00000000-0000-4000-a000-000000000405', '00000000-0000-4000-a000-000000000011', 'Test Trockenfleisch', 30, 'g', 1);

-- Menge pro Menülinie (anlass_komponente_bedarf)
select is((select menge_total from anlass_komponente_bedarf where komponente = 'Test Entrecote'), 79.200,
  'Entrecote: 120 g × 1100 Gäste × 60 % = 79.2 kg');
select is((select einheit_total from anlass_komponente_bedarf where komponente = 'Test Entrecote'), 'kg',
  'Gramm pro Gast ergibt kg');
select is((select menge_total from anlass_komponente_bedarf where komponente = 'Test Blattsalat'), 27.500,
  'Blattsalat: 25 g × 1100 Gäste = 27.5 kg');
select is((select sum(menge_total) from anlass_komponente_bedarf
           where anlass_id = '00000000-0000-4000-a000-000000000100' and komponente = 'Test Trockenfleisch'), 181.500,
  'Trockenfleisch ganzer Anlass: 30 g × 6050 Gäste = 181.5 kg');
select is((select menge_total || ' ' || einheit_total from anlass_komponente_bedarf where komponente = 'Test Brötli'), '1100.000 Stk',
  'Stück werden nicht durch 1000 geteilt: 1 Stk × 1100 Gäste = 1100 Stk');
select is((select menge_total || ' ' || einheit_total from anlass_komponente_bedarf where komponente = 'Test Suppe'), '275.000 l',
  'Milliliter pro Gast ergibt Liter: 250 ml × 1100 Gäste = 275 l');
select is((select menge_total from anlass_komponente_bedarf where komponente = 'Test ohne Menge'), null,
  'Fehlende Menge pro Gast bleibt leer und wird nie als 0 gerechnet');

-- Menge pro Service (service_gericht_bedarf), Grundlage der Produktionsliste pro Spiel
select is((select menge_total from service_gericht_bedarf where komponente = 'Test Entrecote' and service = 'Spiel 1'), 39.600,
  'Entrecote Spiel 1: 120 g × 550 Gäste × 60 % = 39.6 kg');
select is((select anlieferung from service_gericht_bedarf where komponente = 'Test Entrecote' and service = 'Spiel 1'), date '2026-12-25',
  'Anlieferung = Service-Datum minus Vorlauf des Anlasses (1 Tag)');
select is((select count(*)::int from service_gericht_bedarf where komponente = 'Test Trockenfleisch'), 6,
  'Trockenfleisch erscheint in allen 6 Services beider Linien');

-- Regel: Summe über die Services = Menge der Menülinie (auf 1 g genau, beide sind auf 3 Stellen gerundet)
select is(
  (select count(*)::int from (
     select m.menuelinie_id, m.komponente_id, sum(m.menge_total) as linie,
            (select sum(s.menge_total) from service_gericht_bedarf s
             where s.menuelinie_id = m.menuelinie_id and s.komponente_id = m.komponente_id) as services
     from anlass_komponente_bedarf m
     where m.anlass_id = '00000000-0000-4000-a000-000000000100'
     group by 1, 2) x
   where abs(coalesce(linie, 0) - coalesce(services, 0)) > 0.001), 0,
  'Summe der Services ergibt die Menge der Menülinie');
select is((select sum(menge_total) from service_gericht_bedarf where komponente = 'Test Trockenfleisch'), 181.500,
  'Trockenfleisch über alle Services = 181.5 kg wie die Menülinien');

select * from finish();
rollback;
