-- Schneller laden (30.12.2026): neuer Rechenweg für Wellen, Packliste und Artikel-Vorschläge, gleiche Zahlen.
-- Saison mit einem Anlass vom Di 05.03. bis Fr 08.03.2030, Vorlauf 1 Tag, Komponente 4 Tage haltbar, 100 g pro Gast.
-- Von Hand gerechnet:
--   Anlieferung 04.03., erster Produktionstag 03.03.; bis 08.03. zwei Wellen: 03.03. und 07.03. (3 + 4)
--   Services: 05.03. 100 Gäste, 07.03. 50 Gäste (am Tag der 2. Welle, darum noch aus Welle 1), 08.03. 80 Gäste (Welle 2)
--   Welle 1: 100 × 0.1 + 50 × 0.1 = 15 kg; Welle 2: 80 × 0.1 = 8 kg
--   Produktionsliste: 2 Wellen, frühester Start 04.03. − 4 = 28.02.
-- Zweite Saison mit einem Service ohne Datum: keine Welle, Menge unbekannt.
-- Packliste pro Service: 1 Position mit Etikett, 1 ohne (Systemzuteilung offen).
begin;
select plan(16);

insert into kategorie (code, reihenfolge) values ('Test Tempo', 9994);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e260-000000000001', 'Test Kollektion Tempo');
insert into produkt (id, nr, name, kategorie) values ('00000000-0000-4000-e260-000000000002', 99961, 'Test Tempo Sauce', 'Test Tempo');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-e260-000000000011', '00000000-0000-4000-e260-000000000001', 'Test Tempo', 1, 'Test Tempo Sauce', array['SV'], true, 4, '00000000-0000-4000-e260-000000000002'),
  ('00000000-0000-4000-e260-000000000012', '00000000-0000-4000-e260-000000000001', 'Test Tempo', 2, 'Test Tempo Kresse', '{}', false, null, null);
insert into saison (id, name) values
  ('00000000-0000-4000-e260-000000000021', 'Test Saison Tempo'), ('00000000-0000-4000-e260-000000000022', 'Test Saison Tempo ohne Datum');
