-- Packen ohne Scan pro Beutel (24.12.2026). Kleinanlass am Mi 06.03.2030, 100 Gäste, Kisten bis 25 kg.
--   Fleisch 300 g → 30 kg, Lager 7 × 5 kg (2 davon halten kürzer, 1 abgelaufen am 05.03.)  → 6 Beutel, zuerst die 2 älteren
--   Sauce    40 g →  4 kg, Lager 3 × 2 kg                                                  → 2 Beutel
--   Eis (TK) 60 g →  6 kg, Lager 1 × 4 kg                                                  → 1 Beutel, 2 kg fehlen
-- Kisten: Fleisch 25 + 5 kg in Kiste 1 und 2, Sauce 4 kg in Kiste 2 (hat Platz), Eis allein in Kiste 3 (TK getrennt).
begin;
select plan(16);

insert into auth.users (id) values ('00000000-0000-4000-9000-000000000001');
update gebinde set aktiv = false where art = 'ifco';
insert into gebinde (id, name, art) values ('00000000-0000-4000-9000-000000000011', 'Test Packen IFCO', 'ifco');
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-9000-000000000002', 'Test Kollektion Packen');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-9000-000000000031', 99941, 'Test Packen Fleisch', 'Test'),
  ('00000000-0000-4000-9000-000000000032', 99942, 'Test Packen Sauce', 'Test'),
  ('00000000-0000-4000-9000-000000000033', 99943, 'Test Packen Eis', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tk, lager_tage, produkt_id) values
  ('00000000-0000-4000-9000-000000000021', '00000000-0000-4000-9000-000000000002', 'Test', 1, 'Test Packen Fleisch', array['SV'], true, false, 21, '00000000-0000-4000-9000-000000000031'),
  ('00000000-0000-4000-9000-000000000022', '00000000-0000-4000-9000-000000000002', 'Test', 2, 'Test Packen Sauce', array['SV'], true, false, 21, '00000000-0000-4000-9000-000000000032'),
  ('00000000-0000-4000-9000-000000000023', '00000000-0000-4000-9000-000000000002', 'Test', 3, 'Test Packen Eis', array['SV'], false, true, 21, '00000000-0000-4000-9000-000000000033');
insert into anlass (id, name, status, produktion, vorlauf_tage) values ('00000000-0000-4000-9000-000000000101', 'Test Packen', 'bestaetigt', 'anlass', 1);
insert into menuelinie (id, anlass_id, name, reihenfolge) values ('00000000-0000-4000-9000-000000000201', '00000000-0000-4000-9000-000000000101', 'Menü', 1);
insert into service (id, anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-9000-000000000301', '00000000-0000-4000-9000-000000000101', '00000000-0000-4000-9000-000000000201', 'Abend', '2030-03-06', 100, 1);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge) values
  ('00000000-0000-4000-9000-000000000401', '00000000-0000-4000-9000-000000000201', 'Hauptgang', 'Test Teller', 1, 1);
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge) values
  ('00000000-0000-4000-9000-000000000401', '00000000-0000-4000-9000-000000000021', 'Test Packen Fleisch', 300, 'g', 1),
  ('00000000-0000-4000-9000-000000000401', '00000000-0000-4000-9000-000000000022', 'Test Packen Sauce', 40, 'g', 2),
  ('00000000-0000-4000-9000-000000000401', '00000000-0000-4000-9000-000000000023', 'Test Packen Eis', 60, 'g', 3);
insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-9000-000000000501', '00000000-0000-4000-9000-000000000031', '00000000-0000-4000-9000-000000000021', '2030-03-01', 21, '2030-03-22'),
  ('00000000-0000-4000-9000-000000000502', '00000000-0000-4000-9000-000000000031', '00000000-0000-4000-9000-000000000021', '2030-02-20', 21, '2030-03-13'),
  ('00000000-0000-4000-9000-000000000503', '00000000-0000-4000-9000-000000000031', '00000000-0000-4000-9000-000000000021', '2030-02-12', 21, '2030-03-05'),
  ('00000000-0000-4000-9000-000000000504', '00000000-0000-4000-9000-000000000032', '00000000-0000-4000-9000-000000000022', '2030-03-01', 21, '2030-03-22'),
  ('00000000-0000-4000-9000-000000000505', '00000000-0000-4000-9000-000000000033', '00000000-0000-4000-9000-000000000023', '2030-03-01', 21, '2030-03-22');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values
  ('00000000-0000-4000-9000-000000000501', 'TESTGGA2', 1, 5, 'kg'), ('00000000-0000-4000-9000-000000000501', 'TESTGGB2', 2, 5, 'kg'),
  ('00000000-0000-4000-9000-000000000501', 'TESTGGC2', 3, 5, 'kg'), ('00000000-0000-4000-9000-000000000501', 'TESTGGD2', 4, 5, 'kg'),
  ('00000000-0000-4000-9000-000000000501', 'TESTGGE2', 5, 5, 'kg'),
  ('00000000-0000-4000-9000-000000000502', 'TESTGGF2', 1, 5, 'kg'), ('00000000-0000-4000-9000-000000000502', 'TESTGGG2', 2, 5, 'kg'),
  ('00000000-0000-4000-9000-000000000503', 'TESTGGH2', 1, 5, 'kg'),
  ('00000000-0000-4000-9000-000000000504', 'TESTGGJ2', 1, 2, 'kg'), ('00000000-0000-4000-9000-000000000504', 'TESTGGK2', 2, 2, 'kg'),
  ('00000000-0000-4000-9000-000000000504', 'TESTGGM2', 3, 2, 'kg'),
  ('00000000-0000-4000-9000-000000000505', 'TESTGGN2', 1, 4, 'kg');

