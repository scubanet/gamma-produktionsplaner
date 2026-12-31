-- Unbenutzte Komponente samt Produkt löschen; Verwendetes bleibt (31.12.2026).
--   21 Frei: nirgends verwendet → weg, Produkt 31 auch.   22 Menü: im Menü «Test Anlass» → bleibt.
--   23 Termin: nur eingeplant (Fremdschlüssel mit cascade) → bleibt, Termin auch.   24 Charge: Etiketten am Produkt → bleibt.
--   25 und 26 teilen Produkt 35: 25 löschen → Produkt bleibt, danach 26 löschen → Produkt weg.
begin;
select plan(14);

insert into auth.users (id) values ('00000000-0000-4000-9900-000000000001');
insert into app_planer (user_id) values ('00000000-0000-4000-9900-000000000001');
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-9900-000000000002', 'Test Kollektion Löschen');
insert into produkt (id, nr, name, kategorie)
  select ('00000000-0000-4000-9900-00000000003' || n)::uuid, 99900 + n, 'Test Produkt ' || n, 'Test' from generate_series(1, 5) n;
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produkt_id)
  select ('00000000-0000-4000-9900-00000000002' || n)::uuid, '00000000-0000-4000-9900-000000000002', 'Test', n, 'Test Komponente ' || n,
         ('00000000-0000-4000-9900-00000000003' || least(n, 5))::uuid from generate_series(1, 6) n;
insert into anlass (id, name, status, produktion, vorlauf_tage) values ('00000000-0000-4000-9900-000000000101', 'Test Anlass', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values ('00000000-0000-4000-9900-000000000201', '00000000-0000-4000-9900-000000000101', 'Menü', 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge)
  values ('00000000-0000-4000-9900-000000000401', '00000000-0000-4000-9900-000000000201', 'Hauptgang', 'Test Teller', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  values ('00000000-0000-4000-9900-000000000401', '00000000-0000-4000-9900-000000000022', 'Test', 100, 'g', 1),
         ('00000000-0000-4000-9900-000000000401', '00000000-0000-4000-9900-000000000023', 'Test', 100, 'g', 2);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  values ('00000000-0000-4000-9900-000000000301', '00000000-0000-4000-9900-000000000101', '00000000-0000-4000-9900-000000000201', 'Mittag', '2030-03-04', 10, 1);
insert into produktion_termin (anlass_id, komponente_id, tag) values ('00000000-0000-4000-9900-000000000101', '00000000-0000-4000-9900-000000000023', '2030-03-01');
-- Einplanen geht nur, solange die Komponente im Menü steht; danach aus dem Menü gestrichen, der Termin bleibt.
delete from menuelinie_komponente where komponente_id = '00000000-0000-4000-9900-000000000023';
insert into charge (produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values ('00000000-0000-4000-9900-000000000034', '00000000-0000-4000-9900-000000000024', '2030-03-01', 21, '2030-03-22');

select throws_ok($$select komponente_loeschen('00000000-0000-4000-9900-000000000021')$$, '42501', null, 'Ohne Anmeldung kein Löschen');
select ok(not has_function_privilege('anon', 'komponente_loeschen(uuid)', 'execute'), 'anon darf die Funktion nicht aufrufen');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-9900-000000000001","role":"authenticated"}', true);
set local role authenticated;

select is(komponente_verwendung('00000000-0000-4000-9900-000000000021'), '{}'::text[], 'Unbenutzt: keine Verwendung');
select is(komponente_verwendung('00000000-0000-4000-9900-000000000022'), array['Menü: Test Anlass'], 'Menü nennt den Anlass');
select is(komponente_verwendung('00000000-0000-4000-9900-000000000023'), array['eingeplante Produktion'], 'Termin zählt als Verwendung');
select is(komponente_verwendung('00000000-0000-4000-9900-000000000024'), array['Etiketten oder Lager'], 'Charge am Produkt zählt als Verwendung');

select is(komponente_loeschen('00000000-0000-4000-9900-000000000021'), 'Test Komponente 1', 'Unbenutzte Komponente gelöscht');
select throws_ok($$select komponente_loeschen('00000000-0000-4000-9900-000000000021')$$, 'P0002', null, 'Zweites Mal: nicht gefunden');
select throws_ok($$select komponente_loeschen('00000000-0000-4000-9900-000000000022')$$, '23503',
  'Test Komponente 2 wird noch verwendet (Menü: Test Anlass) und lässt sich darum nicht löschen.', 'Verwendete Komponente bleibt');
select throws_ok($$select komponente_loeschen('00000000-0000-4000-9900-000000000023')$$, '23503', null, 'Eingeplante Komponente bleibt');
select lives_ok($$select komponente_loeschen('00000000-0000-4000-9900-000000000025')$$, 'Komponente mit geteiltem Produkt gelöscht');
select is((select array_agg(nr::int order by nr) from produkt where nr between 99901 and 99905), array[99902, 99903, 99904, 99905],
  'Produkt der ersten ist weg, geteiltes Produkt bleibt');
select komponente_loeschen('00000000-0000-4000-9900-000000000026');
select is((select count(*)::int from produkt where nr = 99905), 0, 'Letzte Komponente nimmt das Produkt mit');
select is((select count(*)::int from produktion_termin where komponente_id = '00000000-0000-4000-9900-000000000023'), 1, 'Termin ist noch da');

select * from finish();
rollback;
