-- Produkt auf «Heute» als dringend markieren (27.12.2026).
-- Testdaten: zwei Lagerproduktionen am 04.03.2030 (A, B), eine am 11.03.2030 (C), eine von
-- gestern (D, also heute überfällig). Markiert: A, C und D.
-- Erwartet: Plan vom 04.03. nennt A und D (B nicht markiert, C nicht auf dieser Liste; D ist schon heute
-- überfällig und steht darum auch auf den Listen kommender Tage). Plan von heute nennt D. Planer markiert und entfernt; Stufe Küche sieht die Markierung, darf aber nicht markieren.
begin;
select plan(6);

insert into auth.users (id) values ('00000000-0000-4000-e900-0000000000ff'), ('00000000-0000-4000-e900-0000000000fe');
insert into app_planer (user_id) values ('00000000-0000-4000-e900-0000000000ff');
insert into app_kueche (user_id) values ('00000000-0000-4000-e900-0000000000fe');
insert into kategorie (code, reihenfolge) values ('Test Dringend', 9995);
insert into kollektion (id, name) values ('00000000-0000-4000-e900-000000000001', 'Test Kollektion Dringend');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name) values
  ('00000000-0000-4000-e900-000000000011', '00000000-0000-4000-e900-000000000001', 'Test Dringend', 1, 'Test Dringend A'),
  ('00000000-0000-4000-e900-000000000012', '00000000-0000-4000-e900-000000000001', 'Test Dringend', 2, 'Test Dringend B'),
  ('00000000-0000-4000-e900-000000000013', '00000000-0000-4000-e900-000000000001', 'Test Dringend', 3, 'Test Dringend C');
insert into lagerproduktion (id, komponente_id, menge, einheit, tag) values
  ('00000000-0000-4000-e900-000000000021', '00000000-0000-4000-e900-000000000011', 5, 'kg', '2030-03-04'),
  ('00000000-0000-4000-e900-000000000022', '00000000-0000-4000-e900-000000000012', 5, 'kg', '2030-03-04'),
  ('00000000-0000-4000-e900-000000000023', '00000000-0000-4000-e900-000000000013', 5, 'kg', '2030-03-11'),
  ('00000000-0000-4000-e900-000000000024', '00000000-0000-4000-e900-000000000012', 5, 'kg', (now() at time zone 'Europe/Zurich')::date - 1);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e900-0000000000ff","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into tagesliste_dringend (schluessel) values
  ('lagerproduktion|00000000-0000-4000-e900-000000000021'), ('lagerproduktion|00000000-0000-4000-e900-000000000023'),
  ('lagerproduktion|00000000-0000-4000-e900-000000000024')$$, 'Planer markiert');
select is(tagesplan('2030-03-04') -> 'dringend', '["lagerproduktion|00000000-0000-4000-e900-000000000021", "lagerproduktion|00000000-0000-4000-e900-000000000024"]'::jsonb, 'Plan vom 04.03.: A und das überfällige D');
select ok(tagesplan() -> 'dringend' ? 'lagerproduktion|00000000-0000-4000-e900-000000000024', 'Von gestern, heute überfällig: noch dringend');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e900-0000000000fe","role":"authenticated"}', true);
select is((select count(*) from tagesliste_dringend where schluessel like '%-e900-%'), 3::bigint, 'Küche sieht die Markierungen');
select throws_ok($$insert into tagesliste_dringend (schluessel) values ('lagerproduktion|00000000-0000-4000-e900-000000000022')$$, '42501', null, 'Küche markiert nicht');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e900-0000000000ff","role":"authenticated"}', true);
delete from tagesliste_dringend where schluessel = 'lagerproduktion|00000000-0000-4000-e900-000000000021';
select is(tagesplan('2030-03-04') -> 'dringend', '["lagerproduktion|00000000-0000-4000-e900-000000000024"]'::jsonb, 'Markierung von A entfernt, D bleibt');

select * from finish();
rollback;