insert into anlass (id, name, status, produktion, vorlauf_tage, saison_id, datum, datum_bis) values
  ('00000000-0000-4000-e260-000000000101', 'Test Tempo A', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e260-000000000021', '2030-03-05', '2030-03-08'),
  ('00000000-0000-4000-e260-000000000102', 'Test Tempo B', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e260-000000000022', '2030-03-05', '2030-03-05');
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-e260-000000000201', '00000000-0000-4000-e260-000000000101', 'Test Linie A', 1),
  ('00000000-0000-4000-e260-000000000202', '00000000-0000-4000-e260-000000000102', 'Test Linie B', 1);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-e260-000000000301', '00000000-0000-4000-e260-000000000101', '00000000-0000-4000-e260-000000000201', 'S1', '2030-03-05', 100, 1),
  ('00000000-0000-4000-e260-000000000302', '00000000-0000-4000-e260-000000000101', '00000000-0000-4000-e260-000000000201', 'S2', '2030-03-07', 50, 2),
  ('00000000-0000-4000-e260-000000000303', '00000000-0000-4000-e260-000000000101', '00000000-0000-4000-e260-000000000201', 'S3', '2030-03-08', 80, 3),
  ('00000000-0000-4000-e260-000000000304', '00000000-0000-4000-e260-000000000102', '00000000-0000-4000-e260-000000000202', 'S4', null, 10, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-e260-000000000401', '00000000-0000-4000-e260-000000000201', 'Hauptgang', 'Test', 1, 1),
  ('00000000-0000-4000-e260-000000000402', '00000000-0000-4000-e260-000000000202', 'Hauptgang', 'Test', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-e260-000000000401', '00000000-0000-4000-e260-000000000011', 'Test Tempo Sauce', 100, 'g', 1),
  ('00000000-0000-4000-e260-000000000401', '00000000-0000-4000-e260-000000000012', 'Test Tempo Kresse', 5, 'g', 2),
  ('00000000-0000-4000-e260-000000000402', '00000000-0000-4000-e260-000000000011', 'Test Tempo Sauce', 100, 'g', 1);

-- Wellen
create temp view w as select * from wellen_vorschlag where saison_id = '00000000-0000-4000-e260-000000000021';
select is((select string_agg(nr || ': ' || produktion_am || ' ' || menge, ', ' order by nr) from w), '1: 2030-03-03 15.000, 2: 2030-03-07 8.000',
  'Zwei Wellen: 15 kg am 03.03., 8 kg am 07.03.');
select is((select herleitung from w where nr = 1), 'S1 10 kg + S2 5 kg', 'Herleitung nennt die Services der Welle');
select is((select erste_anlieferung || ' ' || letzter_service || ' ' || haltbar_bis from w where nr = 1), '2030-03-04 2030-03-07 2030-03-07',
  'Welle 1: erste Anlieferung 04.03., letzter Service und haltbar bis 07.03.');
select is((select string_agg(service || ':' || welle_nr, ' ' order by reihenfolge) from bedarf_service_welle where saison_id = '00000000-0000-4000-e260-000000000021'),
  'S1:1 S2:1 S3:2', 'Service am Tag einer Welle kommt noch aus der Welle davor');
select is((select count(*)::int || '/' || count(menge) || '/' || max(services_ohne_datum) from wellen_vorschlag where saison_id = '00000000-0000-4000-e260-000000000022'),
  '1/0/1', 'Service ohne Datum: Menge der Welle unbekannt');
select is((select count(*)::int || '/' || count(welle_nr) from bedarf_service_welle where saison_id = '00000000-0000-4000-e260-000000000022'),
  '1/0', 'Service ohne Datum: ohne Welle');
select is((select menge_total || ' ' || wellen || ' ' || start_ab from produktionsliste_anlass where anlass_id = '00000000-0000-4000-e260-000000000101' and komponente = 'Test Tempo Sauce'),
  '23.000 2 2030-02-28', 'Produktionsliste des Anlasses: 23 kg, 2 Wellen, frühestens 28.02.');

-- Packliste
create temp view f as select * from packliste_fortschritt where service_id = '00000000-0000-4000-e260-000000000301';
select is((select positionen || '/' || erledigt || '/' || beutel_positionen || '/' || abhaken_positionen || '/' || prozent from f), '2/0/1/1/0',
  'Zwei Positionen, nichts gepackt');
insert into packliste_abgehakt (service_id, komponente_id, einheit) values ('00000000-0000-4000-e260-000000000301', '00000000-0000-4000-e260-000000000012', 'kg');
select is((select erledigt || '/' || abhaken_erledigt || '/' || prozent from f), '1/1/50', 'Position ohne Etikett abgehakt: 50 %');
select is((select herleitung from f), '1 von 2 Positionen erledigt: 0 von 1 mit Etikett (Soll erreicht), 1 von 1 ohne Etikett (abgehakt)', 'Herleitung');
select is((select count(*)::int from service sv join anlass a on a.id = sv.anlass_id where a.status <> 'offerte'), (select count(*)::int from packliste_fortschritt),
  'Jeder Service hat eine Zeile, auch ohne Positionen');

-- Artikel-Vorschläge
insert into artikel (name, einheit) values ('Test Zebragurke', 'kg'), ('Test Zebragurke eingelegt', 'kg'), ('Holzkohle', 'kg'), ('Zebra', 'kg');
create temp view v as select * from artikel_aehnlich(array['Test Zebragurke', 'Qxyz', ''], 3, 0.5);
select is((select string_agg(rang || ' ' || artikel || ' ' || aehnlichkeit, ', ' order by rang) from v),
  '1 Test Zebragurke 1.00, 2 Test Zebragurke eingelegt 1.00', 'Gleicher Name zuerst, dann der Name, der ihn ganz enthält');
select is((select count(*)::int from artikel_aehnlich(array['Test Zebragurke'], 1, 0.5)), 1, 'Anzahl begrenzt');
select is_empty(
  $$ select n.name, a.name from (values ('Test Zebragurke'), ('Zebragurke'), ('Gurke Zebra'), ('Kohle'), ('Holz')) n(name) cross join artikel a
     where a.aktiv and round(greatest(extensions.similarity(n.name, a.name), extensions.word_similarity(n.name, a.name))::numeric, 2) >= 0.3
     except select suchname, artikel from artikel_aehnlich(array['Test Zebragurke', 'Zebragurke', 'Gurke Zebra', 'Kohle', 'Holz'], 100, 0.3) $$,
  'Kein Treffer geht verloren gegenüber dem Vergleich aller Paare');

-- Ohne diese Einstellung rechnet der Planer die Kette der Vorausplanung mehrfach so lange (docs/supabase.md, «Tempo»).
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname in ('vorausplanung', 'lager_deckung', 'bedarf_zeilen', 'wellen_faellig')
             and 'enable_nestloop=off' = any (proconfig)), 4, 'Vier Funktionen ohne Nested Loop');
select matches(pg_get_viewdef('einkauf_position'::regclass), 'za AS MATERIALIZED', 'Einkauf rechnet die Zutaten einmal');

select * from finish();
rollback;
