-- Inventur (29.12.2026). Von Hand gerechnet:
--   Sauce 5 × 2 kg: gezählt 2 + 1 = 3 → 2 fehlen. Der älteste (A) ist gescannt, also gehen die nächsten zwei (B, C). Wert 6 kg × CHF 5 = 30
--   Suppe 2 × 1 l: gezählt 4, ein ausgebuchter Beutel gescannt → 1 zurück, 1 ohne Etikett. Danach 3 im Lager
--   Gratin 1 × 1 kg: nicht gezählt → bleibt. Butter 3 × 1 kg, 1 abgelaufen: gezählt 3 → 2 kg, abgelaufener entsorgt
--   Rolle 2 × 300 kg statt 0.3 kg: korrigiert, gezählt 2 → 0.6 kg
--   Jus 2 × 1 l, üblicher Ort A: nur in B 1 gezählt → unvollständig, bleibt
--   Zukauf: Öl 3 × 5 + 1.2 = 16.2 l × CHF 4.50 = 72.90; Mehl 2.5 Sack ohne Artikel → kein Preis
begin;
select plan(33);

insert into auth.users (id) values ('00000000-0000-4000-b230-000000000001'), ('00000000-0000-4000-b230-000000000002');
insert into app_admin (user_id) values ('00000000-0000-4000-b230-000000000001');
update inventur set verworfen_am = now() where gebucht_am is null and verworfen_am is null;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-b230-000000000003', 'Test Kollektion Inventur');
insert into kuehlstelle (id, name, art, grenze_max, reihenfolge) values
  ('00000000-0000-4000-b230-000000000011', 'Test Ort A', 'tk', -18, 9001), ('00000000-0000-4000-b230-000000000012', 'Test Ort B', 'tk', -18, 9002);
insert into artikel (id, name, einheit, gebinde_g) values
  ('00000000-0000-4000-b230-000000000041', 'Test Öl', 'l', 1000), ('00000000-0000-4000-b230-000000000042', 'Test Tomate', 'kg', 1000);
insert into artikel_preis (artikel_id, gueltig_ab, preis_pro_einheit) values
  ('00000000-0000-4000-b230-000000000041', '2026-01-01', 4.5), ('00000000-0000-4000-b230-000000000042', '2026-01-01', 10);
-- 500 g Tomate zu CHF 10/kg ergeben 1000 g Sauce: CHF 5 pro kg
insert into rezept (id, slug, name, typ, ergibt_g) values ('00000000-0000-4000-b230-000000000051', 'test-inventur-sauce', 'Test Inventur Sauce', 'komponente', 1000);
insert into zutatengruppe (id, rezept_id, reihenfolge) values ('00000000-0000-4000-b230-000000000052', '00000000-0000-4000-b230-000000000051', 1);
insert into zutat (gruppe_id, artikel_id, bezeichnung, menge_g, reihenfolge) values
  ('00000000-0000-4000-b230-000000000052', '00000000-0000-4000-b230-000000000042', 'Test Tomate', 500, 1);
insert into produkt (id, nr, name, kategorie)
  select ('00000000-0000-4000-b230-00000000010' || n)::uuid, 99960 + n, name, 'Test'
  from (values (1, 'Test Inventur Sauce'), (2, 'Test Inventur Suppe'), (3, 'Test Inventur Gratin'), (4, 'Test Inventur Butter'), (5, 'Test Inventur Rolle'), (6, 'Test Inventur Jus')) x(n, name);
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produkt_id, rezept_id)
  select ('00000000-0000-4000-b230-00000000020' || n)::uuid, '00000000-0000-4000-b230-000000000003', 'Test', n, 'Test Inventur ' || n,
         ('00000000-0000-4000-b230-00000000010' || n)::uuid, case when n = 1 then '00000000-0000-4000-b230-000000000051'::uuid end
  from generate_series(1, 6) n;
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis)
  select ('00000000-0000-4000-b230-0000000003' || nr)::uuid, ('00000000-0000-4000-b230-00000000010' || n)::uuid, ('00000000-0000-4000-b230-00000000020' || n)::uuid, von, 30, bis
  from (values ('11', 1, date '2026-01-01', date '2090-01-01'), ('12', 1, '2026-01-02', '2090-02-01'), ('13', 1, '2026-01-03', '2090-03-01'),
               ('21', 2, '2026-01-01', '2090-01-01'), ('31', 3, '2026-01-01', '2090-01-01'),
               ('41', 4, '2026-01-01', '2090-01-01'), ('42', 4, '2025-01-01', '2025-02-01'), ('51', 5, '2026-01-01', '2090-01-01'), ('61', 6, '2025-01-01', '2025-02-01')) x(nr, n, von, bis);
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit, zustand)
  select ('00000000-0000-4000-b230-0000000003' || nr)::uuid, serie, lauf, menge, einheit, zustand
  from (values ('11', 'TESTNVA2', 1, 2, 'kg', 'im_lager'), ('11', 'TESTNVB2', 2, 2, 'kg', 'im_lager'), ('12', 'TESTNVC2', 1, 2, 'kg', 'im_lager'),
               ('13', 'TESTNVD2', 1, 2, 'kg', 'im_lager'), ('13', 'TESTNVE2', 2, 2, 'kg', 'im_lager'),
               ('21', 'TESTNVF2', 1, 1, 'l', 'im_lager'), ('21', 'TESTNVG2', 2, 1, 'l', 'im_lager'), ('21', 'TESTNVH2', 3, 1, 'l', 'verbraucht'), ('21', 'TESTNVJ2', 4, 1, 'l', 'in_kiste'),
               ('31', 'TESTNVK2', 1, 1, 'kg', 'im_lager'),
               ('41', 'TESTNVM2', 1, 1, 'kg', 'im_lager'), ('41', 'TESTNVN2', 2, 1, 'kg', 'im_lager'), ('42', 'TESTNVP2', 1, 1, 'kg', 'im_lager'),
               ('51', 'TESTNVQ2', 1, 300, 'kg', 'im_lager'), ('51', 'TESTNVR2', 2, 300, 'kg', 'im_lager'), ('61', 'TESTNVS2', 1, 1, 'l', 'im_lager'), ('61', 'TESTNVT2', 2, 1, 'l', 'im_lager')) x(nr, serie, lauf, menge, einheit, zustand);

