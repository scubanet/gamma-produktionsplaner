-- Vorausplanung (19.12.2026): Bedarf pro Produkt über alle kommenden Anlässe, abzüglich Lager (erstes Event zuerst),
-- und Zeitfenster frühestens (Haltbarkeit) bis spätestens (Vorlauf, Werktag). Stichtag fest: Montag 04.03.2030.
-- Testdaten: ein Produkt «Test Vorausplanung Sauce» (SV, 21 Tage), 50 g pro Gast, drei Kleinanlässe:
--   C Fr 08.03.2030,  60 Gäste →  3 kg
--   A So 10.03.2030, 100 Gäste →  5 kg
--   B Mo 15.04.2030, 200 Gäste → 10 kg
-- Im Lager: 2 Beutel à 2 l = 4 l (1 l = 1 kg), haltbar bis 22.03.2030.
-- Von Hand gerechnet:
--   C: haltbar am 08.03. 4 kg, frühere Bedarfe 0 → 3 kg aus dem Lager, fehlt 0 (gedeckt)
--   A: haltbar am 10.03. 4 kg, davon 3 kg an C → 1 kg aus dem Lager, fehlt 4 kg
--      frühestens 10.03. − 21 = So 17.02. → Mo 18.02. (≤ 04.03.: jetzt); spätestens 10.03. − 1 = Sa 09.03. → Fr 08.03.
--   B: am 15.04. nichts mehr haltbar → fehlt 10 kg; frühestens 15.04. − 21 = Mo 25.03. (später);
--      spätestens 14.04. (So) → Fr 12.04.
--   Produkt: fehlt 14 kg, jetzt 4 kg (deckt bis 10.03.), später 10 kg ab 25.03., im Lager 4 kg.
begin;
select plan(21);

insert into kategorie (code, reihenfolge) values ('Test', 9999);
-- Die Prüfung läuft auf dem Schema ohne Stammdaten: Produktionssystem SV anlegen, falls es fehlt (Haltbarkeit kommt hier aus lager_tage)
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-c000-000000000001', 'Test Kollektion');
insert into produkt (id, nr, name, kategorie) values ('00000000-0000-4000-c000-000000000002', 99901, 'Test Vorausplanung Sauce', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-c000-000000000011', '00000000-0000-4000-c000-000000000001', 'Test', 1, 'Test Vorausplanung Sauce',
   array['SV'], true, 21, '00000000-0000-4000-c000-000000000002');

