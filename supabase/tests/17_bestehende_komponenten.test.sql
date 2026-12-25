-- Bestehende Produkte zuerst (25.12.2026): gleichnamige Komponente verknüpfen statt neu anlegen, Import mit Komponenten.
-- Testdaten: «Test Grissini» (Kategorie «Test Brot», bisher in «Stk» geführt) und zweimal «Test Kresse» (Kategorien «Test Brot»
-- und «Test Garnitur»).
-- Von Hand: Import eines eigenen Gerichts mit Grissini → 1 Komponente, Stk, Menge leer. «  test  GRISSINI » als neue
-- Komponente → dieselbe, keine zusätzliche. «Test Kresse» in «Test Garnitur» → die aus dieser Kategorie. «Test Neuheit» → +1.
begin;
select plan(8);

insert into auth.users (id) values ('00000000-0000-4000-e700-0000000000ff');
insert into app_planer (user_id) values ('00000000-0000-4000-e700-0000000000ff');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e700-0000000000ff","role":"authenticated"}', true);
insert into kategorie (code, reihenfolge) values ('Test Brot', 9997), ('Test Garnitur', 9998);
insert into kollektion (id, name) values ('00000000-0000-4000-e700-000000000001', 'Test Kollektion Abgleich');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name) values
  ('00000000-0000-4000-e700-000000000011', '00000000-0000-4000-e700-000000000001', 'Test Brot', 1, 'Test Grissini'),
  ('00000000-0000-4000-e700-000000000012', '00000000-0000-4000-e700-000000000001', 'Test Brot', 2, 'Test Kresse'),
  ('00000000-0000-4000-e700-000000000013', '00000000-0000-4000-e700-000000000001', 'Test Garnitur', 1, 'Test Kresse');
insert into anlass (id, name, status, produktion) values ('00000000-0000-4000-e700-000000000101', 'Test Anlass alt', 'bestaetigt', 'anlass');
insert into menuelinie (id, anlass_id, name, reihenfolge) values ('00000000-0000-4000-e700-000000000201', '00000000-0000-4000-e700-000000000101', 'Test Linie', 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-e700-000000000401', '00000000-0000-4000-e700-000000000201', 'Vorspeise', 'Test Gericht', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-e700-000000000401', '00000000-0000-4000-e700-000000000011', 'Test Grissini', 2, 'Stk', 1);

create temp table vorher on commit drop as select count(*) as n from komponente;
create temp table neu on commit drop as
  select anlass_importieren('{"name":"Test Import","datum":"2030-03-10","gaeste":"50"}',
    '[{"gericht_id":null,"bezeichnung":"Test Grissini, Sbrinz","gang":"Vorspeise","anteil":1,"komponenten":["00000000-0000-4000-e700-000000000011"]},
      {"gericht_id":null,"bezeichnung":"Test ohne Komponenten","gang":"Vorspeise","anteil":1}]') as anlass_id;

create temp view importiert as
  select mg.bezeichnung as gericht, mk.komponente_id, mk.einheit, mk.menge_pro_gast
  from neu join menuelinie l on l.anlass_id = neu.anlass_id join menuelinie_gericht mg on mg.menuelinie_id = l.id
  left join menuelinie_komponente mk on mk.linie_gericht_id = mg.id;
select is((select komponente_id from importiert where gericht = 'Test Grissini, Sbrinz'), '00000000-0000-4000-e700-000000000011'::uuid, 'Import verknüpft die bestehende Komponente');
select is((select einheit from importiert where gericht = 'Test Grissini, Sbrinz'), 'Stk', 'Einheit wie bisher geführt');
select is((select menge_pro_gast from importiert where gericht = 'Test Grissini, Sbrinz'), null, 'Menge bleibt offen');
select is((select komponente_id from importiert where gericht = 'Test ohne Komponenten'), null, 'Gericht ohne Komponenten geht weiterhin');
select is((select count(*) from komponente), (select n from vorher), 'Import legt keine Komponente an');

create temp table zu on commit drop as
  select 'grissini' as fall, menuelinie_komponente_hinzufuegen('00000000-0000-4000-e700-000000000401', null, '  test  GRISSINI ', 'Test Garnitur') as id
  union all select 'kresse', menuelinie_komponente_hinzufuegen('00000000-0000-4000-e700-000000000401', null, 'Test Kresse', 'Test Garnitur')
  union all select 'neu', menuelinie_komponente_hinzufuegen('00000000-0000-4000-e700-000000000401', null, 'Test Neuheit', 'Test Brot');
select is((select mk.komponente_id from zu join menuelinie_komponente mk on mk.id = zu.id where fall = 'grissini'), '00000000-0000-4000-e700-000000000011'::uuid, 'Gleicher Name: bestehende Komponente, auch aus anderer Kategorie');
select is((select mk.komponente_id from zu join menuelinie_komponente mk on mk.id = zu.id where fall = 'kresse'), '00000000-0000-4000-e700-000000000013'::uuid, 'Zwei gleichnamige: die aus der gewählten Kategorie');
select is((select count(*) from komponente), (select n + 1 from vorher), 'Nur die echte Neuheit kommt dazu');

select * from finish();
rollback;