create function pg_temp.p(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-4000-b230-00000000010' || n)::uuid $$;
create function pg_temp.ort(b text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-b230-0000000000' || case b when 'A' then '11' else '12' end)::uuid $$;
create function pg_temp.inv() returns uuid language sql stable as $$ select id from inventur where gebucht_am is null and verworfen_am is null $$;
create function pg_temp.lager(n integer) returns text language sql as $$
  select coalesce(string_agg(right(e.seriennummer, 2), ',' order by e.seriennummer), '') from lagereinheit e join charge c on c.id = e.charge_id where c.produkt_id = pg_temp.p(n) and e.zustand = 'im_lager' $$;
create function pg_temp.st(n integer) returns text language sql as $$
  select status || '/' || soll || '/' || coalesce(gezaehlt::text, '-') || '/' || coalesce(fehlt::text, '-') || '/' || coalesce(ohne_etikett::text, '-') from inventur_beutel_stand where produkt_id = pg_temp.p(n) $$;

select throws_ok($$select inventur_starten('2026-12-31')$$, '42501', null, 'Ohne Anmeldung nicht erlaubt');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b230-000000000002","role":"authenticated"}', true);
select lives_ok($$select inventur_starten('2026-12-31')$$, 'Starten dürfen alle Angemeldeten');
select is(inventur_starten('2027-01-05'), pg_temp.inv(), 'Eine zweite Inventur gibt es nicht: alle zählen in der offenen');

select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('A'), pg_temp.p(1), 'kg', 2, 5, null, now() - interval '2 minutes');
select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('A'), pg_temp.p(1), 'kg', 2, 2, null, now() - interval '1 minute');
select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('A'), pg_temp.p(1), 'kg', 2, 9, null, now() - interval '3 minutes');
select is(pg_temp.st(1), 'weniger/5/2/3/0', 'Die spätere Zählung gilt, eine verspätet gesendete ältere nicht');
select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('B'), pg_temp.p(1), 'kg', 2, 1);
select is(pg_temp.st(1), 'weniger/5/3/2/0', 'Zwei Orte zählen zusammen');
select is((select lagerort_id from produkt where id = pg_temp.p(1)), pg_temp.ort('A'), 'Der erste Ort wird Lagerort des Produkts');
select is(inventur_beutel_scannen(pg_temp.inv(), 'testnva2') ->> 'ergebnis', 'sicher', 'Beutel im Bestand: sicher da');
select is(inventur_beutel_scannen(pg_temp.inv(), 'TESTNVA2') ->> 'ergebnis', 'schon_gescannt', 'Zweimal gescannt zählt einmal');
select is(inventur_beutel_scannen(pg_temp.inv(), 'TESTNVJ2') ->> 'ergebnis', 'in_kiste', 'Beutel in einer Kiste zählt nicht zum Lager');

select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('A'), pg_temp.p(2), 'l', 1, 4);
select is(pg_temp.st(2), 'mehr/2/4/0/2', 'Zwei mehr als im Bestand');
select is(inventur_beutel_scannen(pg_temp.inv(), 'TESTNVH2') ->> 'ergebnis', 'gefunden', 'Ausgebuchter Beutel: wieder gefunden');
select is(pg_temp.st(2), 'mehr/2/4/0/1', 'Davon einer ohne Etikett');
select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('A'), pg_temp.p(4), 'kg', 1, 3);
select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('A'), pg_temp.p(5), 'kg', 300, 2);
select is((select groesse_pruefen from inventur_beutel_stand where produkt_id = pg_temp.p(5)), true, '300 kg pro Beutel fallen auf');
update produkt set lagerort_id = pg_temp.ort('A') where id = pg_temp.p(6);
select inventur_zaehlen(pg_temp.inv(), pg_temp.ort('B'), pg_temp.p(6), 'l', 1, 1);
select is(pg_temp.st(6), 'unvollstaendig/2/1/-/0', 'Üblicher Lagerort nicht gezählt: keine Fehlmenge');
select is(pg_temp.st(3), 'nicht_gezaehlt/1/-/-/-', 'Gratin nicht gezählt');

