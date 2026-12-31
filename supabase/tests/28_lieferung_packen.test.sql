-- Neuer Ablauf beim Packen: Lieferung, Vorrats-Etikett, Kiste, Palette oder direkt auf Rollwagen, Empfang (31.12.2026).
-- Mi 06.03.2030 in Teststadt, zwei Anlässe: Mittag 100 Gäste, Abend 50 Gäste → eine Lieferung für 150 Gäste.
--   Fleisch   105 g →  15.75 kg (10.5 + 5.25), Lager 9 × 2 kg → 8 Beutel = 16 kg (mit 7 fehlten 1.75 kg, mehr als 10 %)
--   Eis (TK)   20 g →   3 kg (2 + 1),  Lager 2 × 1 kg          → 2 Beutel, 1 kg fehlt
--   Brötchen  1 Stk → 150 Stk (100 + 50), Zukauf, 50 g pro Stück → 7.5 kg
-- Gewicht: IFCO 2 kg. Kiste Fleisch 16 + 2 = 18, Brötchen 7.5 + 2 = 9.5, Eis 2 + 2 = 4 → 31.5 kg, davon TK 4 kg.
-- Do 07.03.2030, ohne Kisten, 22 Gäste: Fleisch 2.31 kg, mit 1 Beutel fehlten 0.31 kg (mehr als 10 % = 0.231) → 2 Beutel.
--   20 Gäste: Fleisch 2.1 kg, mit 1 Beutel fehlen 0.1 kg (höchstens 10 % = 0.21) → 1 Beutel, Warnung.
--   1 Beutel (2 kg) und 20 Brötchen (1 kg) auf den Rollwagen (30 kg) → 33 kg.
begin;
select plan(54);

insert into auth.users (id) values ('00000000-0000-4000-9800-000000000001');
update gebinde set aktiv = false;
insert into gebinde (id, name, art, tara_g) values
  ('00000000-0000-4000-9800-000000000011', 'Test IFCO', 'ifco', 2000),
  ('00000000-0000-4000-9800-000000000012', 'Test Palette', 'palette', null),
  ('00000000-0000-4000-9800-000000000013', 'Test Rollwagen', 'rollwagen', 30000);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-9800-000000000002', 'Test Kollektion Lieferung');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-9800-000000000031', 99841, 'Test Fleisch', 'Test'),
  ('00000000-0000-4000-9800-000000000032', 99842, 'Test Eis', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tk, lager_tage, produkt_id, cf_stufe, stueck_g) values
  ('00000000-0000-4000-9800-000000000021', '00000000-0000-4000-9800-000000000002', 'Test', 1, 'Test Fleisch', array['SV'], true, false, 21, '00000000-0000-4000-9800-000000000031', null, null),
  ('00000000-0000-4000-9800-000000000022', '00000000-0000-4000-9800-000000000002', 'Test', 2, 'Test Eis', array['SV'], false, true, 21, '00000000-0000-4000-9800-000000000032', null, null),
  ('00000000-0000-4000-9800-000000000023', '00000000-0000-4000-9800-000000000002', 'Test', 3, 'Test Brötchen', '{}', false, false, null, null, 5, 50);
insert into anlass (id, name, status, produktion, vorlauf_tage, ort) values
  ('00000000-0000-4000-9800-000000000101', 'Test Mittag', 'bestaetigt', 'anlass', 1, 'Teststadt'),
  ('00000000-0000-4000-9800-000000000102', 'Test Abend', 'bestaetigt', 'anlass', 1, 'teststadt '),
  ('00000000-0000-4000-9800-000000000103', 'Test Klein', 'bestaetigt', 'anlass', 1, null);
