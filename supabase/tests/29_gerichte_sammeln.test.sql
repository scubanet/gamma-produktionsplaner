-- Gleiche Gerichte nur einmal erfassen (01.01.2027). Zwei Menülinien, Mi 06.03.2030 100 Gäste und Do 07.03.2030 200 Gäste.
--   Brioche: «07:30 … – 45 Stk» (Anteil 0.45) und «Morgen … – 6 Stk» (Anteil 0.03) → ein Eintrag, 45 + 6 = 51 Stück
--   Früchte: 10 kg für 100 und 5 kg für 200 Gäste → 15 kg; Apfel 600 g pro kg → 10 × 600 / 100 = 60 g und 5 × 600 / 200 = 15 g pro Gast
--   Bedarf Apfel: 100 × 60 g + 200 × 15 g = 9 kg = 15 kg × 0.6
begin;
select plan(22);

insert into auth.users (id) values ('00000000-0000-4000-e290-0000000000ff'), ('00000000-0000-4000-e290-0000000000fe');
insert into app_planer (user_id) values ('00000000-0000-4000-e290-0000000000ff');
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into pruefregel (code, farbe, text) values ('gericht_ohne_komponenten', 'gelb', 'Gericht ohne Komponenten') on conflict do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e290-000000000001', 'Test Kollektion Sammeln');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name) values
  ('00000000-0000-4000-e290-000000000011', '00000000-0000-4000-e290-000000000001', 'Test', 1, 'Test Brioche'),
  ('00000000-0000-4000-e290-000000000012', '00000000-0000-4000-e290-000000000001', 'Test', 2, 'Test Apfel');
insert into anlass (id, name, status, produktion) values ('00000000-0000-4000-e290-000000000101', 'Test Sammeln', 'bestaetigt', 'anlass');
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-e290-000000000201', '00000000-0000-4000-e290-000000000101', 'Linie 1', 1),
  ('00000000-0000-4000-e290-000000000202', '00000000-0000-4000-e290-000000000101', 'Linie 2', 2);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-e290-000000000101', '00000000-0000-4000-e290-000000000201', 'S1', '2030-03-06', 100, 1),
  ('00000000-0000-4000-e290-000000000101', '00000000-0000-4000-e290-000000000202', 'S2', '2030-03-07', 200, 2);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-e290-000000000301', '00000000-0000-4000-e290-000000000201', 'Brunch', '07:30 Test Brioche – 45 Stk', 0.45, 1),
  ('00000000-0000-4000-e290-000000000302', '00000000-0000-4000-e290-000000000202', 'Brunch', 'Morgen Test Brioche – 6 Stk (neu 15.12.)', 0.03, 1),
  ('00000000-0000-4000-e290-000000000303', '00000000-0000-4000-e290-000000000201', 'Brunch', '09:00 Test Früchte (Apfel) – 10 kg', 1, 2),
  ('00000000-0000-4000-e290-000000000304', '00000000-0000-4000-e290-000000000202', 'Brunch', '15:00 Test Früchte (Apfel) – 5 kg', 1, 2),
  ('00000000-0000-4000-e290-000000000305', '00000000-0000-4000-e290-000000000201', 'Hauptgang', 'Test Teller, Jus', 1, 3),
  ('00000000-0000-4000-e290-000000000306', '00000000-0000-4000-e290-000000000202', 'Hauptgang', '11:45 Glas Protein: Test Teller, Jus – 20 Stk', 0.1, 3);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-e290-000000000305', '00000000-0000-4000-e290-000000000012', 'Test Apfel', 120, 'g', 1);

select is(gericht_kern('07:30 Brioche nature – 45 Stk'), 'Brioche nature', 'Kern ohne Uhrzeit und Anzahl');
select is(gericht_kern('Vormittag Schokoladeriegel – 30 Stk (neu Excel 15.12.)'), 'Schokoladeriegel', 'Kern ohne Tageszeit und Zusatz nach der Anzahl');
select is(gericht_kern('Mandarinen-Mousse, Birne – Nuss'), 'Mandarinen-Mousse, Birne – Nuss', 'Gedankenstrich im Namen bleibt');
select is(gericht_kern_menge('16:00 Äpfel – 2,5 kg'), 2.5, 'Gewicht aus dem Namen');
select is(gericht_kern_art('Kalbsfilet'), 'Gast', 'Ohne Anzahl: pro Gast');

