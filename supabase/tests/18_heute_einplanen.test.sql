-- «Produkt einplanen» auf «Heute» (25.12.2026): neues Produkt anlegen und ans Lager einplanen, gleicher Name nimmt das bestehende.
-- Testdaten: «Test Fond» in «Test Basis». Von Hand: «  test  FOND » 150 l → bestehendes Produkt, keine neue Komponente.
-- «Test Neue Suppe» 150 l am 04.03.2030 → eine Komponente mehr, mit Produkt, eine Zeile auf der Tagesliste dieses Tages.
-- Menge 0 → Fehler, und auch die Komponente ist nicht angelegt. Ohne Planer-Recht → Fehler.
begin;
select plan(8);

insert into auth.users (id) values ('00000000-0000-4000-e800-0000000000ff'), ('00000000-0000-4000-e800-0000000000fe');
insert into app_planer (user_id) values ('00000000-0000-4000-e800-0000000000ff');
insert into app_kueche (user_id) values ('00000000-0000-4000-e800-0000000000fe');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e800-0000000000ff","role":"authenticated"}', true);
insert into kategorie (code, reihenfolge) values ('Test Basis', 9996);
insert into kollektion (id, name) values ('00000000-0000-4000-e800-000000000001', 'Test Kollektion Einplanen');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name) values
  ('00000000-0000-4000-e800-000000000011', '00000000-0000-4000-e800-000000000001', 'Test Basis', 1, 'Test Fond');
create temp table vorher on commit drop as select count(*) as n from komponente;

create temp table alt on commit drop as select lagerproduktion_neues_produkt('  test  FOND ', 'Test Basis', 150, 'l', '2030-03-04') as id;
select is((select komponente_id from lagerproduktion where id = (select id from alt)), '00000000-0000-4000-e800-000000000011'::uuid, 'Gleicher Name: bestehendes Produkt eingeplant');
select is((select count(*) from komponente), (select n from vorher), 'Dabei keine Komponente angelegt');

create temp table neu on commit drop as select lagerproduktion_neues_produkt('Test Neue Suppe', 'Test Basis', 150, 'l', '2030-03-04', ' ') as id;
select is((select count(*) from komponente), (select n + 1 from vorher), 'Neues Produkt: eine Komponente mehr');
select ok((select k.produkt_id is not null and l.menge = 150 and l.einheit = 'l' and l.tag = '2030-03-04' and l.bemerkung is null
           from lagerproduktion l join komponente k on k.id = l.komponente_id where l.id = (select id from neu)), 'Mit Produkt, Menge, Einheit und Tag');
select is((select count(*) from tagesliste('2030-03-04') where schluessel = 'lagerproduktion|' || (select id from neu)), 1::bigint, 'Steht an diesem Tag auf «Heute»');

select throws_ok($$select lagerproduktion_neues_produkt('Test Halbes', 'Test Basis', 0, 'l', '2030-03-04')$$, '23514', null, 'Menge 0 geht nicht');
select is((select count(*) from komponente where name = 'Test Halbes'), 0::bigint, 'Dann bleibt auch kein Produkt stehen');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e800-0000000000fe","role":"authenticated"}', true);
select throws_ok($$select lagerproduktion_neues_produkt('Test Küche', 'Test Basis', 1, 'kg', '2030-03-04')$$, '42501', null, 'Stufe Küche legt keine Produkte an');

select * from finish();
rollback;