insert into menuelinie (id, anlass_id, name, reihenfolge)
  select ('00000000-0000-4000-9800-00000000020' || n)::uuid, ('00000000-0000-4000-9800-00000000010' || n)::uuid, 'Menü', 1 from generate_series(1, 3) n;
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-9800-000000000301', '00000000-0000-4000-9800-000000000101', '00000000-0000-4000-9800-000000000201', 'Mittag', '2030-03-06', 100, 1),
  ('00000000-0000-4000-9800-000000000302', '00000000-0000-4000-9800-000000000102', '00000000-0000-4000-9800-000000000202', 'Abend', '2030-03-06', 50, 2),
  ('00000000-0000-4000-9800-000000000303', '00000000-0000-4000-9800-000000000103', '00000000-0000-4000-9800-000000000203', 'Klein', '2030-03-07', 22, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge)
  select ('00000000-0000-4000-9800-00000000040' || n)::uuid, ('00000000-0000-4000-9800-00000000020' || n)::uuid, 'Hauptgang', 'Test Teller', 1, 1 from generate_series(1, 3) n;
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select ('00000000-0000-4000-9800-00000000040' || n)::uuid, k.id, k.name, k.m, k.e, k.r
  from generate_series(1, 3) n
  join (values ('00000000-0000-4000-9800-000000000021'::uuid, 'Test Fleisch', 105, 'g', 1), ('00000000-0000-4000-9800-000000000022', 'Test Eis', 20, 'g', 2),
               ('00000000-0000-4000-9800-000000000023', 'Test Brötchen', 1, 'Stk', 3)) k(id, name, m, e, r) on n < 3 or k.r <> 2;
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-9800-000000000501', '00000000-0000-4000-9800-000000000031', '00000000-0000-4000-9800-000000000021', '2030-03-01', 21, '2030-03-22'),
  ('00000000-0000-4000-9800-000000000502', '00000000-0000-4000-9800-000000000031', '00000000-0000-4000-9800-000000000021', '2030-02-20', 21, '2030-03-13'),
  ('00000000-0000-4000-9800-000000000503', '00000000-0000-4000-9800-000000000032', '00000000-0000-4000-9800-000000000022', '2030-03-01', 21, '2030-03-22');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit)
  select '00000000-0000-4000-9800-000000000501'::uuid, 'TESTKA' || chr(64 + n) || '2', n, 2, 'kg' from generate_series(1, 7) n
  union all select '00000000-0000-4000-9800-000000000502', 'TESTKB' || chr(64 + n) || '2', n, 2, 'kg' from generate_series(1, 2) n
  union all select '00000000-0000-4000-9800-000000000503', 'TESTKC' || chr(64 + n) || '2', n, 1, 'kg' from generate_series(1, 2) n;
-- Aus dem bisherigen Ablauf: ein leerer, vorbereiteter Rollwagen.
select kiste_anlegen_intern('00000000-0000-4000-9800-000000000302', '00000000-0000-4000-9800-000000000013', null);

create temp table t (k text primary key, id uuid) on commit drop;
grant select on t to anon;
create function pg_temp.id(text) returns uuid language sql as 'select id from t where k = $1';
create function pg_temp.verteilt(uuid) returns text language sql as $$
  select string_agg(s.name || ' ' || trim_scale(g.menge) || ' ' || g.einheit, ', ' order by s.datum, s.reihenfolge)
  from gepackt_pro_service g join service s on s.id = g.service_id where g.produkt_id = $1 and s.id::text like '%-9800-%'
$$;

-- Gesperrt (kein Recht) oder leer (Row Level Security), beides ist richtig.
create function pg_temp.sichtbar() returns int language plpgsql as $$
declare t text; n int; total int := 0;
begin
  foreach t in array array['kiste', 'lieferung', 'kiste_zukauf', 'kistenetikett', 'empfang_meldung', 'lieferung_kiste', 'lieferung_inhalt', 'empfang_offen'] loop
    begin execute format('select count(*) from public.%I', t) into n; total := total + n; exception when insufficient_privilege then null; end;
  end loop;
  return total;
end $$;

select throws_ok($$select lieferung_oeffnen(array['00000000-0000-4000-9800-000000000301'::uuid])$$, '42501', null, 'Ohne Anmeldung nicht erlaubt');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-9800-000000000001"}', true);

-- Lieferung
select results_eq($$select ort, services from lieferung_auswahl where '00000000-0000-4000-9800-000000000301' = any (service_ids)$$,
  $$values ('Teststadt', array['Mittag', 'Abend'])$$, 'Vorschlag: gleicher Tag, gleicher Ort = eine Lieferung, auch über zwei Anlässe');
