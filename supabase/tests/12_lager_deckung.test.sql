-- Produktion geht immer ans Lager (23.12.2026): Deckung der Bedarfe durch Lager und offene Lagerproduktion.
-- Stichtag fest: Montag 04.03.2030. Ein Produkt «Test Deckung Sauce» (SV, 21 Tage), 50 g pro Gast:
--   C Fr 08.03.,  60 Gäste →  3 kg (Kleinanlass)
--   D Sa 09.03.,  20 Gäste →  1 kg (Kleinanlass, bewusst frisch: nie aus dem Lager)
--   A So 10.03., 100 Gäste →  5 kg (Kleinanlass)
--   W Mi 20.03.,  40 Gäste →  2 kg (Saison, Welle 1)
--   B Mo 15.04., 200 Gäste → 10 kg (Kleinanlass)
-- Im Lager: 4 l, haltbar bis 22.03. → C 3 kg, A 1 kg.
-- Von Hand gerechnet, ohne Lagerproduktion:
--   A fehlt 4 → Vorschlag 4; W fehlt 2, frühestens 27.02. → Vorschlag 4 + 2 = 6; B fehlt 10, frühestens 25.03. → nur 10
-- Mit 3 l am 06.03.: A braucht 4 → 1 offen, nicht gedeckt. Mit 5 l am 06.03. (haltbar bis 27.03.): A 4, W 1 von 2.
-- Dazu 1 l am 12.03.: W gedeckt am 12.03. Dazu 9.9 kg am 01.04.: B 0.1 von 10 offen = 1 %, in der Toleranz von 2 %.
begin;
select plan(32);

insert into pruefregel (code, farbe, text) values
  ('kontrolle_fenster_knapp', 'gelb', 'Test')
on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kollektion (id, name) values ('00000000-0000-4000-e000-000000000001', 'Test Kollektion Deckung');
insert into produkt (id, nr, name, kategorie) values
  ('00000000-0000-4000-e000-000000000002', 99921, 'Test Deckung Sauce', 'Test'),
  ('00000000-0000-4000-e000-000000000003', 99922, 'Test Deckung Heute', 'Test');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-e000-000000000011', '00000000-0000-4000-e000-000000000001', 'Test', 1, 'Test Deckung Sauce', array['SV'], true, 21, '00000000-0000-4000-e000-000000000002'),
  ('00000000-0000-4000-e000-000000000012', '00000000-0000-4000-e000-000000000001', 'Test', 2, 'Test Deckung Heute', array['SV'], true, 21, '00000000-0000-4000-e000-000000000003');
insert into saison (id, name) values ('00000000-0000-4000-e000-000000000009', 'Test Saison Deckung');

insert into anlass (id, name, status, produktion, vorlauf_tage, saison_id, datum) values
  ('00000000-0000-4000-e000-000000000101', 'Test D A', 'bestaetigt', 'anlass', 1, null, null),
  ('00000000-0000-4000-e000-000000000102', 'Test D B', 'bestaetigt', 'anlass', 1, null, null),
  ('00000000-0000-4000-e000-000000000103', 'Test D C', 'bestaetigt', 'anlass', 1, null, null),
  ('00000000-0000-4000-e000-000000000104', 'Test D D', 'bestaetigt', 'anlass', 1, null, null),
  ('00000000-0000-4000-e000-000000000105', 'Test D W', 'bestaetigt', 'wellen', 1, '00000000-0000-4000-e000-000000000009', '2030-03-20'),
  ('00000000-0000-4000-e000-000000000106', 'Test D Heute', 'bestaetigt', 'anlass', 1, null, null);
insert into menuelinie (id, anlass_id, name, reihenfolge)
  select ('00000000-0000-4000-e000-000000000' || (200 + n)::text)::uuid, ('00000000-0000-4000-e000-000000000' || (100 + n)::text)::uuid, 'Test Linie', 1
  from generate_series(1, 6) n;
insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  select ('00000000-0000-4000-e000-000000000' || (100 + n)::text)::uuid, ('00000000-0000-4000-e000-000000000' || (200 + n)::text)::uuid, 'Abendessen', tag, gaeste, 1
  from (values (1, date '2030-03-10', 100), (2, date '2030-04-15', 200), (3, date '2030-03-08', 60), (4, date '2030-03-09', 20), (5, date '2030-03-20', 40),
               (6, (now() at time zone 'Europe/Zurich')::date + 1, 100)) x(n, tag, gaeste);
insert into menuelinie_gericht (id, menuelinie_id, gang, bezeichnung, anteil, reihenfolge)
  select ('00000000-0000-4000-e000-000000000' || (300 + n)::text)::uuid, ('00000000-0000-4000-e000-000000000' || (200 + n)::text)::uuid, 'Hauptgang', 'Test', 1, 1
  from generate_series(1, 6) n;
insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  select ('00000000-0000-4000-e000-000000000' || (300 + n)::text)::uuid, ('00000000-0000-4000-e000-0000000000' || case when n = 6 then '12' else '11' end)::uuid, 'Test', 50, 'g', 1
  from generate_series(1, 6) n;
insert into anlass_quelle (anlass_id, komponente_id, quelle) values
  ('00000000-0000-4000-e000-000000000104', '00000000-0000-4000-e000-000000000011', 'frisch');

insert into charge (id, produkt_id, komponente_id, produziert_am, haltbarkeit_tage, verbrauchen_bis) values
  ('00000000-0000-4000-e000-000000000501', '00000000-0000-4000-e000-000000000002', '00000000-0000-4000-e000-000000000011', '2030-03-01', 21, '2030-03-22');
insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit) values
  ('00000000-0000-4000-e000-000000000501', 'TESTDDA2', 1, 2, 'l'),
  ('00000000-0000-4000-e000-000000000501', 'TESTDDB2', 2, 2, 'l');

-- Kurzform einer Zeile des Küchenpasses: Deckung/Tag/Vorschlag
create function pg_temp.zeile(p_name text) returns text language sql as $$
  select coalesce(z.deckung, 'offen') || '/' || coalesce(to_char(z.eingeplant_am, 'DD.MM.'), '-') || '/' || coalesce(trim_scale(z.menge_vorschlag)::text, '-')
  from bedarf_zeilen('2030-03-04') z
  where z.komponente_id = '00000000-0000-4000-e000-000000000011'
    and (z.anlass_id = (select id from anlass where name = p_name) or (p_name = 'Test D W' and z.saison_id = '00000000-0000-4000-e000-000000000009' and z.welle_nr = 1))
$$;

-- Vorausplanung, Farbe: Stand des Bedarfs/geplant/offen und Stand des Produkts/geplant/offen; leer = nichts eingeplant.
create function pg_temp.farbe(p_name text) returns text language sql as $$
  select concat_ws('/', g.stand, trim_scale(g.menge_geplant), trim_scale(g.menge_offen), g.produkt_stand, trim_scale(g.produkt_menge_geplant), trim_scale(g.produkt_menge_offen))
  from vorausplanung_geplant('2030-03-04') g join anlass a on a.id = g.anlass_id
  where a.name = p_name and g.produkt_id = '00000000-0000-4000-e000-000000000002'
$$;

select is((select count(*)::int from vorausplanung_geplant('2030-03-04') where produkt_id = '00000000-0000-4000-e000-000000000002'), 0, 'Farbe: ohne Lagerproduktion nichts eingeplant');
select is(pg_temp.zeile('Test D C'), 'lager/-/0', 'C: 3 kg ganz aus dem Lager');
select is(pg_temp.zeile('Test D D'), 'offen/-/-', 'D: bewusst frisch, kein Vorschlag ans Lager');
select is(pg_temp.zeile('Test D A'), 'offen/-/4', 'A: 5 kg minus 1 kg Lager = 4 kg');
select is(pg_temp.zeile('Test D W'), 'offen/-/6', 'W: 2 kg und die 4 kg von A, die vorher auch noch fehlen');
select is(pg_temp.zeile('Test D B'), 'offen/-/10', 'B: nur die eigenen 10 kg, was für B hält, ist zu spät für A und W');
select is((select count(*)::int from kontrolle('2030-03-04', 21) where anlass = 'Test D A' and code = 'kontrolle_fenster_knapp'), 1, 'Kontrolle: A noch nicht eingeplant');