create function pg_temp.kisten() returns text language sql as $$
  select coalesce(string_agg(t, ' | ' order by nr), '') from (
    select k.laufnummer as nr, k.laufnummer || ': ' || string_agg(x.name || ' ' || x.kg, ', ' order by x.name) as t
    from kiste k join (select e.kiste_id, replace(p.name, 'Test Packen ', '') as name, trim_scale(sum(e.menge)) as kg
                       from lagereinheit e join charge c on c.id = e.charge_id join produkt p on p.id = c.produkt_id where e.zustand = 'in_kiste' group by 1, 2) x on x.kiste_id = k.id
    where k.service_id = '00000000-0000-4000-9000-000000000301' group by k.laufnummer) y
$$;
create function pg_temp.alle() returns text[] language sql as $$
  select array_agg(position) from packliste_position where service_id = '00000000-0000-4000-9000-000000000301'
$$;

select throws_ok($$select positionen_packen('00000000-0000-4000-9000-000000000301', pg_temp.alle())$$, '42501', null, 'Ohne Anmeldung nicht erlaubt');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-9000-000000000001"}', true);

create temp table a on commit drop as select positionen_packen('00000000-0000-4000-9000-000000000301', pg_temp.alle()) as j;
select is(pg_temp.kisten(), '1: Fleisch 25 | 2: Fleisch 5, Sauce 4 | 3: Eis 4', 'Kisten bis 25 kg, Sauce füllt auf, TK getrennt');
select is((select j ->> 'meldung' from a), '9 Beutel in 3 Kisten gebucht.', '6 + 2 + 1 Beutel');
select is((select j -> 'fehlt' from a), '[{"menge": 2, "einheit": "kg", "produkt": "Test Packen Eis"}]'::jsonb, 'Eis: 6 kg nötig, 4 kg da');
select is((select string_agg(seriennummer, ',' order by seriennummer) from lagereinheit where seriennummer like 'TESTGG%' and zustand = 'im_lager'),
  'TESTGGE2,TESTGGH2,TESTGGM2', 'Älteste zuerst; der zu früh ablaufende Beutel und die überzähligen bleiben');
select is((select count(*)::int from packliste_position where service_id = '00000000-0000-4000-9000-000000000301' and erledigt), 2, 'Fleisch und Sauce sind erledigt, Eis offen');
select is(positionen_packen('00000000-0000-4000-9000-000000000301', pg_temp.alle()) ->> 'ergebnis', 'nichts', 'Doppelter Tipp bucht nichts');

-- Etiketten für alle Kisten, dann zurücknehmen
select is(kisten_fertig('00000000-0000-4000-9000-000000000301') ->> 'meldung', '3 Kisten-Etiketten auf «Heute» unter «Zu drucken».', 'Alle Kisten auf einmal fertig');
select is(kisten_fertig('00000000-0000-4000-9000-000000000301') ->> 'ergebnis', 'nichts', 'Nochmals: keine doppelten Etiketten');
select is(packen_zuruecknehmen((select (j ->> 'vorgang')::uuid from a)) ->> 'meldung', 'Zurückgenommen: 9 Beutel wieder im Lager.', 'Rückgängig');
select is(pg_temp.kisten(), '', 'Kisten sind leer');
select is((select count(*)::int from kiste where service_id = '00000000-0000-4000-9000-000000000301' and zustand <> 'aufgeloest'), 0, 'Die angelegten Kisten sind aufgelöst');
select is((select count(*)::int from druckauftrag d join kiste k on k.id = d.kiste_id where k.service_id = '00000000-0000-4000-9000-000000000301'), 0, 'Keine wartenden Etiketten mehr');

-- Eine leere offene Kiste wird benutzt statt einer neuen; nur die gewählte Position
select kiste_anlegen_intern('00000000-0000-4000-9000-000000000301', '00000000-0000-4000-9000-000000000011', null);
create temp table s on commit drop as
  select positionen_packen('00000000-0000-4000-9000-000000000301', array['b:00000000-0000-4000-9000-000000000032:kg']) as j;
select is(pg_temp.kisten(), '4: Sauce 4', 'Nur die Sauce, in der leeren Kiste 4');
update kiste set zustand = 'verladen' where service_id = '00000000-0000-4000-9000-000000000301' and laufnummer = 4;
select is(packen_zuruecknehmen((select (j ->> 'vorgang')::uuid from s)) ->> 'ergebnis', 'kiste_nicht_offen', 'Verladen: kein Rückgängig mehr');
select is(pg_temp.kisten(), '4: Sauce 4', 'und nichts ist verändert');

select * from finish();
rollback;