insert into t select 'l', lieferung_oeffnen((select service_ids from lieferung_auswahl where '00000000-0000-4000-9800-000000000301' = any (service_ids)));
select is(lieferung_oeffnen(array['00000000-0000-4000-9800-000000000302'::uuid]), pg_temp.id('l'), 'Nochmals öffnen: gleiche Lieferung');
select is((select count(*)::int from kiste where service_id = '00000000-0000-4000-9800-000000000302' and zustand <> 'aufgeloest'), 0, 'Leerer Rollwagen aus dem alten Ablauf fällt weg');
select results_eq($$select name, soll, ist, beutel_noetig, lager_fehlt, tk from lieferung_positionen(pg_temp.id('l')) order by name$$,
  $$values ('Test Brötchen', 150::numeric, 0::numeric, null::int, null::numeric, false), ('Test Eis', 3, 0, 2, 1, true), ('Test Fleisch', 15.75, 0, 8, 0, false)$$, 'Bedarf über beide Services, nötige Beutel');

-- Etiketten auf Vorrat: ein Auftrag pro Stapel
select is(kistenetiketten_drucken('gekuehlt', 2) ->> 'farbe', 'gruen', 'Zwei gekühlte Etiketten');
select is(kistenetiketten_drucken('tk', 1) ->> 'farbe', 'gruen', 'Ein TK-Etikett');
select is((select array_agg(regexp_count(zpl, '\^XA')) from (select zpl from druckauftrag where vorrat_anzahl is not null order by vorrat_anzahl desc) z), array[2, 1], 'Ein Auftrag mit einem Etikett pro Kiste');
create temp table e on commit drop as select nummer, code, lagerung, row_number() over (order by nummer) as r from kistenetikett;
select ok((select zpl_kistenetikett(nummer) from e where r = 3) like '%^FDTK^FS%', 'TK steht auf dem TK-Etikett');

-- Kiste 1: Fleisch
select is(lieferung_kiste_scannen(pg_temp.id('l'), 'K-AAAAAA') ->> 'ergebnis', 'unbekannt', 'Fremder Code');
insert into t select 'k1', (lieferung_kiste_scannen(pg_temp.id('l'), 'https://gamma.atoll-os.com/e/?k=' || code) ->> 'kiste_id')::uuid from e where r = 1;
select is((select k.code || k.laufnummer from kiste k where k.id = pg_temp.id('k1')), (select code || nummer from e where r = 1), 'Kiste trägt Code und Nummer des Etiketts');
select is(lieferung_packen(pg_temp.id('k1'), 'b:00000000-0000-4000-9800-000000000031:kg', 6) ->> 'beutel', '6', 'Sechs Beutel');
select is(pg_temp.verteilt('00000000-0000-4000-9800-000000000031'), 'Mittag 10.5 kg, Abend 1.5 kg', '12 kg: zuerst der frühere Service');
select is(lieferung_packen(pg_temp.id('k1'), 'b:00000000-0000-4000-9800-000000000031:kg', 1) ->> 'beutel', '1', 'Auf einen Beutel zurück');
select is((select string_agg(seriennummer, ',') from lagereinheit where kiste_id = pg_temp.id('k1')), 'TESTKBA2', 'Der älteste bleibt in der Kiste');
select is(lieferung_packen(pg_temp.id('k1'), 'b:00000000-0000-4000-9800-000000000031:kg') ->> 'beutel', '8', 'Ohne Zahl: was noch fehlt');
select is(lieferung_packen(pg_temp.id('k1'), 'b:00000000-0000-4000-9800-000000000031:kg') ->> 'beutel', '8', 'Doppelter Tipp bucht nichts');
select is(pg_temp.verteilt('00000000-0000-4000-9800-000000000031'), 'Mittag 10.5 kg, Abend 5.5 kg', '16 kg: der letzte Service nimmt den Rest');
select is((select count(*)::int from packliste where produkt_id = '00000000-0000-4000-9800-000000000031' and status = 'erreicht'), 2, 'Packliste beider Services erreicht');
select is((select gesamt_kg from lieferung_kiste where kiste_id = pg_temp.id('k1')), 18.000, '16 kg + 2 kg Kiste');
select is(lieferung_kiste_voll(pg_temp.id('k1')) ->> 'ergebnis', 'traeger_fehlt', 'Voll, aber noch keine Palette');

