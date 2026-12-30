-- Einkaufsliste schneller (30.12.2026): Positionen werden einmal gerechnet und pro Artikel zusammengefasst, gleiche Zahlen.
-- Test Öl kostet CHF 10 pro kg, geliefert wird am Dienstag, bestellen bis am Vortag 14 Uhr. 100 Gäste.
-- Von Hand gerechnet:
--   Komponente A (Hauptartikel Öl): 20 g × 100 = 2 kg = CHF 20
--   Komponente B (Rezept, 1 kg pro Charge, 500 g Öl und Salz ohne Artikel): 10 g × 100 = 1 kg = Faktor 1 = 0.5 kg Öl = CHF 5
--   Artikel Öl zusammen: 2.5 kg, CHF 25
--   Kleinanlass am Mo 11.03.2030, Vorlauf 1: So, darum Produktion Fr 08.03., Ware am Do 07.03., Lieferung Di 05.03., bestellen Mo 04.03. 14 Uhr
begin;
select plan(11);

insert into kategorie (code, reihenfolge) values ('Test Einkauf', 9992);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e270-000000000001', 'Test Kollektion Einkauf');
insert into lieferant (id, name, liefertage, bestellschluss_stunde, vorlauf_tage) values ('00000000-0000-4000-e270-000000000002', 'Test Lieferant Einkauf', '{2}', 14, 1);
insert into artikel (id, name, einheit, lieferant_id, verlust_pct) values ('00000000-0000-4000-e270-000000000003', 'Test Öl', 'kg', '00000000-0000-4000-e270-000000000002', 0);
insert into preis_artikel (artikel_id, preis_pro_einheit) values ('00000000-0000-4000-e270-000000000003', 10)
  on conflict (artikel_id) do update set preis_pro_einheit = excluded.preis_pro_einheit;
insert into rezept (id, slug, name, typ, ergibt_g) values ('00000000-0000-4000-e270-000000000004', 'test-einkauf-b', 'Test Einkauf B', 'komponente', 1000);
insert into zutatengruppe (id, rezept_id, reihenfolge) values ('00000000-0000-4000-e270-000000000005', '00000000-0000-4000-e270-000000000004', 1);
insert into zutat (gruppe_id, artikel_id, bezeichnung, menge_g, reihenfolge) values
  ('00000000-0000-4000-e270-000000000005', '00000000-0000-4000-e270-000000000003', 'Test Öl', 500, 1),
  ('00000000-0000-4000-e270-000000000005', null, 'Test Salz', 10, 2);
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, hauptartikel_id, rezept_id) values
  ('00000000-0000-4000-e270-000000000011', '00000000-0000-4000-e270-000000000001', 'Test Einkauf', 1, 'Test Einkauf A', array['SV'], true, 4, '00000000-0000-4000-e270-000000000003', null),
  ('00000000-0000-4000-e270-000000000012', '00000000-0000-4000-e270-000000000001', 'Test Einkauf', 2, 'Test Einkauf B', array['SV'], true, 4, null, '00000000-0000-4000-e270-000000000004');
insert into saison (id, name) values ('00000000-0000-4000-e270-000000000021', 'Test Saison Einkauf');
insert into anlass (id, name, status, produktion, vorlauf_tage, saison_id, datum, datum_bis) values
  ('00000000-0000-4000-e270-000000000101', 'Test Einkauf klein', 'bestaetigt', 'anlass', 1, null, '2030-03-11', '2030-03-11'),
  ('00000000-0000-4000-e270-000000000102', 'Test Einkauf Saison', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e270-000000000021', '2030-03-11', '2030-03-11');
insert into menuelinie (id, anlass_id, name, reihenfolge) select ('00000000-0000-4000-e270-00000000020' || n)::uuid, ('00000000-0000-4000-e270-00000000010' || n)::uuid, 'Test Linie', 1 from generate_series(1, 2) n;
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  select ('00000000-0000-4000-e270-00000000010' || n)::uuid, ('00000000-0000-4000-e270-00000000020' || n)::uuid, 'S', '2030-03-11', 100, 1 from generate_series(1, 2) n;
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge)
  select ('00000000-0000-4000-e270-00000000030' || n)::uuid, ('00000000-0000-4000-e270-00000000020' || n)::uuid, 'Hauptgang', 'Test', 1, 1 from generate_series(1, 2) n;
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select ('00000000-0000-4000-e270-00000000030' || n)::uuid, ('00000000-0000-4000-e270-00000000001' || k)::uuid, 'Test', 30 - 10 * k, 'g', k
  from generate_series(1, 2) n cross join generate_series(1, 2) k;

create temp table l on commit drop as
  select 'klein' as art, einkauf_liste_anlass('00000000-0000-4000-e270-000000000101') as j
  union all select 'saison', einkauf_liste('00000000-0000-4000-e270-000000000021');
create temp view kurz as
  select l.art, a ->> 'artikel' || ' ' || (a ->> 'menge_artikel')::numeric(9, 3) || ' ' || (a ->> 'kosten_chf')::numeric(9, 2) || ' ' || (a ->> 'komponenten') || ' ' || (a ->> 'wege') as zeile, a
  from l cross join lateral jsonb_array_elements(l.j -> 'artikel') a;

select results_eq($$ select zeile from kurz where art = 'klein' $$, array['Test Öl 2.500 25.00 2 hauptartikel, rezept'], 'Kleinanlass: Öl aus Hauptartikel und Rezept in einer Zeile');
select results_eq($$ select zeile from kurz where art = 'saison' $$, array['Test Öl 2.500 25.00 2 hauptartikel, rezept'], 'Saison: gleiche Menge und Kosten');
select is((select a ->> 'liefern_bis' || ' ' || (a ->> 'liefertermin') || ' ' || (a ->> 'bestellen_bis') from kurz where art = 'klein'),
  '2030-03-07 2030-03-05 2030-03-04T14:00:00', 'Liefertermin und Bestellschluss');
select is((select string_agg((p ->> 'komponente') || ' ' || (p ->> 'typ'), ', ' order by p ->> 'komponente') from l, jsonb_array_elements(l.j -> 'positionen') p where art = 'klein'),
  'Test Einkauf A artikel, Test Einkauf B rezept', 'Positionen des Kleinanlasses');
select is((select l.j -> 'zutaten' from l where art = 'klein'), '{"zutaten": 2, "verknuepft": 1}'::jsonb, 'Stand der Zutaten');
select is((select (l.j -> 'summe' ->> 'kosten_chf')::numeric from l where art = 'saison'), 20::numeric, 'Summe: B fehlt, weil das Salz keinen Preis hat');
select results_eq(
  $$ select a from kurz where art = 'saison' $$,
  $$ select to_jsonb(v) from einkauf_artikel v where v.saison_id = '00000000-0000-4000-e270-000000000021' $$, 'Liste und View einkauf_artikel stimmen überein');
select is(einkauf_liste_anlass('00000000-0000-4000-e270-000000000102'), null, 'Anlass mit Wellen hat keine eigene Einkaufsliste');

select is((select liefertermin || ' ' || bestellen_bis from lieferant_bestelltermin('00000000-0000-4000-e270-000000000002', '2030-03-05')),
  '2030-03-05 2030-03-04 14:00:00', 'Lieferung am gewünschten Tag selbst');
select is_empty($$ select * from lieferant_bestelltermin(null, '2030-03-05') $$, 'Ohne Lieferant kein Termin');
select is_empty($$ select * from lieferant_bestelltermin('00000000-0000-4000-e270-000000000002', null) $$, 'Ohne Datum kein Termin');

select * from finish();
rollback;