create temp view s as select * from gericht_sammelliste where anlass_id = '00000000-0000-4000-e290-000000000101';
select is((select anzahl || '/' || linien || '/' || art || '/' || trim_scale(menge_total) from s where gericht = 'Test Brioche'), '2/2/Stk/51', 'Brioche: ein Eintrag, 51 Stück');
select is((select anzahl || '/' || art || '/' || trim_scale(menge_total) from s where gericht = 'Test Früchte (Apfel)'), '2/kg/15', 'Früchte: 15 kg');
select is((select count(*)::int from s), 3, 'Das gefüllte Gericht fehlt in der Liste');
select is((select komponente || ' ' || trim_scale(menge) || ' ' || einheit from gericht_vorlage('00000000-0000-4000-e290-000000000101', 'Glas Protein: Test Teller, Jus')), 'Test Apfel 120 g', 'Vorlage: gleichnamiges Gericht, auch aus dem Glas');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e290-0000000000fe","role":"authenticated"}', true);
select throws_ok($$select gerichte_fuellen(array['00000000-0000-4000-e290-000000000301'::uuid], '[{"komponente_id":"00000000-0000-4000-e290-000000000011","menge":1,"einheit":"Stk"}]')$$, '42501', null, 'Nur Planer');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e290-0000000000ff","role":"authenticated"}', true);
select throws_ok($$select gerichte_fuellen(array['00000000-0000-4000-e290-000000000301'::uuid], '[]')$$, '23514', null, 'Ohne Komponente nicht erlaubt');

select is(gerichte_fuellen((select gericht_ids from s where gericht = 'Test Früchte (Apfel)'), '[{"komponente_id":"00000000-0000-4000-e290-000000000012","menge":600,"einheit":"g"}]'), 2, 'Zwei Gerichte gefüllt');
select is((select string_agg(trim_scale(menge_pro_gast) || einheit, ', ' order by linie_gericht_id) from menuelinie_komponente where linie_gericht_id in ('00000000-0000-4000-e290-000000000303', '00000000-0000-4000-e290-000000000304')),
  '60g, 15g', 'kg auf die Gäste umgerechnet');
select is((select trim_scale(sum(menge_total)) from produktionsliste_anlass where anlass_id = '00000000-0000-4000-e290-000000000101' and komponente_id = '00000000-0000-4000-e290-000000000012'),
  '21', 'Bedarf Apfel: 9 kg aus den Früchten + 12 kg Teller');
select is(gerichte_fuellen(array['00000000-0000-4000-e290-000000000301', '00000000-0000-4000-e290-000000000302', '00000000-0000-4000-e290-000000000305']::uuid[],
  '[{"komponente_id":"00000000-0000-4000-e290-000000000011","menge":1,"einheit":"Stk"},{"name":"Test Konfitüre neu","kategorie":"Test","menge":20,"einheit":"g"}]'), 2, 'Schon Gefülltes wird übersprungen');
select is((select count(*)::int from menuelinie_komponente where linie_gericht_id = '00000000-0000-4000-e290-000000000305'), 1, 'Das gefüllte Gericht bleibt unverändert');
select is((select count(*)::int from komponente where name = 'Test Konfitüre neu'), 1, 'Neue Komponente nur einmal angelegt');
select is((select string_agg(bezeichnung || ' ' || trim_scale(menge_pro_gast) || ' ' || einheit, ', ' order by reihenfolge) from menuelinie_komponente where linie_gericht_id = '00000000-0000-4000-e290-000000000302'),
  'Test Brioche 1 Stk, Test Konfitüre neu 20 g', 'Zweites Gericht gleich wie das erste');
select is(gerichte_fuellen((select array['00000000-0000-4000-e290-000000000301'::uuid]), '[{"komponente_id":"00000000-0000-4000-e290-000000000012","menge":1,"einheit":"g"}]'), 0, 'Nochmals füllen ändert nichts');

select is((select count(*)::int from anlass_pruefhinweis where anlass_id = '00000000-0000-4000-e290-000000000101' and code = 'gericht_ohne_komponenten'), 1, 'Ein Gericht ist noch leer');
update menuelinie_gericht set ohne_kueche = true where id = '00000000-0000-4000-e290-000000000306';
select is((select count(*)::int from anlass_pruefhinweis where anlass_id = '00000000-0000-4000-e290-000000000101' and code = 'gericht_ohne_komponenten'), 0, '«Nichts zu planen»: kein Prüfhinweis');
select is((select ohne_kueche from s), true, 'Es bleibt in der Liste, als erledigt');

select * from finish();
rollback;
