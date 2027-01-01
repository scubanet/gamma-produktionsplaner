-- Auslastung, Foodwaste und Rezeptprüfung (01.01.2027). Stichtag Mo 04.03.2030, ein Anlass Fr 15.03.2030 mit 100 Gästen, Vorlauf 1 Tag.
-- Haltbarkeit 10 Tage → Fenster Di 05.03. bis Do 14.03.
-- Kühlen (Testgeräte): Blastfreezer 100 kg/h kühlen, 50 kg/h frosten, 2 h pro Tag. Eiswasser 180 kg in 90 min = 120 kg/h, 3 h pro Tag = 360 kg.
--   Suppe  SV 4.5 kg → 450 kg = 3.75 h Eiswasser, mehr als 3 h → 2 Teile zu 225 kg (je 1.875 h)
--   Fleisch SF 800 g →  80 kg = 1.6 h Blastfreezer
--   Gemüse  SF 400 g →  40 kg = 0.8 h Blastfreezer
--   Salat  kalt 1 kg → 100 kg, kein Kühlen
-- Verteilen (längste Kühlzeit zuerst, möglichst spät): Suppe 1 → 14.03.; Suppe 2 → 13.03. (3.75 h am 14.); Fleisch → 14.03. (1.6 von 2 h);
--   Gemüse → 13.03. (2.4 h am 14.); Salat → 14.03.
-- 14.03.: 225 + 80 + 100 = 405 kg, 3 Produkte, Blastfreezer 80 %, Eiswasser 225 von 360 = 62.5 %
-- 13.03.: 225 + 40 = 265 kg, Blastfreezer 40 %, Eiswasser 62.5 %
begin;
select plan(35);

insert into auth.users (id) values ('00000000-0000-4000-e310-0000000000ff');
-- Der Test sieht nur seine eigenen Daten: andere gibt es in der Prüfdatenbank nicht, die Kühlgeräte ersetzt er.
delete from kuehlgeraet;
insert into kuehlgeraet (code, name, weg, kg_kuehlen, min_kuehlen, kg_frosten, min_frosten, stunden_pro_tag) values
  ('test_blast', 'Test Blast', 'blast', 100, 60, 50, 60, 2), ('test_eis', 'Test Eis', 'eiswasser', 180, 90, null, 240, 3);
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99), ('SF', 'Schockfrosten', 180, 98), ('Frisch', 'Frisch', 3, 97) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e310-000000000001', 'Test Kollektion Auslastung');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-e310-000000000021', 99971, 'Test Suppe', 'Test'), ('00000000-0000-4000-e310-000000000022', 99972, 'Test Fleisch', 'Test'),
  ('00000000-0000-4000-e310-000000000023', 99973, 'Test Gemüse', 'Test'), ('00000000-0000-4000-e310-000000000024', 99974, 'Test Salat', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id)
  select ('00000000-0000-4000-e310-00000000001' || n)::uuid, '00000000-0000-4000-e310-000000000001', 'Test', n, p.name, p.sys, true, 10, ('00000000-0000-4000-e310-00000000002' || n)::uuid
  from (values (1, 'Test Suppe', array['SV']), (2, 'Test Fleisch', array['SF']), (3, 'Test Gemüse', array['SF']), (4, 'Test Salat', array['Frisch'])) p(n, name, sys);
