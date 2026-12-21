-- Jede neue Komponente bekommt ein Produkt (21.12.2026).
-- Testdaten: eine Testkollektion, zwei Komponenten.
--   «Test Komponente ohne Produkt» (Kategorie «Test Produkt») → neues Produkt, Nummer = bisher höchste + 1, gleicher Name und Kategorie
--   «Test Komponente mit Produkt» mit produkt_id eines bestehenden Testprodukts → bleibt bei diesem, kein neues Produkt
-- Erwartet (von Hand): vorher n Produkte, nachher n + 2 (Testprodukt + 1 neues), keine Komponente ohne Produkt.
begin;
select plan(6);

create temp table vorher on commit drop as select count(*) as n, coalesce(max(nr), 0) as max_nr from produkt;

insert into kategorie (code, reihenfolge) values ('Test Produkt', 9998);
insert into kollektion (id, name) values ('00000000-0000-4000-f000-000000000001', 'Test Kollektion Produkt');
insert into produkt (id, nr, name, kategorie)
values ('00000000-0000-4000-f000-000000000002', (select max_nr + 1 from vorher), 'Test bestehendes Produkt', 'Test Produkt');

insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name)
values ('00000000-0000-4000-f000-000000000003', '00000000-0000-4000-f000-000000000001', 'Test Produkt', 1, 'Test Komponente ohne Produkt');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produkt_id)
values ('00000000-0000-4000-f000-000000000004', '00000000-0000-4000-f000-000000000001', 'Test Produkt', 2, 'Test Komponente mit Produkt',
        '00000000-0000-4000-f000-000000000002');

select isnt((select produkt_id from komponente where id = '00000000-0000-4000-f000-000000000003'), null, 'Komponente ohne Produkt bekommt eins');
select is((select p.name from komponente k join produkt p on p.id = k.produkt_id where k.id = '00000000-0000-4000-f000-000000000003'),
          'Test Komponente ohne Produkt', 'Produkt heisst wie die Komponente');
select is((select p.kategorie from komponente k join produkt p on p.id = k.produkt_id where k.id = '00000000-0000-4000-f000-000000000003'),
          'Test Produkt', 'Produkt hat die Kategorie der Komponente');
select is((select p.nr from komponente k join produkt p on p.id = k.produkt_id where k.id = '00000000-0000-4000-f000-000000000003'),
          (select max_nr + 2 from vorher), 'Nummer = höchste bisher + 2 (eins davon ist das Testprodukt)');
select is((select produkt_id from komponente where id = '00000000-0000-4000-f000-000000000004'),
          '00000000-0000-4000-f000-000000000002'::uuid, 'Mitgegebenes Produkt bleibt');
select is((select count(*) from produkt), (select n + 2 from vorher), 'Genau ein neues Produkt neben dem Testprodukt');

select * from finish();
rollback;
