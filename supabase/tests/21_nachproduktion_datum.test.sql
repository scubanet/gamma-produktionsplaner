-- Nachproduktion mit dem aktuellen Produktionsdatum (26.12.2026). Produkt mit 21 Tagen Haltbarkeit, Tage relativ zu heute (H).
--   Welle, abgehakt H−13, erste 2 Beutel ohne Datum           → produziert H−13, verbrauchen bis H−13+21 = H+8
--   gleichentags 1 weiterer Beutel                            → gleiche Charge, H−13
--   diese Beutel sind von H−13, heute 3 weitere ohne Datum     → neue Charge, produziert H, verbrauchen bis H+21
--   Ersatz-Etikett mit Datum H−13 von Hand                     → bestehende Charge, H+8; morgen als Datum → Fehler
--   Kleinanlass, Teilmenge und Lagerproduktion H−10: erster Druck H−10, Nachproduktion heute H
begin;
select plan(17);

insert into auth.users (id) values ('00000000-0000-4000-d100-0000000000ff');
insert into app_planer (user_id) values ('00000000-0000-4000-d100-0000000000ff');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-d100-0000000000ff","role":"authenticated"}', true);
create temp table t on commit drop as select (now() at time zone 'Europe/Zurich')::date as h;

insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values ('SV', 'Sous-vide', 21, 99) on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test Nach', 9995);
insert into kollektion (id, name) values ('00000000-0000-4000-d100-000000000001', 'Test Kollektion Nachproduktion');
insert into produkt (id, nr, name, kategorie) values ('00000000-0000-4000-d100-000000000002', 99951, 'Test Preiselbeergel', 'Test Nach');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_0_2, lager_tage, produkt_id) values
  ('00000000-0000-4000-d100-000000000011', '00000000-0000-4000-d100-000000000001', 'Test Nach', 1, 'Test Preiselbeergel', array['SV'], true, 21, '00000000-0000-4000-d100-000000000002');
insert into saison (id, name) values ('00000000-0000-4000-d100-000000000021', 'Test Saison Nachproduktion');
insert into anlass (id, name, status, produktion, vorlauf_tage) values ('00000000-0000-4000-d100-000000000031', 'Test Anlass Nachproduktion', 'bestaetigt', 'anlass', 1);

-- Der Stempel setzt beim Abhaken immer heute: für Zeilen von früher ausschalten.
alter table produktion_aufgabe disable trigger user;
alter table produktion_aufgabe_anlass disable trigger user;
insert into produktion_aufgabe (saison_id, komponente_id, welle_nr, erledigt_am, produziert_am)
  select '00000000-0000-4000-d100-000000000021', '00000000-0000-4000-d100-000000000011', 1, now() - interval '13 days', h - 13 from t;
insert into produktion_aufgabe_anlass (anlass_id, komponente_id, erledigt_am, produziert_am)
  select '00000000-0000-4000-d100-000000000031', '00000000-0000-4000-d100-000000000011', now() - interval '10 days', h - 10 from t;
insert into teilproduktion (id, komponente_id, saison_id, welle_nr, menge, einheit, produziert_am)
  select '00000000-0000-4000-d100-000000000041', '00000000-0000-4000-d100-000000000011', '00000000-0000-4000-d100-000000000021', 2, 5, 'kg', h - 10 from t;
insert into lagerproduktion (id, komponente_id, tag, menge, einheit, erledigt_am, produziert_am)
  select '00000000-0000-4000-d100-000000000051', '00000000-0000-4000-d100-000000000011', h - 10, 5, 'kg', now() - interval '10 days', h - 10 from t;

-- Welle: erster Druck
create temp table w1 on commit drop as select etiketten_erstellen('00000000-0000-4000-d100-000000000021', '00000000-0000-4000-d100-000000000011', 1, 2, 1, 'kg') as r;
select is((select (r->>'produziert_am')::date from w1), (select h - 13 from t), 'Erste Etiketten: Tag des Abhakens');
select is((select (r->>'verbrauchen_bis')::date from w1), (select h + 8 from t), 'H−13 + 21 Tage = H+8');
create temp table w2 on commit drop as select etiketten_erstellen('00000000-0000-4000-d100-000000000021', '00000000-0000-4000-d100-000000000011', 1, 1, 1, 'kg') as r;
select is((select r->>'charge_id' from w2), (select r->>'charge_id' from w1), 'Weitere am selben Tag gedruckt: gleiche Charge');

-- Die ersten Beutel sind von früher: ab jetzt Nachproduktion
update lagereinheit set erstellt_am = now() - interval '13 days' where charge_id = (select (r->>'charge_id')::uuid from w1);
create temp table v on commit drop as
  select * from etikett_produktionstag('00000000-0000-4000-d100-000000000011', p_saison => '00000000-0000-4000-d100-000000000021', p_welle => 1);
