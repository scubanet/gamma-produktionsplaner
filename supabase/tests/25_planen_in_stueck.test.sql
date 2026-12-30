-- Planen in Stück (30.12.2026). Stichtag Mo 04.03.2030, ein Kleinanlass am Mo 11.03.2030 mit 100 Gästen.
--   A 13 g/Stück, 26 g pro Gast = 2.6 kg; im Lager 100 Stk = 1.3 kg            → fehlt 1.3 kg
--   B ohne Stückgewicht, 10 g pro Gast = 1 kg; im Lager 100 Stk                → fehlt 1 kg (nicht umrechenbar)
--   C 13 g/Stück, 1 Stück pro Gast = 100 Stk; im Lager 0.65 kg = 50 Stk        → fehlt 50 Stk
--   D 13 g/Stück, 10 g und 1 Stück pro Gast = 1 kg und 100 Stk; Lager 100 Stk  → Stück gedeckt, 1 kg fehlt (nichts doppelt)
-- Lagerproduktion am 06.03.: A 100 Stk = 1.3 kg, B 100 Stk, C 0.65 kg = 50 Stk → A und C gedeckt, B weiter offen.
-- Einkauf 06.03.: Rezept 500 g Tomate auf 1000 g; A 1.3 kg → 0.65 kg Tomate; B «Gewicht pro Stück fehlt».
begin;
select plan(19);

select is(menge_umrechnen(3000, 'Stk', 'kg', 13), 39::numeric, '3000 Stück à 13 g = 39 kg');
select is(menge_umrechnen(39, 'kg', 'Stk', 13), 3000::numeric, 'und zurück genau 3000');
select is(menge_umrechnen(1, 'kg', 'Stk', 13), 77::numeric, '1 kg = 76.9, aufgerundet 77 Stück');
select is(menge_umrechnen(2.5, 'kg', 'l'), 2.5::numeric, 'kg und Liter 1:1');
select is(menge_umrechnen(1, 'kg', 'Stk'), null, 'Ohne Stückgewicht nicht umrechenbar');

insert into kategorie (code, reihenfolge) values ('Test Stk', 9993);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e250-000000000001', 'Test Kollektion Stück');
insert into artikel (id, name, einheit) values
  ('00000000-0000-4000-e250-0000000000a1', 'Test Stk Tomate', 'kg'), ('00000000-0000-4000-e250-0000000000a2', 'Test Stk Mehl', 'kg');
insert into rezept (id, slug, name, typ, ergibt_g) values
  ('00000000-0000-4000-e250-0000000000b1', 'test-stk-a', 'Test Stk A', 'komponente', 1000), ('00000000-0000-4000-e250-0000000000b2', 'test-stk-b', 'Test Stk B', 'komponente', 1000);
insert into zutatengruppe (id, rezept_id, reihenfolge) values
  ('00000000-0000-4000-e250-0000000000c1', '00000000-0000-4000-e250-0000000000b1', 1), ('00000000-0000-4000-e250-0000000000c2', '00000000-0000-4000-e250-0000000000b2', 1);
insert into zutat (gruppe_id, artikel_id, bezeichnung, menge_g, reihenfolge) values
  ('00000000-0000-4000-e250-0000000000c1', '00000000-0000-4000-e250-0000000000a1', 'Test Stk Tomate', 500, 1),
  ('00000000-0000-4000-e250-0000000000c2', '00000000-0000-4000-e250-0000000000a2', 'Test Stk Mehl', 500, 1);
insert into produkt (id, nr, name, kategorie)
  select ('00000000-0000-4000-e250-00000000010' || n)::uuid, 99970 + n, 'Test Stk ' || b, 'Test Stk' from (values (1, 'A'), (2, 'B'), (3, 'C'), (4, 'D')) x(n, b);
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id, stueck_g, rezept_id)
  select ('00000000-0000-4000-e250-00000000020' || n)::uuid, '00000000-0000-4000-e250-000000000001', 'Test Stk', n, 'Test Stk ' || b, array['SV'], true, 21,
         ('00000000-0000-4000-e250-00000000010' || n)::uuid, g, r::uuid
  from (values (1, 'A', 13, '00000000-0000-4000-e250-0000000000b1'), (2, 'B', null, '00000000-0000-4000-e250-0000000000b2'), (3, 'C', 13, null), (4, 'D', 13, null)) x(n, b, g, r);

insert into anlass (id, name, status, produktion, vorlauf_tage) values ('00000000-0000-4000-e250-000000000301', 'Test Stk Anlass', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values ('00000000-0000-4000-e250-000000000302', '00000000-0000-4000-e250-000000000301', 'Test Linie', 1);
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-e250-000000000301', '00000000-0000-4000-e250-000000000302', 'Abendessen', '2030-03-11', 100, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-e250-000000000303', '00000000-0000-4000-e250-000000000302', 'Hauptgang', 'Test', 1, 1),
  ('00000000-0000-4000-e250-000000000304', '00000000-0000-4000-e250-000000000302', 'Hauptgang', 'Test 2', 1, 2);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select ('00000000-0000-4000-e250-00000000030' || g)::uuid, ('00000000-0000-4000-e250-00000000020' || n)::uuid, 'Test', m, e, r
  from (values (3, 1, 26, 'g', 1), (3, 2, 10, 'g', 2), (3, 3, 1, 'Stk', 3), (3, 4, 10, 'g', 4), (4, 4, 1, 'Stk', 1)) x(g, n, m, e, r);

insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis)
  select ('00000000-0000-4000-e250-00000000040' || n)::uuid, ('00000000-0000-4000-e250-00000000010' || n)::uuid, ('00000000-0000-4000-e250-00000000020' || n)::uuid, '2030-03-01', 21, '2030-03-22'
  from generate_series(1, 4) n;
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit)
  select ('00000000-0000-4000-e250-00000000040' || n)::uuid, s, 1, m, e
  from (values (1, 'TESTSTA2', 100, 'Stk'), (2, 'TESTSTB2', 100, 'Stk'), (3, 'TESTSTC2', 0.65, 'kg'), (4, 'TESTSTD2', 100, 'Stk')) x(n, s, m, e);

-- aus dem Lager / fehlt, je Produkt und Einheit
create function pg_temp.voraus(p_name text, p_gruppe text) returns text language sql as $$
  select trim_scale(menge_aus_lager) || '/' || trim_scale(menge_fehlt) from vorausplanung('2030-03-04') where produkt = p_name and gruppe = p_gruppe
$$;
select is(pg_temp.voraus('Test Stk A', 'kg|l'), '1.3/1.3', 'A: 100 Stück im Lager zählen als 1.3 kg');
select is(pg_temp.voraus('Test Stk B', 'kg|l'), '0/1', 'B: ohne Stückgewicht zählt das Lager nicht');
select is(pg_temp.voraus('Test Stk C', 'Stk'), '50/50', 'C: 0.65 kg im Lager zählen als 50 Stück');
select is(pg_temp.voraus('Test Stk D', 'Stk'), '100/0', 'D: Stückbedarf aus dem Lager');
select is(pg_temp.voraus('Test Stk D', 'kg|l'), '0/1', 'D: dieselben Stück decken den kg-Bedarf nicht nochmals');
select ok((select herleitung like '%umgerechnet mit 13 g pro Stück%' from vorausplanung('2030-03-04') where produkt = 'Test Stk A'), 'A: Umrechnung steht in der Herleitung');
select is((select trim_scale(menge_im_lager)::text from vorausplanung_produkt('2030-03-04') where produkt = 'Test Stk A'), '1.3', 'A: Bestand pro Produkt in kg');
select is((select string_agg(trim_scale(menge_aus_lager) || '/' || trim_scale(menge_rest), ' ' order by komponente_id, einheit = 'Stk')
           from anlass_lager_anrechnung where anlass_id = '00000000-0000-4000-e250-000000000301'), '1.3/1.3 0/1 50/50 0/1 100/0', 'Anlass: gleiche Anrechnung für A, B, C, D kg, D Stück');

insert into lagerproduktion (komponente_id, menge, einheit, tag) values
  ('00000000-0000-4000-e250-000000000201', 100, 'Stk', '2030-03-06'),
  ('00000000-0000-4000-e250-000000000202', 100, 'Stk', '2030-03-06'),
  ('00000000-0000-4000-e250-000000000203', 0.65, 'kg', '2030-03-06');
create function pg_temp.deckung(p_n int) returns text language sql as $$
  select trim_scale(menge_geplant) || '/' || trim_scale(menge_offen) from lager_deckung('2030-03-04') where produkt_id = ('00000000-0000-4000-e250-00000000010' || p_n)::uuid
$$;
select is(pg_temp.deckung(1), '1.3/0', 'A: 100 Stück geplant decken 1.3 kg');
select is(pg_temp.deckung(2), '0/1', 'B: ohne Stückgewicht bleibt 1 kg offen');
select is(pg_temp.deckung(3), '50/0', 'C: 0.65 kg geplant decken 50 Stück');

create temp table ek on commit drop as select p from jsonb_array_elements(einkauf_tag('2030-03-06') -> 'positionen') p;
select is((select trim_scale((p ->> 'menge')::numeric)::text from ek where p ->> 'zutat' = 'Test Stk Tomate'), '0.65', 'Einkauf A: 0.65 kg Tomate');
select is((select p ->> 'offen_grund' from ek where p ->> 'zutat' = 'Test Stk Mehl'), 'Gewicht pro Stück fehlt', 'Einkauf B: sagt, was fehlt');
select ok((select x ->> 'herleitung' like '%100 Stk = 1.3 kg%' from jsonb_array_elements(einkauf_tag('2030-03-06') -> 'produktion') x where x ->> 'komponente' = 'Test Stk A'), 'Einkauf A: Herleitung');

select * from finish();
rollback;