insert into lagerproduktion (id, komponente_id, tag, menge, einheit) values
  ('00000000-0000-4000-e000-000000000601', '00000000-0000-4000-e000-000000000011', '2030-03-06', 3, 'l');
select is(pg_temp.zeile('Test D A'), 'offen/-/1', '3 l geplant, A braucht 4: 1 kg offen');
-- Es fehlen A 4, D 1 (frisch), W 2, B 10 = 17; geplant 3, offen 14
select is(pg_temp.farbe('Test D A'), 'teilweise/3/1/teilweise/3/14', 'Farbe: A teilweise, 3 von 4 kg');
select is((select count(*)::int from kontrolle('2030-03-04', 21) where anlass = 'Test D A' and code = 'kontrolle_fenster_knapp'), 1,
  'Kontrolle: zu wenig ans Lager geplant bleibt ein Hinweis (früher zählte jede Lagerproduktion pauschal)');

update lagerproduktion set menge = 5 where id = '00000000-0000-4000-e000-000000000601';
select is(pg_temp.zeile('Test D A'), 'eingeplant/06.03./0', '5 l am 06.03.: A gedeckt');
select is(pg_temp.zeile('Test D W'), 'offen/-/1', 'W bekommt den Rest von 1 l, 1 kg fehlt');
select is(pg_temp.farbe('Test D A'), 'eingeplant/4/0/teilweise/5/12', 'Farbe: A ganz, das Produkt erst teilweise');
select is(pg_temp.farbe('Test D D'), null, 'Farbe: D frisch, nichts eingeplant');
select is(pg_temp.zeile('Test D D'), 'offen/-/-', 'D bleibt frisch, die Lagerproduktion zählt nicht');
select is(pg_temp.zeile('Test D B'), 'offen/-/10', 'B: 5 l vom 06.03. sind am 15.04. abgelaufen');
select is((select count(*)::int from kontrolle('2030-03-04', 21) where anlass = 'Test D A' and code = 'kontrolle_fenster_knapp'), 0, 'Kontrolle: A eingeplant, kein Hinweis');
select is((select count(*)::int from bedarf_zeilen('2030-03-04', true) where komponente_id = '00000000-0000-4000-e000-000000000011' and deckung is not null), 2,
  'Nur Gedecktes (für Heute): C und A, gleich wie ohne den Schalter');

insert into lagerproduktion (komponente_id, tag, menge, einheit) values
  ('00000000-0000-4000-e000-000000000011', '2030-03-12', 1, 'kg'),
  ('00000000-0000-4000-e000-000000000011', '2030-04-01', 9.9, 'kg');
select is(pg_temp.zeile('Test D W'), 'eingeplant/12.03./0', 'W: 1 l vom 06.03. und 1 kg vom 12.03.');
select is((select deckung || ' ' || eingeplant_am from bedarf_zeilen('2030-03-04') where anlass_id = '00000000-0000-4000-e000-000000000102'), 'eingeplant 2030-04-01',
  'B: 9.9 von 10 kg reicht (Toleranz 2 %)');

-- Alter Termin direkt auf A: gilt als eingeplant und nimmt nichts aus der Lagerproduktion (5 l gehen ganz an W)
insert into produktion_termin (id, komponente_id, anlass_id, tag) values
  ('00000000-0000-4000-e000-000000000701', '00000000-0000-4000-e000-000000000011', '00000000-0000-4000-e000-000000000101', '2030-03-07');
select is((select eigener_termin || ' ' || menge_offen from lager_deckung('2030-03-04') where anlass_id = '00000000-0000-4000-e000-000000000101'), 'true 0', 'A: eigener Termin');
select is((select geplant_am from lager_deckung('2030-03-04') where anlass_id = '00000000-0000-4000-e000-000000000105'), date '2030-03-06', 'W ist damit schon am 06.03. gedeckt');
select is(pg_temp.farbe('Test D A'), 'eingeplant/4/0/teilweise/15.9/1.1', 'Farbe: alter Termin auf A gilt als eingeplant (4 + 2 + 9.9; offen D 1 und B 0.1)');
-- Dazu ein Termin auf D: jetzt ist jeder Bedarf eingeplant (B in der Toleranz)
insert into produktion_termin (id, komponente_id, anlass_id, tag) values
  ('00000000-0000-4000-e000-000000000702', '00000000-0000-4000-e000-000000000011', '00000000-0000-4000-e000-000000000104', '2030-03-08');
