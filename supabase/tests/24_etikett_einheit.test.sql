-- Einheit pro Druck wählen (30.12.2026). Teilmenge 5 kg geplant:
--   1 Beutel à 2 ohne Einheit      → 2 kg (Einheit der Teilmenge)
--   2 Beutel à 12 in Stk           → zweimal 12 Stk, gleiche Charge; Etikett (ZPL) zeigt «12 Stk»
--   1 Beutel à 1.5 in l            → 1.5 l; Etikett zeigt «1.50 l»
--   Summen: kg 2, Stk 24, l 1.5; Einheit «g» → Fehler
begin;
select plan(7);

insert into auth.users (id) values ('00000000-0000-4000-e240-0000000000ff');
insert into app_planer (user_id) values ('00000000-0000-4000-e240-0000000000ff');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e240-0000000000ff","role":"authenticated"}', true);
create temp table t on commit drop as select (now() at time zone 'Europe/Zurich')::date as h;

insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test Einh', 9994);
insert into kollektion (id, name) values ('00000000-0000-4000-e240-000000000001', 'Test Kollektion Einheit');
insert into produkt (id, nr, name, kategorie) values ('00000000-0000-4000-e240-000000000002', 99952, 'Test Preiselbeergel', 'Test Einh');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-e240-000000000011', '00000000-0000-4000-e240-000000000001', 'Test Einh', 1, 'Test Preiselbeergel', array['SV'], true, 21, '00000000-0000-4000-e240-000000000002');
insert into saison (id, name) values ('00000000-0000-4000-e240-000000000021', 'Test Saison Einheit');
insert into teilproduktion (id, komponente_id, saison_id, welle_nr, menge, einheit, produziert_am)
  select '00000000-0000-4000-e240-000000000041', '00000000-0000-4000-e240-000000000011', '00000000-0000-4000-e240-000000000021', 2, 5, 'kg', h - 10 from t;

create temp table e1 on commit drop as select etiketten_erstellen_teil('00000000-0000-4000-e240-000000000041', 1, 2) as r;
create temp table e2 on commit drop as select etiketten_erstellen_teil('00000000-0000-4000-e240-000000000041', 2, 12, p_einheit => 'Stk') as r;
create temp table e3 on commit drop as select etiketten_erstellen_teil('00000000-0000-4000-e240-000000000041', 1, 1.5, p_einheit => 'l') as r;
create temp table s on commit drop as select einheit, sum(menge) as menge from lagereinheit where teilproduktion_id = '00000000-0000-4000-e240-000000000041' group by einheit;
select is((select menge from s where einheit = 'kg'), 2::numeric, 'Ohne Einheit: die der Teilmenge');
select is((select menge from s where einheit = 'Stk'), 24::numeric, '2 × 12 Stück');
select is((select menge from s where einheit = 'l'), 1.5::numeric, '1 × 1.5 Liter');
select is((select r->>'charge_id' from e2), (select r->>'charge_id' from e1), 'Andere Einheit: gleiche Charge');
select ok((select zpl_beutel(id) like '%12 Stk%' from lagereinheit where seriennummer = (select r->'seriennummern'->>0 from e2)), 'Etikett zeigt 12 Stk');
select ok((select zpl_beutel(id) like '%1.50 l%' from lagereinheit where seriennummer = (select r->'seriennummern'->>0 from e3)), 'Etikett zeigt 1.50 l');
select throws_ok($$select etiketten_erstellen_teil('00000000-0000-4000-e240-000000000041', 1, 1, p_einheit => 'g')$$, '22023', null, 'Gramm geht nicht');

select * from finish();
rollback;