insert into anlass (id, name, status, produktion, vorlauf_tage) values
  ('00000000-0000-4000-c000-000000000101', 'Test Anlass A', 'bestaetigt', 'anlass', 1),
  ('00000000-0000-4000-c000-000000000102', 'Test Anlass B', 'bestaetigt', 'anlass', 1),
  ('00000000-0000-4000-c000-000000000103', 'Test Anlass C', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-c000-000000000201', '00000000-0000-4000-c000-000000000101', 'Test Linie A', 1),
  ('00000000-0000-4000-c000-000000000202', '00000000-0000-4000-c000-000000000102', 'Test Linie B', 1),
  ('00000000-0000-4000-c000-000000000203', '00000000-0000-4000-c000-000000000103', 'Test Linie C', 1);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-c000-000000000301', '00000000-0000-4000-c000-000000000101', '00000000-0000-4000-c000-000000000201', 'Abendessen', '2030-03-10', 100, 1),
  ('00000000-0000-4000-c000-000000000302', '00000000-0000-4000-c000-000000000102', '00000000-0000-4000-c000-000000000202', 'Abendessen', '2030-04-15', 200, 1),
  ('00000000-0000-4000-c000-000000000303', '00000000-0000-4000-c000-000000000103', '00000000-0000-4000-c000-000000000203', 'Abendessen', '2030-03-08', 60, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-c000-000000000401', '00000000-0000-4000-c000-000000000201', 'Hauptgang', 'Test', 1, 1),
  ('00000000-0000-4000-c000-000000000402', '00000000-0000-4000-c000-000000000202', 'Hauptgang', 'Test', 1, 1),
  ('00000000-0000-4000-c000-000000000403', '00000000-0000-4000-c000-000000000203', 'Hauptgang', 'Test', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-c000-000000000401', '00000000-0000-4000-c000-000000000011', 'Test Vorausplanung Sauce', 50, 'g', 1),
  ('00000000-0000-4000-c000-000000000402', '00000000-0000-4000-c000-000000000011', 'Test Vorausplanung Sauce', 50, 'g', 1),
  ('00000000-0000-4000-c000-000000000403', '00000000-0000-4000-c000-000000000011', 'Test Vorausplanung Sauce', 50, 'g', 1);

-- Lager: Lagerproduktion ohne Anlass, 2 Beutel à 2 l
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-c000-000000000501', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-c000-000000000011', '2030-03-01', 21, '2030-03-22');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values
  ('00000000-0000-4000-c000-000000000501', 'TESTVPA2', 1, 2, 'l'),
  ('00000000-0000-4000-c000-000000000501', 'TESTVPB2', 2, 2, 'l');

create temp table b on commit drop as
  select * from vorausplanung('2030-03-04') where produkt_id = '00000000-0000-4000-c000-000000000002';
create temp table p on commit drop as
  select * from vorausplanung_produkt('2030-03-04') where produkt_id = '00000000-0000-4000-c000-000000000002';

select is((select count(*)::int from b), 3, 'Drei Bedarfe: ein Kleinanlass je Zeile');
select is((select menge_aus_lager || '/' || menge_fehlt || '/' || zustand from b where anlass = 'Test Anlass C'), '3.000/0.000/gedeckt',
  'C (08.03.) kommt zuerst: 3 kg aus dem Lager, nichts fehlt');
select is((select menge_aus_lager from b where anlass = 'Test Anlass A'), 1.000,
  'A (10.03.): 4 kg im Lager minus 3 kg für C = 1 kg aus dem Lager (erstes Event zuerst)');
select is((select menge_fehlt from b where anlass = 'Test Anlass A'), 4.000, 'A: 5 kg Bedarf − 1 kg Lager = 4 kg fehlen');
select is((select fruehestens from b where anlass = 'Test Anlass A'), date '2030-02-18',
  'A frühestens: 10.03. − 21 Tage = So 17.02. → Montag 18.02.');
select is((select spaetestens from b where anlass = 'Test Anlass A'), date '2030-03-08',
  'A spätestens: 10.03. − 1 Tag Vorlauf = Sa 09.03. → Freitag 08.03.');
select is((select zustand from b where anlass = 'Test Anlass A'), 'jetzt', 'A ist heute schon produzierbar');
select is((select menge_aus_lager || '/' || menge_fehlt from b where anlass = 'Test Anlass B'), '0.000/10.000',
  'B (15.04.): Beutel laufen am 22.03. ab, 10 kg fehlen');
select is((select fruehestens || ' ' || spaetestens || ' ' || zustand from b where anlass = 'Test Anlass B'), '2030-03-25 2030-04-12 spaeter',
  'B: frühestens 25.03. (15.04. − 21), spätestens Fr 12.04., noch nicht produzierbar');

select is((select menge_im_lager from p), 4.000, 'Produkt: 4 l im Lager, als kg gezählt');
select is((select menge_fehlt from p), 14.000, 'Produkt: 4 kg (A) + 10 kg (B) fehlen');
select is((select menge_jetzt || ' bis ' || jetzt_bis from p), '4.000 bis 2030-03-10', 'Heute produzierbar: 4 kg, deckt bis 10.03.');
select is((select jetzt_spaetestens from p), date '2030-03-08', 'Die 4 kg braucht es spätestens am 08.03.');
select is((select menge_spaeter || ' ab ' || spaeter_ab from p), '10.000 ab 2030-03-25', 'Später: 10 kg ab 25.03.');
select is((select zustand from p), 'jetzt', 'Produkt steht unter «Jetzt produzierbar»');

-- Abgehakt im Küchenpass ohne Charge: gilt als erledigt, fehlt nicht mehr
insert into produktion_aufgabe_anlass (anlass_id, komponente_id, erledigt_am)
  values ('00000000-0000-4000-c000-000000000102', '00000000-0000-4000-c000-000000000011', now());
select is((select menge_fehlt || ' ' || zustand from vorausplanung('2030-03-04') where anlass = 'Test Anlass B'), '0.000 abgehakt',
  'B im Küchenpass abgehakt: erledigt, nichts fehlt');

-- Gerichte pro Bedarf (vorausplanung_gerichte): Zusatz «(Aufbau +25 %)» fällt weg, dasselbe Gericht steht einmal
update menuelinie_gericht set bezeichnung = 'Test Hauptgang (Aufbau +25 %)' where id = '00000000-0000-4000-c000-000000000401';
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-c000-000000000404', '00000000-0000-4000-c000-000000000201', 'Vorspeise', 'Test Hauptgang', 1, 2),
  ('00000000-0000-4000-c000-000000000405', '00000000-0000-4000-c000-000000000201', 'Dessert', 'Test Beilage', 1, 3);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-c000-000000000404', '00000000-0000-4000-c000-000000000011', 'Test Vorausplanung Sauce', 0, 'g', 1),
  ('00000000-0000-4000-c000-000000000405', '00000000-0000-4000-c000-000000000011', 'Test Vorausplanung Sauce', 0, 'g', 1);
select is((select array_to_string(gerichte, ' | ') from vorausplanung_gerichte('2030-03-04')
           where anlass_id = '00000000-0000-4000-c000-000000000101' and service_id is null),
  'Test Hauptgang | Test Beilage', 'Gerichte A: ohne Aufbau-Zusatz, doppeltes Gericht einmal, Reihenfolge der Menülinie');
select is((select count(*)::int from vorausplanung_gerichte('2030-03-09') where produkt_id = '00000000-0000-4000-c000-000000000002'), 2,
  'Ab 09.03. fehlt Anlass C (08.03.): nur A und B');

-- Abfahrt (22.12.2026): die Ware für A (So 10.03.) verlässt Hünenberg schon am Fr 08.03.
--   frühere der beiden Grenzen: 10.03. − 1 Tag Vorlauf = 09.03., 08.03. − 1 Tag = Do 07.03. → spätestens Do 07.03.
update service set abfahrt_am = '2030-03-08' where id = '00000000-0000-4000-c000-000000000301';
select is((select spaetestens from vorausplanung('2030-03-04') where anlass = 'Test Anlass A'), date '2030-03-07',
  'A mit Abfahrt Fr 08.03.: spätestens Do 07.03. statt Fr 08.03.');
-- Abfahrt Mo 11.03. − 1 = So 10.03. ist später als der Vorlauf (09.03.): es bleibt bei Fr 08.03.
update service set abfahrt_am = '2030-03-11' where id = '00000000-0000-4000-c000-000000000301';
select is((select spaetestens from vorausplanung('2030-03-04') where anlass = 'Test Anlass A'), date '2030-03-08',
  'A mit späterer Abfahrt: der Vorlauf gilt weiter, spätestens Fr 08.03.');
-- Abfahrt Mo 04.03. − 1 = So 03.03. → Werktag davor Fr 01.03.
update service set abfahrt_am = '2030-03-04' where id = '00000000-0000-4000-c000-000000000301';
select is((select spaetestens from vorausplanung('2030-03-04') where anlass = 'Test Anlass A'), date '2030-03-01',
  'A mit Abfahrt am Montag: spätestens der Freitag davor');

select * from finish();
rollback;
