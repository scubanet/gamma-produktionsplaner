-- Anlass auf der Packliste abschliessen (26.12.2026). Daten relativ zu heute in Zürich, weil der Abschluss am Tag hängt.
--   Anlass A: 2 Services (gestern, heute). Service 1: Kiste 1 angekommen mit 2 Beuteln, Kiste 2 offen mit 1 Beutel.
--             Service 2: Kiste 3 offen mit 1 Beutel, Rollwagen leer.
--             Kiste 2 → Lager, Kiste 3 → verbraucht: 4 Kisten, 2 + 1 = 3 Beutel verbraucht, 1 zurück im Lager.
--   Anlass B: heute und morgen: der ganze Anlass noch nicht, der heutige Service schon.
begin;
select plan(17);

insert into auth.users (id) values ('00000000-0000-4000-a000-000000000001'), ('00000000-0000-4000-a000-000000000002');
insert into app_admin (user_id) values ('00000000-0000-4000-a000-000000000001');
create temp table t on commit drop as select (now() at time zone 'Europe/Zurich')::date as heute;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-a000-000000000002', 'Test Kollektion Abschluss');
insert into gebinde (id, name, art) values ('00000000-0000-4000-a000-000000000011', 'Test Abschluss IFCO', 'ifco');
insert into produkt (id, nr, name, kategorie) values ('00000000-0000-4000-a000-000000000031', 99951, 'Test Abschluss Sauce', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-a000-000000000021', '00000000-0000-4000-a000-000000000002', 'Test', 1, 'Test Abschluss Sauce', true, 21, '00000000-0000-4000-a000-000000000031');
insert into anlass (id, name, status, produktion, vorlauf_tage) values
  ('00000000-0000-4000-a000-000000000101', 'Test Abschluss A', 'bestaetigt', 'anlass', 1),
  ('00000000-0000-4000-a000-000000000102', 'Test Abschluss B', 'bestaetigt', 'wellen', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values
  ('00000000-0000-4000-a000-000000000201', '00000000-0000-4000-a000-000000000101', 'Menü', 1),
  ('00000000-0000-4000-a000-000000000202', '00000000-0000-4000-a000-000000000102', 'Menü', 1);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
select v.id::uuid, v.a::uuid, v.m::uuid, v.n, t.heute + v.tag, 10, v.r from t, (values
  ('00000000-0000-4000-a000-000000000301', '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000201', 'Tag 1', -1, 1),
  ('00000000-0000-4000-a000-000000000302', '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000201', 'Tag 2', 0, 2),
  ('00000000-0000-4000-a000-000000000303', '00000000-0000-4000-a000-000000000102', '00000000-0000-4000-a000-000000000202', 'Spiel 1', 0, 1),
  ('00000000-0000-4000-a000-000000000304', '00000000-0000-4000-a000-000000000102', '00000000-0000-4000-a000-000000000202', 'Spiel 2', 1, 2)) v(id, a, m, n, tag, r);
-- Von selbst angelegte Rollwagen weg, damit die Zahl der Kisten feststeht.
update kiste set zustand = 'aufgeloest' where service_id::text like '00000000-0000-4000-a000-%';
insert into kiste (id, service_id, gebinde_id, laufnummer, code, zustand) values
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000301', '00000000-0000-4000-a000-000000000011', 91, 'K-TESTA2', 'angekommen'),
  ('00000000-0000-4000-a000-000000000402', '00000000-0000-4000-a000-000000000301', '00000000-0000-4000-a000-000000000011', 92, 'K-TESTB2', 'offen'),
  ('00000000-0000-4000-a000-000000000403', '00000000-0000-4000-a000-000000000302', '00000000-0000-4000-a000-000000000011', 91, 'K-TESTC2', 'offen'),
  ('00000000-0000-4000-a000-000000000404', '00000000-0000-4000-a000-000000000302', '00000000-0000-4000-a000-000000000011', 92, 'K-TESTD2', 'offen');
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis)
select '00000000-0000-4000-a000-000000000501', '00000000-0000-4000-a000-000000000031', '00000000-0000-4000-a000-000000000021', heute - 2, 21, heute + 19 from t;
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit, zustand, kiste_id) values
  ('00000000-0000-4000-a000-000000000501', 'TESTHHA2', 1, 1, 'kg', 'in_kiste', '00000000-0000-4000-a000-000000000401'),
  ('00000000-0000-4000-a000-000000000501', 'TESTHHB2', 2, 1, 'kg', 'in_kiste', '00000000-0000-4000-a000-000000000401'),
  ('00000000-0000-4000-a000-000000000501', 'TESTHHC2', 3, 1, 'kg', 'in_kiste', '00000000-0000-4000-a000-000000000402'),
  ('00000000-0000-4000-a000-000000000501', 'TESTHHD2', 4, 1, 'kg', 'in_kiste', '00000000-0000-4000-a000-000000000403');

