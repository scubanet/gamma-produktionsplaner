-- Tägliche Kontrolle (19.12.2026): Prüfhinweise rot/gelb über alle kommenden Anlässe. Stichtag fest: Mittwoch 06.03.2030.
-- Nächste 2 Werktage = bis Fr 08.03.2030, Zeitraum 21 Tage = bis 27.03.2030. Nichts im Lager.
-- Testdaten (alle Kleinanlässe, 50 g pro Gast, 21 Tage haltbar, frühestens liegt überall vor dem Stichtag):
--   Produkt «Test Kontrolle Sauce»:
--     A Do 07.03., 100 Gäste, Vorlauf 1: spätestens Mi 06.03. = heute          → rot «heute spätestens», fehlt 5 kg
--     B Mo 11.03.,  40 Gäste, Vorlauf 1: 10.03. ist Sonntag → Fr 08.03.          → gelb «nächste 2 Werktage», fehlt 2 kg
--     C Mi 06.03.,  20 Gäste: Anlass heute                                       → gelb «Anlass heute», fehlt 1 kg
--     D Fr 08.03.,  60 Gäste, Vorlauf 3: spätestens Di 05.03., vorbei            → rot «so bald wie möglich», fehlt 3 kg
--     E Mo 18.03.,  40 Gäste, Vorlauf 1: spätestens Fr 15.03., noch Zeit         → kein Hinweis
--   Anlass H Fr 08.03., 100 Gäste, Vorlauf 1 (spätestens Do 07.03.):
--     «Test Kontrolle Jus», Termin auf Heute am Do 07.03.                         → rechtzeitig eingeplant, kein Hinweis
--     «Test Kontrolle Creme», Termin erst Mo 11.03.                               → gelb «zu spät eingeplant», fehlt 5 kg
--   Anlass J Fr 15.03., Service ohne Gäste, Komponente «Test Kontrolle Garnitur» ohne Produkt
--                                                                               → gelb «ohne Gäste», gelb «ohne Produkt»
--   Anlass K Offerte, Datum Mo 11.03.                                           → gelb «noch Offerte»
--   Anlass L Mo 15.04., Service ohne Gäste: ausserhalb der 21 Tage              → kein Hinweis
--   Anlass N Fr 08.03., 40 Gäste, Vorlauf 1, «Test Kontrolle Jus»: der Termin vom Do 07.03. ist für H eingeplant,
--     nicht für N                                                               → gelb «nächste 2 Werktage», fehlt 2 kg
begin;
select plan(14);

-- Die Prüf-Datenbank hat keine Stammdaten: Regeln und Produktionssystem anlegen, falls sie fehlen
insert into pruefregel (code, farbe, text) values
  ('service_ohne_gaeste', 'gelb', 'Service ohne Gäste: Mengen werden mit 0 gerechnet'),
  ('kontrolle_spaetestens_vorbei', 'rot', 'Spätester Produktionstag vorbei, Menge fehlt noch: so bald wie möglich produzieren'),
  ('kontrolle_spaetestens_heute', 'rot', 'Heute ist der späteste Produktionstag, Menge fehlt noch'),
  ('kontrolle_fenster_knapp', 'gelb', 'Spätester Produktionstag in den nächsten 2 Werktagen, noch nicht eingeplant'),
  ('kontrolle_zu_spaet_eingeplant', 'gelb', 'Eingeplant erst nach dem spätesten Produktionstag'),
  ('kontrolle_anlasstag', 'gelb', 'Anlass heute: Menge noch nicht als produziert erfasst'),
  ('kontrolle_ohne_werktag', 'gelb', 'Haltbarkeit kürzer als der Vorlauf: kein Werktag zwischen frühestens und spätestens'),
  ('kontrolle_ohne_haltbarkeit', 'gelb', 'Haltbarkeit fehlt [Haltbarkeit]: kein Zeitfenster für die Produktion'),
  ('kontrolle_ohne_produkt', 'gelb', 'Komponente ohne Produkt: fehlt in Vorausplanung und Lagerabgleich'),
  ('kontrolle_offerte', 'gelb', 'Noch Offerte: wird erst geplant, wenn der Anlass bestätigt ist')
