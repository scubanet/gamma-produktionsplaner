-- Zukauf auf der Lagerliste (02.01.2027). Von Hand gerechnet:
--   Inventur 1 (gebucht, 01.11.): Öl in A 3 × 5 = 15 l; Mehl in A 4 Sack; Reis in A 2 kg; Salz in A 7 kg
--   Inventur 2 (offen, 01.12.): Öl in A 2 × 5 + 1.5 = 11.5 l, in B 1 l; «mehl » in A 2.5 sack; Reis in A 0 kg; Salz nicht gezählt
--   Inventur 3 (verworfen, 15.12.): Öl in A 99 l → zählt nicht
--   Ergebnis: A Öl 11.5 (01.12.), Mehl 2.5 (01.12.), Salz 7 (01.11.), Reis weg; B Öl 1
begin;
select plan(7);

update inventur set verworfen_am = now() where gebucht_am is null and verworfen_am is null;
insert into kuehlstelle (id, name, art, grenze_max, reihenfolge) values
  ('00000000-0000-4000-b320-000000000011', 'Test Ort A', 'tk', -18, 9001), ('00000000-0000-4000-b320-000000000012', 'Test Ort B', 'tk', -18, 9002);
insert into artikel (id, name, einheit, gebinde_g) values ('00000000-0000-4000-b320-000000000041', 'Test Öl', 'l', 1000);
insert into inventur (id, name, stichtag, gestartet_am, gebucht_am, verworfen_am) values
  ('00000000-0000-4000-b320-000000000001', 'Test 1', '2026-11-01', '2026-11-01 08:00+01', '2026-11-02 08:00+01', null),
  ('00000000-0000-4000-b320-000000000002', 'Test 2', '2026-12-01', '2026-12-01 08:00+01', null, null),
  ('00000000-0000-4000-b320-000000000003', 'Test 3', '2026-12-15', '2026-12-15 08:00+01', null, '2026-12-15 09:00+01');
insert into inventur_zaehlung (inventur_id, lagerort_id, artikel_id, bezeichnung, einheit, anzahl, inhalt, gezaehlt_am)
  select ('00000000-0000-4000-b320-00000000000' || inv)::uuid, ('00000000-0000-4000-b320-00000000001' || ort)::uuid,
         case when name = 'Test Öl' then '00000000-0000-4000-b320-000000000041'::uuid end, name, einheit, anzahl, inhalt, am::timestamptz
  from (values (1, 1, 'Test Öl', 'l', 3, 5, '2026-11-01 09:00+01'), (1, 1, 'Test Mehl', 'Sack', 4, 1, '2026-11-01 09:00+01'),
               (1, 1, 'Test Reis', 'kg', 2, 1, '2026-11-01 09:00+01'), (1, 1, 'Test Salz', 'kg', 7, 1, '2026-11-01 09:00+01'),
               (2, 1, 'Test Öl', 'l', 2, 5, '2026-11-30 23:30+00'), (2, 1, 'Test Öl', 'l', 1.5, 1, '2026-11-30 12:00+00'), (2, 2, 'Test Öl', 'l', 1, 1, '2026-12-01 09:00+01'),
               (2, 1, 'test mehl ', 'sack', 2.5, 1, '2026-12-01 09:00+01'), (2, 1, 'Test Reis', 'kg', 0, 1, '2026-12-01 09:00+01'),
               (3, 1, 'Test Öl', 'l', 99, 1, '2026-12-15 08:30+01')) x(inv, ort, name, einheit, anzahl, inhalt, am);

create function pg_temp.z(p_ort text, p_name text) returns text language sql as $$
  select string_agg(trim_scale(menge) || ' ' || lower(einheit) || ' ' || gezaehlt_am || ' ' || gebucht, ',') from lager_zukauf
  where lagerort = 'Test Ort ' || p_ort and lower(btrim(produkt)) = lower(p_name) $$;

select is(pg_temp.z('A', 'Test Öl'), '11.5 l 2026-12-01 false', 'Neuste Zählung gilt, zwei Zeilen zusammen, Datum in Schweizer Zeit, verworfene zählt nicht');
select is(pg_temp.z('B', 'Test Öl'), '1 l 2026-12-01 false', 'Jeder Lagerort für sich');
select is(pg_temp.z('A', 'Test Mehl'), '2.5 sack 2026-12-01 false', 'Ohne Artikel: gleiche Bezeichnung und Einheit ist dasselbe Produkt');
select is(pg_temp.z('A', 'Test Salz'), '7 kg 2026-11-01 true', 'Neu nicht gezählt: bleibt mit dem alten Datum');
select is(pg_temp.z('A', 'Test Reis'), null, 'Mit 0 gezählt: nicht mehr auf der Liste');
select is((select count(*)::int from lager_zukauf where lagerort like 'Test Ort _'), 4, 'Keine weiteren Zeilen');
select is((select count(*) - count(distinct id) from lager_zukauf), 0::bigint, 'id ist eindeutig');

select * from finish();
rollback;