select inventur_zukauf_zaehlen('00000000-0000-4000-b230-000000000901', pg_temp.inv(), pg_temp.ort('A'), '00000000-0000-4000-b230-000000000041', null, null, 3, 5);
select inventur_zukauf_zaehlen('00000000-0000-4000-b230-000000000901', pg_temp.inv(), pg_temp.ort('A'), '00000000-0000-4000-b230-000000000041', null, null, 3, 5);
select inventur_zukauf_zaehlen('00000000-0000-4000-b230-000000000902', pg_temp.inv(), pg_temp.ort('B'), '00000000-0000-4000-b230-000000000041', null, null, 1.2);
select inventur_zukauf_zaehlen('00000000-0000-4000-b230-000000000903', pg_temp.inv(), pg_temp.ort('B'), null, 'Test Mehl', 'Sack', 2.5);

select throws_ok($$select inventur_buchen(pg_temp.inv())$$, '42501', null, 'Buchen darf nur ein Admin');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-b230-000000000001","role":"authenticated"}', true);
select is(inventur_groesse_korrigieren(pg_temp.inv(), pg_temp.p(5), 'kg', 300, 0.3), 2, 'Beutelgewicht korrigiert, 2 Beutel');
select is(pg_temp.st(5), 'stimmt/2/2/0/0', 'Die Zählung geht mit der neuen Grösse mit');
select is((select trim_scale(menge) || '/' || trim_scale(preis) || '/' || trim_scale(wert) from inventur_liste where bezeichnung = 'Test Öl'), '16.2/4.5/72.9', 'Öl: 3 × 5 + 1.2 l zu CHF 4.50, doppelt gesendet zählt einmal');
select is((select orte from inventur_liste where bezeichnung = 'Test Öl'), 'Test Ort A: 15, Test Ort B: 1.2', 'Öl: Menge pro Ort');
select is((select herleitung from inventur_liste where bezeichnung = 'Test Öl'), '16.2 l × CHF 4.50', 'Öl: Herleitung ohne Herkunft in Klammern');

create temp table ergebnis on commit drop as select pg_temp.inv() as id, inventur_buchen(pg_temp.inv()) as a;
select is((select a from ergebnis), '{"zurueck": 1, "fehlt": 2, "abgelaufen": 1, "ohne_etikett": 1}'::jsonb, 'Buchen meldet, was sich geändert hat');
select is(pg_temp.lager(1), 'A2,D2,E2', 'Sauce: gescannter ältester bleibt, die zwei nächstältesten sind weg');
select is(pg_temp.lager(2), 'F2,G2,H2', 'Suppe: gefundener Beutel ist zurück');
select is(pg_temp.lager(3), 'K2', 'Nicht Gezähltes bleibt');
select is(pg_temp.lager(6), 'S2,T2', 'Unvollständig Gezähltes bleibt ganz im Lager');
select is(pg_temp.lager(4), 'M2,N2', 'Abgelaufener Beutel ist entsorgt');
select is((select trim_scale(menge) || '/' || trim_scale(wert) from inventur_position where inventur_id = (select id from ergebnis) and produkt_id = pg_temp.p(1)), '6/30', 'Sauce: 6 kg zu CHF 5');
select is((select trim_scale(menge)::text from inventur_position where inventur_id = (select id from ergebnis) and produkt_id = pg_temp.p(4)), '2', 'Butter: ohne den abgelaufenen');
select is((select menge || '/' || coalesce(wert::text, 'offen') from inventur_position where inventur_id = (select id from ergebnis) and bezeichnung = 'Test Mehl'), '2.5/offen', 'Ohne Preis bleibt der Wert offen');
select is((select positionen || '/' || gezaehlt || '/' || ohne_preis || '/' || wert from inventur_summe where inventur_id = (select id from ergebnis) and art = 'zukauf'), '2/2/1/72.90', 'Summe Zukauf: Öl CHF 72.90, Mehl ohne Preis');
select throws_ok(format('select inventur_buchen(%L)', (select id from ergebnis)), '23514', null, 'Zweimal buchen geht nicht');
select throws_ok(format('select inventur_zaehlen(%L, pg_temp.ort(''A''), pg_temp.p(1), ''kg'', 2, 1)', (select id from ergebnis)), '23514', null, 'Nach dem Buchen wird nicht mehr gezählt');

select * from finish();
rollback;
