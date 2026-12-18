-- Rechenlogik Geschirr: Bedarf, Eigenbestand, Miete, Körbe, Gewicht (View anlass_geschirr_bedarf).
-- Beispiel aus dem Probelauf (docs/supabase.md): 550 Gäste × 1 × 1.5 + 10 % = 908 Stück; bei 600 im Bestand 308 Miete.
begin;
select plan(9);

insert into service_artikel (id, name, art, anzahl_eigen, stueck_pro_korb, gewicht_g, aktiv)
values ('00000000-0000-4000-b000-000000000001', 'Test Teller flach', 'teller', 600, 20, 500, true),
       ('00000000-0000-4000-b000-000000000002', 'Test Platte', 'ausgabe', 50, 5, 1200, true);
insert into preis_service_artikel (service_artikel_id, mietpreis_chf) values ('00000000-0000-4000-b000-000000000001', 0.80);

insert into anlass (id, name, status, produktion, gaeste)
values ('00000000-0000-4000-b000-000000000100', 'Test Geschirr', 'bestaetigt', 'anlass', 999);
-- Zwei Services: massgebend ist der grösste (550), nicht die Summe und nicht die Gäste am Anlass.
insert into service (anlass_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-b000-000000000100', 'Mittag', '2027-01-04', 300, 1),
  ('00000000-0000-4000-b000-000000000100', 'Abend', '2027-01-04', 550, 2);

insert into anlass_geschirr (id, anlass_id, artikel_id, gang, stueck_pro_gast, wechselfaktor, reserve_pct) values
  ('00000000-0000-4000-b000-000000000201', '00000000-0000-4000-b000-000000000100', '00000000-0000-4000-b000-000000000001', 'Hauptgang', 1, 1.5, 10);
insert into anlass_geschirr (id, anlass_id, artikel_id, gang, stueck_fix) values
  ('00000000-0000-4000-b000-000000000202', '00000000-0000-4000-b000-000000000100', '00000000-0000-4000-b000-000000000002', 'Buffet', 12);

select is((select gaeste from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 550,
  'Gäste = grösster Service (550), nicht Summe');
select is((select bedarf from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 908,
  '550 × 1 × 1.5 + 10 % = 907.5, aufgerundet 908 Teller');
select is((select eigen from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 600,
  'Eigenbestand 600 wird zuerst gebraucht');
select is((select miete from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 308,
  'Rest 308 Teller wird gemietet (Zusatzbedarf, kein Fehler)');
select is((select mietkosten_chf from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 246.40,
  'Mietkosten 308 × CHF 0.80 = CHF 246.40');
select is((select koerbe from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 46,
  'Körbe: 908 ÷ 20 = 45.4, aufgerundet 46');
select is((select gewicht_kg from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'), 454.00,
  'Gewicht: 908 × 500 g = 454 kg');
select is((select bedarf || '|' || miete || '|' || mietkosten_chf from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000202'), '12|0|0',
  'Feste Stückzahl gilt unabhängig von den Gästen; reicht der Eigenbestand, keine Miete');
select is((select herleitung from anlass_geschirr_bedarf where id = '00000000-0000-4000-b000-000000000201'),
  '550 Gäste × 1 Stück × Wechselfaktor 1.5 + 10 % Reserve, aufgerundet (grösster von 2 Services)',
  'Herleitung ist lesbar und nennt alle Faktoren');

select * from finish();
rollback;