-- Kiste 2: Zukauf, Nummer von Hand
insert into t select 'k2', (lieferung_kiste_scannen(pg_temp.id('l'), nummer::text) ->> 'kiste_id')::uuid from e where r = 2;
select is(lieferung_packen(pg_temp.id('k2'), 'a:00000000-0000-4000-9800-000000000023:Stk') ->> 'menge', '150', 'Zukauf: Menge aus dem Bedarf');
select is((select gesamt_kg from lieferung_kiste where kiste_id = pg_temp.id('k2')), 9.500, '150 × 50 g + 2 kg Kiste');
select results_eq($$select menge, erledigt from zukauf_pro_service where lieferung_id = pg_temp.id('l') order by menge desc$$, $$values (100::numeric, true), (50, true)$$, 'Zukauf auf beide Services verteilt');
select is((select count(*)::int from packliste_position where komponente_id = '00000000-0000-4000-9800-000000000023' and service_id in ('00000000-0000-4000-9800-000000000301', '00000000-0000-4000-9800-000000000302') and erledigt), 2, 'und auf beiden Packlisten erledigt');

-- Palette und TK-Kiste
insert into t select 'p', (lieferung_traeger_neu(pg_temp.id('l'), 'palette') ->> 'kiste_id')::uuid;
select is((select auf_traeger_id from kiste where id = pg_temp.id('k1')), pg_temp.id('p'), 'Die volle Kiste steht gleich darauf');
select is(lieferung_packen(pg_temp.id('p'), 'b:00000000-0000-4000-9800-000000000032:kg') ->> 'ergebnis', 'palette', 'Keine lose Ware auf die Palette');
select is(lieferung_packen(pg_temp.id('k2'), 'b:00000000-0000-4000-9800-000000000032:kg', 1) ->> 'farbe', 'gelb', 'Eis in gekühlter Kiste: nur ein Hinweis');
select is(lieferung_packen(pg_temp.id('k2'), 'b:00000000-0000-4000-9800-000000000032:kg', 0) ->> 'farbe', 'gruen', 'wieder heraus');
insert into t select 'k3', (lieferung_kiste_scannen(pg_temp.id('l'), code) ->> 'kiste_id')::uuid from e where r = 3;
select is(lieferung_packen(pg_temp.id('k3'), 'b:00000000-0000-4000-9800-000000000032:kg') ->> 'beutel', '2', 'Eis: beide Beutel');
select is(lieferung_kiste_voll(pg_temp.id('k3')) ->> 'ergebnis', 'ok', 'Kiste 3 kommt auf die Palette');
select is(lieferung_kiste_voll(pg_temp.id('k2')) ->> 'ergebnis', 'ok', 'Kiste 2 auch');
select results_eq($$select kisten, gesamt_kg, tk_kg, gekuehlt_kg, tara_fehlt from lieferung_kiste where kiste_id = pg_temp.id('p')$$,
  $$values (3, 31.500, 4.000, 27.500, true)$$, 'Gesamtgewicht 18 + 9.5 + 4, Tara der Palette fehlt');
select is((select gesamt_kg from lieferung_summe where lieferung_id = pg_temp.id('l')), 31.500, 'Gesamtgewicht der Lieferung zählt Kisten auf der Palette nur einmal');
select is(lieferung_traeger_fertig(pg_temp.id('p')) ->> 'ergebnis', 'ok', 'Palette fertig');
select ok(zpl_kiste(pg_temp.id('p')) like '%31.5 kg + [Tara]%', 'Gewicht auf dem Etikett der Palette');
select is(lieferung_packen(pg_temp.id('k1'), 'b:00000000-0000-4000-9800-000000000031:kg', 1) ->> 'ergebnis', 'nicht_offen', 'Fertige Palette ist zu');