on conflict (code) do nothing;
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-d000-000000000001', 'Test Kollektion Kontrolle');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-d000-000000000002', 99911, 'Test Kontrolle Sauce', 'Test'),
  ('00000000-0000-4000-d000-000000000003', 99912, 'Test Kontrolle Jus', 'Test'),
  ('00000000-0000-4000-d000-000000000004', 99913, 'Test Kontrolle Creme', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-d000-000000000011', '00000000-0000-4000-d000-000000000001', 'Test', 1, 'Test Kontrolle Sauce', array['SV'], true, 21, '00000000-0000-4000-d000-000000000002'),
  ('00000000-0000-4000-d000-000000000012', '00000000-0000-4000-d000-000000000001', 'Test', 2, 'Test Kontrolle Jus', array['SV'], true, 21, '00000000-0000-4000-d000-000000000003'),
  ('00000000-0000-4000-d000-000000000013', '00000000-0000-4000-d000-000000000001', 'Test', 3, 'Test Kontrolle Creme', array['SV'], true, 21, '00000000-0000-4000-d000-000000000004'),
  ('00000000-0000-4000-d000-000000000014', '00000000-0000-4000-d000-000000000001', 'Test', 4, 'Test Kontrolle Garnitur', array['SV'], true, 21, null);
-- Neue Komponenten bekommen seit 21.12. automatisch ein Produkt (Trigger komponente_produkt_anlegen); für die Regel
-- «ohne Produkt» die Zuordnung wieder entfernen.
update komponente set produkt_id = null where id = '00000000-0000-4000-d000-000000000014';

insert into anlass (id, name, status, produktion, vorlauf_tage, datum) values
  ('00000000-0000-4000-d000-000000000101', 'Test K A', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000102', 'Test K B', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000103', 'Test K C', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000104', 'Test K D', 'bestaetigt', 'anlass', 3, null),
  ('00000000-0000-4000-d000-000000000105', 'Test K E', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000108', 'Test K H', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000110', 'Test K J', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000111', 'Test K K', 'offerte', 'anlass', 1, '2030-03-11'),
  ('00000000-0000-4000-d000-000000000112', 'Test K L', 'bestaetigt', 'anlass', 1, null),
  ('00000000-0000-4000-d000-000000000113', 'Test K N', 'bestaetigt', 'anlass', 1, null);
insert into menuelinie (id, anlass_id, name, reihenfolge)
  select ('00000000-0000-4000-d000-000000000' || (200 + n)::text)::uuid, ('00000000-0000-4000-d000-000000000' || (100 + n)::text)::uuid, 'Test Linie', 1
  from unnest(array[1, 2, 3, 4, 5, 8, 10, 12, 13]) n;
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-d000-000000000101', '00000000-0000-4000-d000-000000000201', 'Abendessen', '2030-03-07', 100, 1),
  ('00000000-0000-4000-d000-000000000102', '00000000-0000-4000-d000-000000000202', 'Abendessen', '2030-03-11', 40, 1),
  ('00000000-0000-4000-d000-000000000103', '00000000-0000-4000-d000-000000000203', 'Abendessen', '2030-03-06', 20, 1),
  ('00000000-0000-4000-d000-000000000104', '00000000-0000-4000-d000-000000000204', 'Abendessen', '2030-03-08', 60, 1),
  ('00000000-0000-4000-d000-000000000105', '00000000-0000-4000-d000-000000000205', 'Abendessen', '2030-03-18', 40, 1),
  ('00000000-0000-4000-d000-000000000108', '00000000-0000-4000-d000-000000000208', 'Abendessen', '2030-03-08', 100, 1),
  ('00000000-0000-4000-d000-000000000110', '00000000-0000-4000-d000-000000000210', 'Abendessen', '2030-03-15', 0, 1),
  ('00000000-0000-4000-d000-000000000112', '00000000-0000-4000-d000-000000000212', 'Abendessen', '2030-04-15', 0, 1),
  ('00000000-0000-4000-d000-000000000113', '00000000-0000-4000-d000-000000000213', 'Abendessen', '2030-03-08', 40, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge)
  select ('00000000-0000-4000-d000-000000000' || (300 + n)::text)::uuid, ('00000000-0000-4000-d000-000000000' || (200 + n)::text)::uuid, 'Hauptgang', 'Test', 1, 1
  from unnest(array[1, 2, 3, 4, 5, 8, 10, 12, 13]) n;
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select ('00000000-0000-4000-d000-000000000' || (300 + n)::text)::uuid, '00000000-0000-4000-d000-000000000011', 'Test Kontrolle Sauce', 50, 'g', 1
  from unnest(array[1, 2, 3, 4, 5]) n;
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-d000-000000000308', '00000000-0000-4000-d000-000000000012', 'Test Kontrolle Jus', 50, 'g', 1),
  ('00000000-0000-4000-d000-000000000308', '00000000-0000-4000-d000-000000000013', 'Test Kontrolle Creme', 50, 'g', 2),
  ('00000000-0000-4000-d000-000000000310', '00000000-0000-4000-d000-000000000014', 'Test Kontrolle Garnitur', 50, 'g', 1),
  ('00000000-0000-4000-d000-000000000312', '00000000-0000-4000-d000-000000000014', 'Test Kontrolle Garnitur', 50, 'g', 1),
  ('00000000-0000-4000-d000-000000000313', '00000000-0000-4000-d000-000000000012', 'Test Kontrolle Jus', 50, 'g', 1);

-- Auf «Heute» eingeplant: Jus rechtzeitig (Do 07.03.), Creme erst nach dem spätesten Tag (Mo 11.03.)
insert into produktion_termin (komponente_id, anlass_id, tag) values
  ('00000000-0000-4000-d000-000000000012', '00000000-0000-4000-d000-000000000108', '2030-03-07'),
  ('00000000-0000-4000-d000-000000000013', '00000000-0000-4000-d000-000000000108', '2030-03-11');

create temp table k on commit drop as
  select * from kontrolle('2030-03-06', 21) where anlass like 'Test K %';

select is((select farbe || ' ' || code || ' ' || anzahl from k where anlass = 'Test K A'), 'rot kontrolle_spaetestens_heute 1',
  'A: spätestens heute (07.03. minus 1 Tag), nicht eingeplant: rot');
select is((select bezuege[1] from k where anlass = 'Test K A'), 'Test Kontrolle Sauce 5 kg (07.03., spätestens 06.03.)',
  'A: 100 Gäste × 50 g = 5 kg fehlen');
select is((select farbe || ' ' || code || ' ' || bezuege[1] from k where anlass = 'Test K B'),
  'gelb kontrolle_fenster_knapp Test Kontrolle Sauce 2 kg (11.03., spätestens 08.03.)',
  'B: spätestens Fr 08.03. (So 10.03. auf den Werktag davor), in den nächsten 2 Werktagen: gelb, 2 kg');
select is((select farbe || ' ' || code from k where anlass = 'Test K C'), 'gelb kontrolle_anlasstag',
  'C: Anlass heute, nicht produziert: nur gelb (Toleranz am Anlasstag)');
select is((select farbe || ' ' || code || ' ' || bezuege[1] from k where anlass = 'Test K D'),
  'rot kontrolle_spaetestens_vorbei Test Kontrolle Sauce 3 kg (08.03., spätestens 05.03.)',
  'D: 3 Tage Vorlauf, spätester Tag Di 05.03. vorbei: rot, so bald wie möglich');
select is((select count(*)::int from k where anlass = 'Test K E'), 0, 'E: spätestens Fr 15.03., noch Zeit: kein Hinweis');
select is((select count(*)::int from k where anlass = 'Test K H'), 1, 'H: nur ein Hinweis, der rechtzeitig eingeplante Jus fehlt');
select is((select code || ' ' || bezuege[1] from k where anlass = 'Test K H'),
  'kontrolle_zu_spaet_eingeplant Test Kontrolle Creme 5 kg (08.03., spätestens 07.03., eingeplant am 11.03.)',
  'H: Creme erst am 11.03. eingeplant, spätestens 07.03.: gelb');
select is((select string_agg(code, ' ' order by code) from k where anlass = 'Test K J'), 'kontrolle_ohne_produkt service_ohne_gaeste',
  'J: Service ohne Gäste und Komponente ohne Produkt');
select is((select bezuege from k where anlass = 'Test K J' and code = 'kontrolle_ohne_produkt'), array['Test Kontrolle Garnitur'],
  'J: die Komponente ohne Produkt wird genannt');
select is((select farbe || ' ' || code from k where anlass = 'Test K K'), 'gelb kontrolle_offerte', 'K: Offerte am 11.03.: gelb, noch nicht bestätigt');
select is((select count(*)::int from k where anlass = 'Test K L'), 0, 'L: 15.04. liegt ausserhalb der 21 Tage: kein Hinweis');
select is((select farbe || ' ' || code || ' ' || bezuege[1] from k where anlass = 'Test K N'),
  'gelb kontrolle_fenster_knapp Test Kontrolle Jus 2 kg (08.03., spätestens 07.03.)',
  'N: Jus-Termin vom 07.03. gehört zu H, nicht zu N: N ist nicht eingeplant, 40 × 50 g = 2 kg');
select ok((select bool_and(rang < 100) = true from k where farbe = 'rot') and (select bool_and(rang >= 100) from k where farbe = 'gelb'),
  'Rote Hinweise kommen vor den gelben');

select * from finish();
rollback;