select is(pg_temp.farbe('Test D D'), 'eingeplant/1/0/eingeplant/16.9/0.1', 'Farbe: Produkt ganz eingeplant');
delete from produktion_termin where id in ('00000000-0000-4000-e000-000000000701', '00000000-0000-4000-e000-000000000702');

-- Abgehakt ohne Etiketten: 5 l vom 04.03. zählen 7 Tage als Bestand. Bestand 9 → C 3, A 5, W 1 (fehlt 1)
-- (Der Stempel setzt immer den echten Tag, darum hier kurz aus.)
alter table lagerproduktion disable trigger lagerproduktion_stempel;
update lagerproduktion set erledigt_am = '2030-03-04 10:00+01', produziert_am = '2030-03-04' where id = '00000000-0000-4000-e000-000000000601';
alter table lagerproduktion enable trigger lagerproduktion_stempel;
select is((select string_agg(anlass || ' ' || trim_scale(menge_fehlt), ', ' order by datum) from vorausplanung('2030-03-04')
           where anlass in ('Test D C', 'Test D A', 'Test D W')), 'Test D C 0, Test D A 0, Test D W 1', 'Abgehakt ohne Etikett zählt als Bestand');
select is((select menge_im_lager from vorausplanung_produkt('2030-03-04') where produkt_id = '00000000-0000-4000-e000-000000000002'), 9.000, 'Produkt: 4 l Beutel + 5 l ohne Etikett');
select is((select string_agg(count, ' ') from (select count(*)::text as count from lagerproduktion_ohne_etikett('2030-03-11') where produkt_id = '00000000-0000-4000-e000-000000000002'
           union all select count(*)::text from lagerproduktion_ohne_etikett('2030-03-12') where produkt_id = '00000000-0000-4000-e000-000000000002') x), '1 0', '7 Tage lang, danach nicht mehr');

-- Spiel W abgeschlossen (29.12.2026): kein Bedarf mehr; wieder offen: der Bedarf von 2 kg ist wieder da.
update service set abgeschlossen_am = now() where anlass_id = '00000000-0000-4000-e000-000000000105';
select is((select count(*)::int from vorausplanung('2030-03-04') where anlass = 'Test D W'), 0, 'Abgeschlossenes Spiel zählt nicht mehr zum Bedarf');
update service set abgeschlossen_am = null where anlass_id = '00000000-0000-4000-e000-000000000105';
select is((select menge_bedarf from vorausplanung('2030-03-04') where anlass = 'Test D W'), 2.000, 'Wieder offen: 2 kg Bedarf');

-- Heute (echter Tag): der Bedarf von morgen steht als Zeile des Anlasses da, bis Lagerproduktion ihn deckt.
create function pg_temp.heute() returns text language sql as $$
  select string_agg(distinct abhaken, ' ' order by abhaken) from tagesliste((now() at time zone 'Europe/Zurich')::date)
  where komponente_id = '00000000-0000-4000-e000-000000000012' and bereich = 'produktion'
$$;
select is(pg_temp.heute(), 'produktion_anlass', 'Heute: Zeile des Anlasses');
insert into lagerproduktion (komponente_id, tag, menge, einheit)
  select '00000000-0000-4000-e000-000000000012', (now() at time zone 'Europe/Zurich')::date, v.menge, v.einheit
  from einplanen_vorschlag('00000000-0000-4000-e000-000000000012', p_anlass => '00000000-0000-4000-e000-000000000106') v;
select is(pg_temp.heute(), 'lagerproduktion', 'Heute: nur noch die Lagerproduktion, nicht doppelt');
select is((select stand || ' ' || (eingeplant_am = (now() at time zone 'Europe/Zurich')::date) from anlass_produktionsstand where anlass_id = '00000000-0000-4000-e000-000000000106'),
  'offen true', 'Stand pro Anlass: noch offen, aber eingeplant');

select * from finish();
rollback;