-- Direkt auf den Rollwagen, ohne Kisten
insert into t select 'l2', lieferung_oeffnen(array['00000000-0000-4000-9800-000000000303'::uuid]);
insert into t select 'r', (lieferung_traeger_neu(pg_temp.id('l2'), 'rollwagen') ->> 'kiste_id')::uuid;
-- Kleine Fehlmenge zulassen, sonst aufrunden (Lager wieder 3 Beutel Fleisch).
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit)
  select '00000000-0000-4000-9800-000000000501'::uuid, 'TESTKD' || chr(64 + n) || '2', 20 + n, 2, 'kg' from generate_series(1, 2) n;
select is((select beutel_noetig from lieferung_positionen(pg_temp.id('l2')) where name = 'Test Fleisch'), 2, '0.31 kg von 2.31 kg fehlten: aufrunden auf 2 Beutel');
update service set gaeste = 20 where id = '00000000-0000-4000-9800-000000000303';
select is((select beutel_noetig from lieferung_positionen(pg_temp.id('l2')) where name = 'Test Fleisch'), 1, '0.1 kg von 2.1 kg fehlen: 1 Beutel reicht');
-- Die Patisserie packt selbständig: hier gehören die Brötchen zu ihr.
update komponente set posten = 'Patisserie' where id = '00000000-0000-4000-9800-000000000023';
select is(lieferung_alles_packen(pg_temp.id('r'), false) ->> 'meldung', '1 Position auf den Rollwagen gebucht. Kleine Mengen fehlen: Test Fleisch 0.1 kg.', 'Küche: nur das Fleisch, mit Warnung');
select is((select status from lieferung_positionen(pg_temp.id('l2')) where name = 'Test Fleisch'), 'erreicht', 'Kleine Fehlmenge gilt als gepackt');
select is((select gesamt_kg from lieferung_kiste where kiste_id = pg_temp.id('r')), 32.000, 'Brötchen bleiben offen: 2 + 30 kg');
select is(lieferung_alles_packen(pg_temp.id('r'), true) ->> 'meldung', '1 Position auf den Rollwagen gebucht.', 'Patisserie: nur ihre Brötchen');
select is((select gesamt_kg from lieferung_kiste where kiste_id = pg_temp.id('r')), 33.000, '2 + 1 + 30 kg');
select is(lieferung_kiste_scannen(pg_temp.id('l2'), (select code from e where r = 1)) ->> 'ergebnis', 'andere_lieferung', 'Kiste 1 ist noch unterwegs');

-- Empfang ohne Anmeldung
create temp table tok on commit drop as select empfang_token as p from kiste where id = pg_temp.id('p');
create temp table kode on commit drop as select code from e where r = 2;
grant select on tok, kode to anon;
grant execute on function pg_temp.sichtbar() to anon;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is(pg_temp.sichtbar(), 0, 'Ohne Anmeldung keine einzige Zeile aus den Tabellen und Views');
select is(empfang_lesen('00000000000000000000000000000000'), null, 'Falscher Schlüssel: nichts');
select is(jsonb_array_length(empfang_lesen((select p from tok)) -> 'kisten'), 3, 'Drei Kisten auf der Palette');
select is(jsonb_path_query_array(empfang_melden((select p from tok), array(select code from kode), '{}', 'Test'), '$.kisten[*] ? (@.fehlt == true).titel') ->> 0 is not null, true, 'Kiste 2 fehlt');
reset role;
select is((select inhalt from empfang_offen where datum = '2030-03-06'), 'Test Brötchen 150 Stk', 'Meldung mit Inhalt für die Küche');
select is((select string_agg(zustand, ',' order by laufnummer) from kiste where auf_traeger_id = pg_temp.id('p')), 'angekommen,verladen,angekommen', 'Vorhandene Kisten sind angekommen');
select is(jsonb_array_length(empfang_melden((select p from tok)) -> 'kisten'), 3, 'Doch noch gefunden');
select is((select count(*)::int from empfang_offen where datum = '2030-03-06'), 0, 'Meldung ist weg');

-- Zurückgekommen: das Etikett gilt wieder, die alte Kiste behält ihren Inhalt
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-9800-000000000001"}', true);
select is(lieferung_kiste_scannen(pg_temp.id('l2'), (select code from e where r = 1)) ->> 'neu', 'true', 'Etikett ist nach dem Empfang wieder brauchbar');

select * from finish();
rollback;
