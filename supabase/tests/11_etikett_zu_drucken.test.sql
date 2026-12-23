-- Liste «Zu drucken» (23.12.2026): Etiketten von Kisten und Rollwagen warten auf den Druckbefehl.
-- Testdaten: ein Service am 06.03.2030, ein Rollwagen, zwei IFCO (Kiste 1 und 2, je eine abgehakte Position),
-- eine Palette mit Kiste 1. Erwartet (von Hand):
--   Rollwagen angelegt → 1 in der Liste, Druckdienst holt nichts
--   Kiste 1 und 2 voll → 3 in der Liste; nochmals voll melden → weiterhin 3
--   Liste drucken (Kiste 2, Rollwagen) → 2 freigegeben, Druckdienst holt zuerst Kiste 2, dann den Rollwagen; 1 bleibt
--   «Etikett drucken» bei Kiste 1 → der wartende Auftrag wird frei, kein zweiter; Liste leer
--   Palette voll → sofort an den Drucker, nicht in der Liste
--   Rollwagen 2 angelegt, Service vorbei → nicht in der Liste
begin;
select plan(18);

insert into auth.users (id) values ('00000000-0000-4000-f000-000000000001');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-f000-000000000001"}', true);

insert into gebinde (id, name, art) values
  ('00000000-0000-4000-f000-000000000011', 'Test Druck IFCO', 'ifco'),
  ('00000000-0000-4000-f000-000000000012', 'Test Druck Rollwagen', 'rollwagen'),
  ('00000000-0000-4000-f000-000000000013', 'Test Druck Palette', 'palette');
insert into anlass (id, name, status, produktion, vorlauf_tage) values
  ('00000000-0000-4000-f000-000000000101', 'Test Druck', 'bestaetigt', 'anlass', 1);
insert into service (id, anlass_id, name, datum, gaeste, reihenfolge) values
  ('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000101', 'Abendessen', '2030-03-06', 40, 1);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-f000-000000000002', 'Test Kollektion Druck');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage) values
  ('00000000-0000-4000-f000-000000000021', '00000000-0000-4000-f000-000000000002', 'Test', 1, 'Test Druck Brot', array['SV'], true, 21),
  ('00000000-0000-4000-f000-000000000022', '00000000-0000-4000-f000-000000000002', 'Test', 2, 'Test Druck Salz', array['SV'], true, 21);

create temp table t (name text primary key, id uuid, code text) on commit drop;
create function pg_temp.liste() returns text language sql as $$
  select coalesce(string_agg(titel, ', ' order by titel), '') from etikett_zu_drucken where anlass_id = '00000000-0000-4000-f000-000000000101'
$$;
create function pg_temp.auftrag(p text) returns uuid language sql as $$
  select druckauftrag_id from etikett_zu_drucken e join t on t.id = e.kiste_id where t.name = p
$$;

-- Rollwagen: Etikett im Voraus in der Liste
insert into t select 'wagen', k.id, k.code from kiste_anlegen_intern('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000012', null) k;
select is(pg_temp.liste(), 'Rollwagen 1', 'Rollwagen angelegt: Etikett steht in der Liste');
select is((select count(*)::int from druckdienst.auftrag_holen()), 0, 'Der Druckdienst holt Etiketten aus der Liste nicht');
select is((select offen from druck_zustand), 0, 'Wartende Etiketten zählen nicht als offene Druckaufträge');
select is((select druck_status from rollwagen_liste where kiste_id = (select id from t where name = 'wagen')), 'zu_drucken', 'Seite Rollwagen: Stand zu_drucken');

-- Kisten: Etikett in der Liste, sobald sie voll sind
insert into t select 'kiste1', k.id, k.code from kiste_anlegen_intern('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000011', null) k;
insert into t select 'kiste2', k.id, k.code from kiste_anlegen_intern('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000011', null) k;
select is(kiste_voll((select code from t where name = 'kiste1'))->>'ergebnis', 'leer', 'Leere Kiste: kein Etikett');
insert into packliste_abgehakt (service_id, komponente_id, einheit, kiste_id) values
  ('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000021', 'Stk', (select id from t where name = 'kiste1')),
  ('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000022', 'Stk', (select id from t where name = 'kiste2'));
select is(kiste_voll((select code from t where name = 'kiste1'))->>'ergebnis', 'zu_drucken', 'Kiste 1 voll: in die Liste');
select is(kiste_voll((select code from t where name = 'kiste2'))->>'ergebnis', 'zu_drucken', 'Kiste 2 voll: in die Liste');
select is(kiste_voll((select code from t where name = 'kiste2'))->>'ergebnis', 'schon_gedruckt', 'Kiste 2 nochmals voll gemeldet: kein zweites Etikett');
select is(pg_temp.liste(), 'Kiste 1, Kiste 2, Rollwagen 1', 'Liste: zwei Kisten und der Rollwagen');

-- Drucken aus der Liste, in der Reihenfolge der Liste
create temp table wahl on commit drop as select array[pg_temp.auftrag('kiste2'), pg_temp.auftrag('wagen')] as ids;
select is(etiketten_drucken((select ids from wahl)), 2, 'Zwei Etiketten an den Drucker geschickt');
select is(etiketten_drucken((select ids from wahl)), 0, 'Doppelter Klick druckt nicht nochmals');
select is((select id from druckdienst.auftrag_holen()), (select ids[1] from wahl), 'Druckdienst holt zuerst Kiste 2');
select is((select id from druckdienst.auftrag_holen()), (select ids[2] from wahl), 'Druckdienst holt danach den Rollwagen');
select is(pg_temp.liste(), 'Kiste 1', 'Kiste 1 wartet weiter');

-- Knopf «Etikett drucken»: der wartende Auftrag wird gedruckt, kein zweiter
select kiste_voll((select code from t where name = 'kiste1'), true);
select is((select array_agg(zu_drucken) from druckauftrag where kiste_id = (select id from t where name = 'kiste1')), array[false], '«Etikett drucken»: ein Auftrag, nicht mehr in der Liste');

-- Palette: sofort an den Drucker
insert into t select 'palette', k.id, k.code from kiste_anlegen_intern('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000013', null) k;
update kiste set auf_traeger_id = (select id from t where name = 'palette') where id = (select id from t where name = 'kiste1');
select is(kiste_voll((select code from t where name = 'palette'))->>'ergebnis', 'gedruckt', 'Palette fertig: Etikett geht sofort an den Drucker');
select is(pg_temp.liste(), '', 'Liste leer, Palette steht nicht darin');

-- Vergangener Service: Etikett wird nicht mehr gebraucht
insert into t select 'wagen2', k.id, k.code from kiste_anlegen_intern('00000000-0000-4000-f000-000000000201', '00000000-0000-4000-f000-000000000012', null) k;
update service set datum = '2020-03-06' where id = '00000000-0000-4000-f000-000000000201';
select is(pg_temp.liste(), '', 'Service vorbei: Etikett steht nicht mehr in der Liste');

select * from finish();
rollback;
