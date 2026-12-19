-- Kontrolle vor dem Etikettendruck: Herkunft der Haltbarkeit (View etikett_haltbarkeit).
-- Standardwerte der Herstellarten aus produktionssystem: Frisch 3 Tage, SV 21 Tage, TK 180 Tage.
-- Läuft in einer Transaktion und wird am Schluss zurückgerollt.
begin;
select plan(11);

-- Die Prüfung läuft auf dem Schema ohne Stammdaten: die drei Herstellarten mit ihren Standardwerten anlegen (live gleich).
insert into produktionssystem (code, name, haltbarkeit_tage, reihenfolge) values
  ('Frisch', 'Frisch', 3, 901), ('SV', 'Sous-vide', 21, 902), ('TK', 'Tiefkühlen', 180, 903)
on conflict (code) do nothing;
insert into kategorie (code, reihenfolge) values ('Test', 9999);
insert into kollektion (id, name) values ('00000000-0000-4000-a000-000000000001', 'Test Kollektion');
insert into komponente (id, kollektion_id, kategorie, quelle_zeile, name, produktion, lager_tage, lager_tk, cf_stufe) values
  -- Frisch ohne eigenen Wert: automatisch 3 Tage → Warnung
  ('00000000-0000-4000-a000-000000000021', '00000000-0000-4000-a000-000000000001', 'Test', 1, 'Test Frisch Standard', array['Frisch'], null, false, 1),
  -- Frisch mit eigenem Wert 5 Tage → keine Warnung
  ('00000000-0000-4000-a000-000000000022', '00000000-0000-4000-a000-000000000001', 'Test', 2, 'Test Frisch eigener Wert', array['Frisch'], 5, false, 1),
  -- SV + Frisch ohne eigenen Wert: max(21, 3) = 21 Tage → keine Warnung
  ('00000000-0000-4000-a000-000000000023', '00000000-0000-4000-a000-000000000001', 'Test', 3, 'Test SV', array['SV', 'Frisch'], null, false, 1),
  -- Frisch, gelagert TK: 180 Tage → keine Warnung
  ('00000000-0000-4000-a000-000000000024', '00000000-0000-4000-a000-000000000001', 'Test', 4, 'Test TK', array['Frisch'], null, true, 1),
  -- Zukauf (CF 4) → keine Haltbarkeit, keine Warnung
  ('00000000-0000-4000-a000-000000000025', '00000000-0000-4000-a000-000000000001', 'Test', 5, 'Test Zukauf', array['Frisch'], null, false, 4);

select is((select quelle from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000021'), 'herstellart', 'Frisch ohne Wert: Quelle Herstellart');
select is((select haltbarkeit_tage from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000021'), 3, 'Frisch ohne Wert: 3 Tage');
select ok((select standard_kurz from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000021'), 'Frisch ohne Wert: Warnung Standard 3 Tage');
select is((select quelle from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000022'), 'eigener_wert', 'Eigener Wert: Quelle eigener Wert');
select ok(not (select standard_kurz from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000022'), 'Eigener Wert 5 Tage: keine Warnung');
select is((select haltbarkeit_tage from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000023'), 21, 'SV + Frisch: 21 Tage');
select ok(not (select standard_kurz from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000023'), 'SV + Frisch: keine Warnung');
select is((select quelle from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000024'), 'tk', 'TK: Quelle TK');
select ok(not (select standard_kurz from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000024'), 'TK: keine Warnung');
select is((select quelle from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000025'), 'zukauf', 'CF 4: Zukauf');
select ok(not (select standard_kurz from etikett_haltbarkeit where komponente_id = '00000000-0000-4000-a000-000000000025'), 'Zukauf: keine Warnung');

select * from finish();
rollback;
