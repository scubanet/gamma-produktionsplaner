-- Zukauf ist nie «produziert» (25.12.2026): Stand auf der Mep-Liste und in «Stand pro Anlass».
-- Kleinanlass Test Z, 1 Gast, morgen. Im Küchenpass abgehakt: Milch, Sauce, Butter; nicht abgehakt: Saft.
--   Milch  (CF 5, abgehakt)       → zukauf, kein Produktionsdatum
--   Saft   (CF 5)                 → zukauf
--   Sauce  (SV, abgehakt)         → produziert, heute
--   Butter (ab Lager, abgehakt)   → produziert (Lagerware kann selbst ans Lager produziert sein)
-- Summe von Hand: zu produzieren 2, produziert 2, Zukauf 2.
-- Saison-Anlass Test W: Milch «ohne Welle» (Welle 0) abgehakt → zukauf.
begin;
select plan(7);

insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-f800-000000000001', 'Test Kollektion Zukauf');
insert into saison (id, name) values ('00000000-0000-4000-f800-000000000009', 'Test Saison Zukauf');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, cf_stufe, produktion, ab_lager) values
  ('00000000-0000-4000-f800-000000000011', '00000000-0000-4000-f800-000000000001', 'Test', 1, 'Test Milch', 5, '{}', false),
  ('00000000-0000-4000-f800-000000000012', '00000000-0000-4000-f800-000000000001', 'Test', 2, 'Test Saft', 5, '{}', false),
  ('00000000-0000-4000-f800-000000000013', '00000000-0000-4000-f800-000000000001', 'Test', 3, 'Test Zukauf Sauce', null, array['SV'], false),
  ('00000000-0000-4000-f800-000000000014', '00000000-0000-4000-f800-000000000001', 'Test', 4, 'Test Zukauf Butter', null, array['SV'], true);
insert into anlass (id, name, status, produktion, vorlauf_tage, saison_id, datum) values
  ('00000000-0000-4000-f800-000000000101', 'Test Z', 'bestaetigt', 'anlass', 1, null, null),
  ('00000000-0000-4000-f800-000000000102', 'Test W', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-f800-000000000009', '2030-03-20');
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-f800-000000000201', '00000000-0000-4000-f800-000000000101', 'Test Linie', 1),
  ('00000000-0000-4000-f800-000000000202', '00000000-0000-4000-f800-000000000102', 'Test Linie', 1);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-f800-000000000101', '00000000-0000-4000-f800-000000000201', 'LKW', (now() at time zone 'Europe/Zurich')::date + 1, 1, 1),
  ('00000000-0000-4000-f800-000000000102', '00000000-0000-4000-f800-000000000202', 'Spiel', '2030-03-20', 1, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-f800-000000000301', '00000000-0000-4000-f800-000000000201', 'Spezialität', 'Test Bestellung', 1, 1),
  ('00000000-0000-4000-f800-000000000302', '00000000-0000-4000-f800-000000000202', 'Spezialität', 'Test Bestellung', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select '00000000-0000-4000-f800-000000000301'::uuid, id, name, 1000, 'ml', quelle_zeile from komponente where kollektion_id = '00000000-0000-4000-f800-000000000001'
  union all
  select '00000000-0000-4000-f800-000000000302'::uuid, '00000000-0000-4000-f800-000000000011'::uuid, 'Test Milch', 1000, 'ml', 1;
insert into produktion_aufgabe_anlass (anlass_id, komponente_id, erledigt_am)
  select '00000000-0000-4000-f800-000000000101', id, now() from komponente
  where kollektion_id = '00000000-0000-4000-f800-000000000001' and name <> 'Test Saft';
insert into produktion_aufgabe (saison_id, komponente_id, welle_nr, erledigt_am) values
  ('00000000-0000-4000-f800-000000000009', '00000000-0000-4000-f800-000000000011', 0, now());

select results_eq(
  $$select komponente, stand from mep_liste where anlass_id = '00000000-0000-4000-f800-000000000101' order by komponente_reihenfolge$$,
  $$values ('Test Milch', 'zukauf'), ('Test Saft', 'zukauf'), ('Test Zukauf Sauce', 'produziert'), ('Test Zukauf Butter', 'produziert')$$,
  'Mep-Liste: Zukauf bleibt Zukauf, auch abgehakt');
select is((select produziert_am from mep_liste where anlass_id = '00000000-0000-4000-f800-000000000101' and komponente = 'Test Milch'),
  null, 'Zukauf ohne Produktionsdatum');
select is((select produziert_am from mep_liste where anlass_id = '00000000-0000-4000-f800-000000000101' and komponente = 'Test Zukauf Sauce'),
  (now() at time zone 'Europe/Zurich')::date, 'Eigene Produktion behält das Datum');
select is((select herleitung from anlass_produktionsstand where anlass_id = '00000000-0000-4000-f800-000000000101' and komponente = 'Test Milch'),
  'Zukauf, im Küchenpass abgehakt am ' || to_char(now() at time zone 'Europe/Zurich', 'DD.MM.YYYY'), 'Herleitung: Häkchen bleibt sichtbar, ohne «produziert»');
select is((select herleitung from anlass_produktionsstand where anlass_id = '00000000-0000-4000-f800-000000000101' and komponente = 'Test Zukauf Sauce'),
  'Im Küchenpass abgehakt, produziert am ' || to_char(now() at time zone 'Europe/Zurich', 'DD.MM.YYYY'), 'Herleitung eigene Produktion unverändert');
select is((select zu_produzieren || ' ' || produziert || ' ' || zukauf from anlass_produktionsstand_summe where anlass_id = '00000000-0000-4000-f800-000000000101'),
  '2 2 2', 'Summe: Zukauf zählt nicht als produziert');
select is((select stand from anlass_produktionsstand where anlass_id = '00000000-0000-4000-f800-000000000102'),
  'zukauf', 'Saison-Anlass: ohne Welle abgehakter Zukauf bleibt Zukauf');

select * from finish();
rollback;
