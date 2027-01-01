-- 1. Häkchen auf der Welle ohne Beutel gilt 7 Tage (01.01.2027). Mi 06.03.2030: 100 Gäste × 50 g = 5 kg, Stichtag Mo 04.03.2030.
-- 2. Ort pro Service: gleicher Tag, zwei Orte → zwei Lieferungen; ohne Ort am Service gilt der des Anlasses.
begin;
select plan(9);

insert into auth.users (id) values ('00000000-0000-4000-e300-0000000000ff');
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e300-000000000001', 'Test Kollektion Ort');
insert into produkt (id, nr, name, kategorie) values ('00000000-0000-4000-e300-000000000002', 99961, 'Test Ort Sauce', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-e300-000000000011', '00000000-0000-4000-e300-000000000001', 'Test', 1, 'Test Ort Sauce', array['SV'], true, 90, '00000000-0000-4000-e300-000000000002');
insert into saison (id, name) values ('00000000-0000-4000-e300-000000000009', 'Test Saison Ort');
insert into anlass (id, name, status, produktion, vorlauf_tage, saison_id, datum, ort) values
  ('00000000-0000-4000-e300-000000000101', 'Test Ort', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e300-000000000009', '2030-03-06', 'Testdorf');
insert into menuelinie (id, anlass_id, name, reihenfolge) values ('00000000-0000-4000-e300-000000000201', '00000000-0000-4000-e300-000000000101', 'Linie', 1);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge, ort) values
  ('00000000-0000-4000-e300-000000000301', '00000000-0000-4000-e300-000000000101', '00000000-0000-4000-e300-000000000201', 'S1', '2030-03-06', 100, 1, null),
  ('00000000-0000-4000-e300-000000000302', '00000000-0000-4000-e300-000000000101', null, 'S2', '2030-03-06', 10, 2, 'Testpark'),
  ('00000000-0000-4000-e300-000000000303', '00000000-0000-4000-e300-000000000101', null, 'S3', '2030-03-06', 10, 3, ' testpark');
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values ('00000000-0000-4000-e300-000000000401', '00000000-0000-4000-e300-000000000201', 'Hauptgang', 'Test', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-e300-000000000401', '00000000-0000-4000-e300-000000000011', 'Test', 50, 'g', 1);

create temp view v as select * from vorausplanung('2030-03-04') where anlass = 'Test Ort';
select is((select trim_scale(menge_fehlt) || ' ' || zustand from v), '5 jetzt', 'Ohne Häkchen fehlen 5 kg');
insert into produktion_aufgabe (saison_id, komponente_id, welle_nr, erledigt_am)
  select '00000000-0000-4000-e300-000000000009', '00000000-0000-4000-e300-000000000011', welle_nr, '2030-02-25 10:00+01' from bedarf_service_welle where service_id = '00000000-0000-4000-e300-000000000301';
-- Die Zeit des Häkchens setzt sonst immer die Datenbank; für den Testtag die Trigger aus (die Transaktion rollt alles zurück)
alter table produktion_aufgabe disable trigger user;
update produktion_aufgabe set erledigt_am = '2030-02-25 10:00+01' where saison_id = '00000000-0000-4000-e300-000000000009';
select is((select trim_scale(menge_fehlt) || ' ' || zustand from v), '0 abgehakt', 'Vor 7 Tagen abgehakt: gilt als erledigt');
update produktion_aufgabe set erledigt_am = '2030-02-24 10:00+01' where saison_id = '00000000-0000-4000-e300-000000000009';
select is((select trim_scale(menge_fehlt) || ' ' || zustand from v), '5 jetzt', 'Vor 8 Tagen abgehakt, kein Beutel: die Menge fehlt wieder');
select matches((select herleitung from v), 'seit mehr als 7 Tagen ohne Beutel', 'Die Herleitung nennt den Grund');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-e300-0000000000ff"}', true);
create temp view l as select * from lieferung_auswahl where service_ids && array['00000000-0000-4000-e300-000000000301', '00000000-0000-4000-e300-000000000302', '00000000-0000-4000-e300-000000000303']::uuid[];
select results_eq($$select ort, services from l order by ort$$, $$values ('Testdorf', array['S1']), ('Testpark', array['S2', 'S3'])$$, 'Zwei Orte am gleichen Tag: zwei Lieferungen');
create temp table t on commit drop as select lieferung_oeffnen(array['00000000-0000-4000-e300-000000000302']::uuid[]) as park;
select is((select l.ort from lieferung l join t on t.park = l.id), 'Testpark', 'Die Lieferung bekommt den Ort des Services');
select isnt(lieferung_oeffnen(array['00000000-0000-4000-e300-000000000301']::uuid[]), (select park from t), 'Anderer Ort: andere Lieferung');
select is(lieferung_oeffnen(array['00000000-0000-4000-e300-000000000303']::uuid[]), (select park from t), 'Gleicher Ort, anders geschrieben: gleiche Lieferung');
select is((select count(*)::int from l), 2, 'Es bleiben zwei');

select * from finish();
rollback;