select ok((select v.nachproduktion and v.tag_zeile = t.h - 13 and v.tag = t.h and v.verbrauchen_bis = t.h + 21 from v, t), 'Vorschlag: Nachproduktion heute, haltbar bis H+21');
select is((select x.verbrauchen_bis from t, etikett_produktionstag('00000000-0000-4000-d100-000000000011', p_saison => '00000000-0000-4000-d100-000000000021', p_welle => 1, p_tag => t.h - 13) x),
          (select h + 8 from t), 'Früherer Tag gewählt: Datum der bestehenden Charge');
create temp table w3 on commit drop as select etiketten_erstellen('00000000-0000-4000-d100-000000000021', '00000000-0000-4000-d100-000000000011', 1, 3, 1, 'kg') as r;
select is((select (r->>'produziert_am')::date from w3), (select h from t), 'Nachproduktion: heute produziert');
select is((select (r->>'verbrauchen_bis')::date from w3), (select h + 21 from t), 'Nachproduktion: haltbar ab heute');
select isnt((select r->>'charge_id' from w3), (select r->>'charge_id' from w1), 'Eigene Charge');
select ok((select c.produziert_am = t.h - 13 and c.verbrauchen_bis = t.h + 8 and (select count(*) from lagereinheit e where e.charge_id = c.id) = 3
           from charge c, t where c.id = (select (r->>'charge_id')::uuid from w1)), 'Bestehende Charge und Beutel unverändert');
select is((select datum_annahme from charge where id = (select (r->>'charge_id')::uuid from w3)), false, 'Heute ist keine Annahme');

-- Ersatz-Etikett mit dem früheren Tag, und kein Datum in der Zukunft
select is((select etiketten_erstellen('00000000-0000-4000-d100-000000000021', '00000000-0000-4000-d100-000000000011', 1, 1, 1, 'kg', h - 13)->>'charge_id' from t),
          (select r->>'charge_id' from w1), 'Früherer Tag von Hand: bestehende Charge');
select throws_ok($$select etiketten_erstellen('00000000-0000-4000-d100-000000000021', '00000000-0000-4000-d100-000000000011', 1, 1, 1, 'kg', (select h + 1 from t))$$, '23514', null, 'Morgen geht nicht');

-- Kleinanlass
create temp table a1 on commit drop as select etiketten_erstellen_anlass('00000000-0000-4000-d100-000000000031', '00000000-0000-4000-d100-000000000011', 1, 1, 'kg') as r;
update lagereinheit set erstellt_am = now() - interval '9 days' where charge_id = (select (r->>'charge_id')::uuid from a1);
select is((select array[(a1.r->>'produziert_am')::date, (etiketten_erstellen_anlass('00000000-0000-4000-d100-000000000031', '00000000-0000-4000-d100-000000000011', 1, 1, 'kg')->>'produziert_am')::date] from a1),
          (select array[h - 10, h] from t), 'Kleinanlass: zuerst H−10, Nachproduktion heute');

-- Teilmenge
create temp table t1 on commit drop as select etiketten_erstellen_teil('00000000-0000-4000-d100-000000000041', 1, 1) as r;
update lagereinheit set erstellt_am = now() - interval '9 days' where charge_id = (select (r->>'charge_id')::uuid from t1);
select is((select array[(t1.r->>'produziert_am')::date, (etiketten_erstellen_teil('00000000-0000-4000-d100-000000000041', 1, 1)->>'produziert_am')::date] from t1),
          (select array[h - 10, h] from t), 'Teilmenge: zuerst H−10, Nachproduktion heute');

-- Lagerproduktion; ausgebuchte Beutel zählen nicht als schon produziert
create temp table l1 on commit drop as select etiketten_erstellen_lager('00000000-0000-4000-d100-000000000051', 1, 1, 'kg') as r;
update lagereinheit set erstellt_am = now() - interval '9 days', zustand = 'entsorgt' where charge_id = (select (r->>'charge_id')::uuid from l1);
select is((select nachproduktion from etikett_produktionstag('00000000-0000-4000-d100-000000000011', p_lagerproduktion => '00000000-0000-4000-d100-000000000051')), false, 'Alle Beutel ausgebucht: Tag der Zeile');
update lagereinheit set zustand = 'im_lager' where charge_id = (select (r->>'charge_id')::uuid from l1);
create temp table l2 on commit drop as select etiketten_erstellen_lager('00000000-0000-4000-d100-000000000051', 1, 1, 'kg') as r;
select is((select array[(l1.r->>'produziert_am')::date, (l2.r->>'produziert_am')::date] from l1, l2), (select array[h - 10, h] from t), 'Lagerproduktion: zuerst H−10, Nachproduktion heute');
select is((select (r->>'verbrauchen_bis')::date from l2), (select h + 21 from t), 'Lagerproduktion: haltbar ab heute');

select * from finish();
rollback;