insert into anlass (id, name, status, produktion, vorlauf_tage) values ('00000000-0000-4000-e310-000000000101', 'Test Auslastung', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values ('00000000-0000-4000-e310-000000000201', '00000000-0000-4000-e310-000000000101', 'Linie', 1);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values ('00000000-0000-4000-e310-000000000101', '00000000-0000-4000-e310-000000000201', 'S', '2030-03-15', 100, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values ('00000000-0000-4000-e310-000000000301', '00000000-0000-4000-e310-000000000201', 'Hauptgang', 'Test', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select '00000000-0000-4000-e310-000000000301', ('00000000-0000-4000-e310-00000000001' || n)::uuid, 'Test', m, 'g', n from (values (1, 4500), (2, 800), (3, 400), (4, 1000)) x(n, m);

select is((select string_agg(kuehlweg, ',' order by produkt_id) from produkt_kuehlung where produkt_id::text like '%-e310-%'), 'eiswasser,blast_kuehlen_frosten,blast_kuehlen_frosten,keiner', 'Kühlweg nach Regel; Schockfrosten ohne Rezept: heiss bis gefroren');
select is(round(kuehl_stunden('blast_kuehlen_frosten', 50), 3), 1.500, '50 kg heiss bis gefroren = 0.5 + 1 Stunde');
-- Fleisch und Gemüse kommen kalt in den Blastfreezer
update produkt set kuehlweg = 'blast_frosten' where id in ('00000000-0000-4000-e310-000000000022', '00000000-0000-4000-e310-000000000023');
select is(round(kuehl_stunden('eiswasser', 360), 3), 3.000, '360 kg Eiswasser = 2 Durchgänge = 3 Stunden');
select is(round(kuehl_stunden('blast_kuehlen', 50), 3), 0.500, '50 kg kühlen = halbe Stunde');

create temp view v as select * from produktion_vorschlag('2030-03-04') where produkt like 'Test %';
select is((select string_agg(to_char(tag, 'DD.') || ' ' || trim_scale(menge), ', ' order by tag) from v where produkt = 'Test Suppe'), '13. 225, 14. 225', 'Suppe auf zwei Tage geteilt, weil sie an einem nicht kalt wird');
select is((select tag from v where produkt = 'Test Fleisch'), '2030-03-14'::date, 'Fleisch am letzten Tag: so frisch wie möglich');
select is((select to_char(tag, 'DD.') || vorgezogen from v where produkt = 'Test Gemüse'), '13.true', 'Gemüse vorgezogen: die Blastfreezer sind am 14. voll');
select matches((select herleitung from v where produkt = 'Test Gemüse'), 'die Blastfreezer 2.4 von 2 Stunden', 'Herleitung nennt den Engpass');
select is((select tag from v where produkt = 'Test Salat'), '2030-03-14'::date, 'Salat am letzten Tag');
select is((select to_char(fruehestens, 'DD.') || to_char(spaetestens, 'DD.') from v where produkt = 'Test Fleisch'), '05.14.', 'Fenster aus Haltbarkeit und Vorlauf');
select is((select trim_scale(sum(menge)) from v), '670', 'Die Summe ist genau der fehlende Bedarf');

create temp view a as select * from produktion_auslastung('2030-03-04');
select is((select trim_scale(kg) || '/' || produkte || '/' || trim_scale(blast_stunden) || '/' || trim_scale(eis_kg) || '/' || trim_scale(eis_grenze) from a where tag = '2030-03-14'), '405/3/1.6/225/360', 'Do 14.03.');
select is((select auslastung_pct || ' ' || engpass || ' ' || stand from a where tag = '2030-03-14'), '80 kuehlen luft', '14.03.: Blastfreezer zu 80 % belegt');
select is((select trim_scale(kg) || '/' || trim_scale(blast_stunden) || '/' || engpass from a where tag = '2030-03-13'), '265/0.8/eiswasser', 'Mi 13.03.');

-- Eingeplantes zählt: 80 kg Fleisch am 14.03. ans Lager → kein Vorschlag mehr, Auslastung bleibt gleich
insert into lagerproduktion (id, komponente_id, tag, menge, einheit) values ('00000000-0000-4000-e310-000000000401', '00000000-0000-4000-e310-000000000012', '2030-03-14', 80, 'kg');
select is((select count(*)::int from v where produkt = 'Test Fleisch'), 0, 'Eingeplant: kein Vorschlag mehr');
select is((select trim_scale(kg) || '/' || trim_scale(kg_eingeplant) || '/' || trim_scale(blast_stunden) from a where tag = '2030-03-14'), '405/80/1.6', 'Der Tag bleibt gleich voll');
select is((select count(*)::int from lager_frei('2030-03-04') where produkt = 'Test Fleisch'), 0, 'Nichts zu viel eingeplant');
update lagerproduktion set menge = 100 where id = '00000000-0000-4000-e310-000000000401';
select is((select art || ' ' || trim_scale(menge_frei) from lager_frei('2030-03-04') where produkt = 'Test Fleisch'), 'eingeplant 20', '20 kg zu viel eingeplant');

-- Lager: Salat 10 kg bis 10.03. (läuft vor dem Anlass ab) und 130 kg bis 20.03. (100 kg gebraucht)
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-e310-000000000501', '00000000-0000-4000-e310-000000000024', '00000000-0000-4000-e310-000000000014', '2030-02-28', 10, '2030-03-10'),
  ('00000000-0000-4000-e310-000000000502', '00000000-0000-4000-e310-000000000024', '00000000-0000-4000-e310-000000000014', '2030-03-01', 19, '2030-03-20');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values
  ('00000000-0000-4000-e310-000000000501', 'TESTQAA2', 1, 10, 'kg'), ('00000000-0000-4000-e310-000000000502', 'TESTQBA2', 1, 130, 'kg');
select is((select count(*)::int from v where produkt = 'Test Salat'), 0, 'Im Lager: nichts mehr zu produzieren');
select is((select string_agg(to_char(verbrauchen_bis, 'DD.') || ' ' || trim_scale(menge_frei), ', ' order by verbrauchen_bis) from lager_frei('2030-03-04') where produkt = 'Test Salat'), '10. 10, 20. 30', 'Übrig: 10 kg laufen vorher ab, 30 kg braucht niemand');
select is((select art from lager_frei('2030-03-12') where produkt = 'Test Salat' and verbrauchen_bis = '2030-03-10'), 'abgelaufen', 'Nach dem Datum: abgelaufen');
select is((select bedarf_kg || '/' || aus_lager_kg || '/' || eingeplant_kg || '/' || offen_kg from produktion_deckung('2030-03-04')), '670/100/80/490', 'Deckung: 670 = 100 Lager + 80 eingeplant + 490 offen');

-- Richtwert: zwei Tage, 10 und 130 kg → Median 70, stärkster Tag 130
select is((select kg || '/' || kg_max || '/' || produkte from produktion_richtwert('2030-03-04')), '70/130/1', 'Richtwert aus den eigenen Beuteln');

-- Leute: am 28.02. (10 kg) und 01.03. (130 kg) je 1 Person → 140 kg ÷ 2 = 70 kg, 2 Produkte ÷ 2 = 1 Produkt pro Person.
-- Team 2 bis 4. Der Richtwert ist jetzt 70 kg und 1 Produkt, darum liegen die Produkte auf einzelnen Tagen: Suppe 225 kg am 13. und 12.,
-- Gemüse 40 kg am 11., Fleisch 100 kg (eingeplant) am 14. Leute: 40 kg = 0.6, 1 Produkt = 1 → 1.0 → festes Team 2; 225 ÷ 70 = 3.2 → 4; 100 ÷ 70 = 1.4 → 2.
-- Die Prüfdatenbank hat die Struktur von live, aber keine Zeilen
insert into team_rahmen (fest, hoechstens) values (2, 4) on conflict (id) do update set fest = 2, hoechstens = 4;
insert into mitarbeiter (id, name, posten) values ('00000000-0000-4000-e310-000000000701', 'Test Person', 'Küche');
insert into besetzung (tag, mitarbeiter_id, beginn, ende, pause_min) values
  ('2030-02-28', '00000000-0000-4000-e310-000000000701', '08:00', '18:00', 60), ('2030-03-01', '00000000-0000-4000-e310-000000000701', '08:00', '18:00', 60);
select is((select kg_pro_person || '/' || produkte_pro_person || '/' || tage from leute_leistung('2030-03-04')), '70.0/1.00/2', 'Leistung pro Person aus Beuteln und Besetzung');
select is((select string_agg(to_char(tag, 'DD.') || leute || '/' || leute_noetig, ', ' order by tag) from a where kg > 0), '11.2/1.0, 12.4/3.2, 13.4/3.2, 14.2/1.4', 'Leute pro Tag');
update team_rahmen set hoechstens = 3;
select is((select min(leute) || ' bis ' || max(leute) from a), '2 bis 3', 'Nie weniger als das feste Team, nie mehr als höchstens');

-- Wer wie viel zählt: dazu am 01.03. eine Leitung (zählt nicht) und eine Stellvertretung (50 %), je 9 h.
-- Arbeitstage 1 + (1 + 0 + 0.5) = 2.5 → 140 ÷ 2.5 = 56 kg, 2 ÷ 2.5 = 0.8 Produkte pro Person.
-- Stunden 01.03.: 9 + 0 + 4.5 = 13.5 h = 810 min, 2 Personen. Nötig + 0.5 für die Stellvertretung:
-- 11.: 1 ÷ 0.8 + 0.5 = 1.75 → 1.8; 12. und 13.: 225 ÷ 56 + 0.5 = 4.5; 14.: 100 ÷ 56 + 0.5 = 2.3. Höchstens 6.
update team_rahmen set hoechstens = 6;
insert into mitarbeiter (id, name, posten, zaehlt) values
  ('00000000-0000-4000-e310-000000000702', 'Test Leitung', 'Küche', 0), ('00000000-0000-4000-e310-000000000703', 'Test Stellvertretung', 'Küche', 0.5);
insert into besetzung (tag, mitarbeiter_id, beginn, ende, pause_min) values
  ('2030-03-01', '00000000-0000-4000-e310-000000000702', '08:00', '18:00', 60), ('2030-03-01', '00000000-0000-4000-e310-000000000703', '08:00', '18:00', 60);
select is((select personen || '/' || arbeit_min || '/' || trim_scale(kraefte) from besetzung_tag_summe where tag = '2030-03-01' and posten = 'Küche'), '2/810/1.5', 'Besetzung: Leitung zählt nicht, Stellvertretung halb');
select is((select kg_pro_person || '/' || produkte_pro_person from leute_leistung('2030-03-04')), '56.0/0.80', 'Leistung pro ganze Arbeitskraft');
select is((select string_agg(to_char(tag, 'DD.') || leute || '/' || leute_noetig, ', ' order by tag) from a where kg > 0), '11.2/1.8, 12.5/4.5, 13.5/4.5, 14.3/2.3', 'Leute mit Zuschlag für die halbe Kraft');

-- Qualität
select is((select stand from rezept_pruefung('2030-03-04') where produkt = 'Test Suppe'), 'ohne_rezept', 'Kein Rezept');
insert into rezept (id, slug, typ, name, basis_portionen) values ('00000000-0000-4000-e310-000000000601', 'test-auslastung-suppe', 'gericht', 'Test Suppe', 10);
update komponente set rezept_id = '00000000-0000-4000-e310-000000000601' where id = '00000000-0000-4000-e310-000000000011';
select is((select stand from rezept_pruefung('2030-03-04') where produkt = 'Test Suppe'), 'neu', 'Entwurf und nie produziert');
update rezept set status = 'geprueft' where id = '00000000-0000-4000-e310-000000000601';
select is((select stand from rezept_pruefung('2030-03-04') where produkt = 'Test Suppe'), 'geprueft', 'Geprüft');
select is((select to_char(produzieren_bis, 'DD.MM.') from rezept_pruefung('2030-03-04') where produkt = 'Test Suppe'), '14.03.', 'Bis wann probiert sein muss');
update produkt set kuehlweg = 'blast_kuehlen' where id = '00000000-0000-4000-e310-000000000021';
select is((select kuehlweg || annahme from produkt_kuehlung where produkt_id = '00000000-0000-4000-e310-000000000021'), 'blast_kuehlenfalse', 'Von Hand gesetzt geht vor');

-- Anlass am So 17.03.: am Fr 15.03. abends fehlt noch alles. Erster planbarer Tag ist Sa 16.03., nicht erst Mo 18.03.
update service set datum = '2030-03-17' where anlass_id = '00000000-0000-4000-e310-000000000101';
select is((select min(tag) || ' ' || max(tag) || ' ' || bool_and(zu_spaet) from produktion_vorschlag('2030-03-15', '2030-03-16') where produkt = 'Test Suppe'),
  '2030-03-16 2030-03-16 true', 'Was für den Sonntag fehlt, kommt auf den Samstag davor');

select * from finish();
rollback;