select throws_ok($$select anlass_abschliessen('00000000-0000-4000-a000-000000000101')$$, '42501', null, 'Ohne Anmeldung nicht erlaubt');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-a000-000000000002"}', true);
select throws_ok($$select anlass_abschliessen('00000000-0000-4000-a000-000000000101')$$, '42501', null, 'Nur Admin');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-a000-000000000001"}', true);

select throws_ok($$select anlass_abschliessen('00000000-0000-4000-a000-000000000101', '{"K-TESTB2": "lager"}')$$, '23514', null, 'Kiste 3 ohne Entscheid: nichts wird gebucht');
select is((select count(*)::int from lagereinheit where seriennummer like 'TESTHH%' and zustand = 'in_kiste'), 4, 'Nach dem Fehler sind alle 4 Beutel noch in der Kiste');
select is(anlass_abschliessen('00000000-0000-4000-a000-000000000101', '{"K-TESTB2": "lager", "K-TESTC2": "verbraucht"}'),
  '{"kisten": 4, "verbraucht": 3, "zurueck_im_lager": 1, "entsorgt": 0}'::jsonb, '4 Kisten, 2 + 1 verbraucht, 1 zurück');
select is((select status from anlass where id = '00000000-0000-4000-a000-000000000101'), 'durchgefuehrt', 'Der Anlass ist durchgeführt');
select ok((select durchgefuehrt_am is not null from anlass where id = '00000000-0000-4000-a000-000000000101'), 'Zeitpunkt gemerkt');
select is((select count(*)::int from kiste where service_id in ('00000000-0000-4000-a000-000000000301', '00000000-0000-4000-a000-000000000302') and zustand = 'abgeschlossen'), 4, 'Alle 4 Kisten abgeschlossen, auch die leere');
select is((select count(*)::int from service_auswahl where anlass_id = '00000000-0000-4000-a000-000000000101' and abgeschlossen_am is not null and kisten_offen = 0), 2, 'Scannen zeigt beide Services weiter für den Rückschub');

update anlass set status = 'bestaetigt' where id = '00000000-0000-4000-a000-000000000101';
select is((select count(*)::int from service where anlass_id = '00000000-0000-4000-a000-000000000101' and abgeschlossen_am is null), 2, 'Wieder geöffnet: beide Services sind wieder offen');

select throws_ok($$select anlass_abschliessen('00000000-0000-4000-a000-000000000102')$$, '23514', null, 'Letzter Tag ist morgen: noch nicht');
select throws_ok($$select service_abschliessen('00000000-0000-4000-a000-000000000304')$$, '23514', null, 'Das Spiel von morgen: noch nicht');
select lives_ok($$select service_abschliessen('00000000-0000-4000-a000-000000000303')$$, 'Das Spiel von heute geht');
select ok((select abgeschlossen_am is not null from service_auswahl where id = '00000000-0000-4000-a000-000000000303'), 'Spiel 1 ist abgeschlossen');
select is((select status from anlass where id = '00000000-0000-4000-a000-000000000102'), 'bestaetigt', 'Spiel 2 ist offen: der Anlass bleibt bestätigt');
update service set datum = (select heute from t) where id = '00000000-0000-4000-a000-000000000304';
select lives_ok($$select service_abschliessen('00000000-0000-4000-a000-000000000304')$$, 'Letztes Spiel abschliessen');
select is((select status from anlass where id = '00000000-0000-4000-a000-000000000102'), 'durchgefuehrt', 'Nach dem letzten Spiel ist der Anlass durchgeführt');

select * from finish();
rollback;
