-- Besetzung und Tagesplan (19.12.2026). Tag fest: Mittwoch 06.03.2030.
-- Testdaten:
--   Test Anna (Küche): 08:00–18:00, 60 min Pause → 600 − 60 = 540 min
--   Test Beat (Patisserie): 08:00–12:00, 0 min Pause → 240 min
--   Test Cleo (Küche, Freelancer): nicht eingeteilt, hat aber eine Zuteilung
--   Zeilen der Liste: s1 120 min, s2 ohne Zeit, s3 300 min, s4 300 min, s5 30 min
--   Zuteilung: s1, s2, s3 → Anna; s4 → Beat; s5 → Cleo; «weg» → Anna (Zeile nicht mehr auf der Liste, zählt nicht)
-- Erwartet (von Hand):
--   Anna: zugeteilt 120 + 300 = 420 min, 3 Zeilen, 1 ohne Zeit, frei 540 − 420 = 120, kein Hinweis
--   Beat: zugeteilt 300 > 240 → Hinweis «Mehr zugeteilt …», frei −60
--   Cleo: da = false, Hinweis «Nicht in der Besetzung eingetragen», zugeteilt 30
--   Summe Küche 06.03.: nur Anna = 540 min; Patisserie: Beat = 240 min
--   Woche kopieren 04.03. → 11.03.: 2 Einträge (Anna, Beat); nochmals: 0 (bestehende bleiben)
begin;
select plan(14);

insert into mitarbeiter (id, name, posten, art, reihenfolge) values
  ('00000000-0000-4000-e000-000000000001', 'Test Anna', 'Küche', 'fest', 1),
  ('00000000-0000-4000-e000-000000000002', 'Test Beat', 'Patisserie', 'fest', 2),
  ('00000000-0000-4000-e000-000000000003', 'Test Cleo', 'Küche', 'freelancer', 3);
insert into besetzung (tag, mitarbeiter_id, beginn, ende, pause_min) values
  ('2030-03-06', '00000000-0000-4000-e000-000000000001', '08:00', '18:00', 60),
  ('2030-03-06', '00000000-0000-4000-e000-000000000002', '08:00', '12:00', 0);
insert into tageszuteilung (tag, schluessel, mitarbeiter_id) values
  ('2030-03-06', 's1', '00000000-0000-4000-e000-000000000001'),
  ('2030-03-06', 's2', '00000000-0000-4000-e000-000000000001'),
  ('2030-03-06', 's3', '00000000-0000-4000-e000-000000000001'),
  ('2030-03-06', 'weg', '00000000-0000-4000-e000-000000000001'),
  ('2030-03-06', 's4', '00000000-0000-4000-e000-000000000002'),
  ('2030-03-06', 's5', '00000000-0000-4000-e000-000000000003');

create temp table p on commit drop as
select * from tagesplan_personen('2030-03-06', '[
  {"schluessel": "s1", "aktiv_min": 120},
  {"schluessel": "s2", "aktiv_min": null},
  {"schluessel": "s3", "aktiv_min": 300},
  {"schluessel": "s4", "aktiv_min": 300},
  {"schluessel": "s5", "aktiv_min": 30}
]'::jsonb);

select is((select arbeit_min from besetzung_tag where name = 'Test Anna'), 540, 'Anna: 10 h − 60 min Pause = 540 min');
select is((select herleitung from besetzung_tag where name = 'Test Anna'), '08:00–18:00 = 10 h − 60 min Pause = 9 h', 'Herleitung der Arbeitszeit');
select is((select zugeteilt_min from p where name = 'Test Anna'), 420::numeric, 'Anna: 120 + 300 min zugeteilt, Zeile ohne Zeit und Zeile nicht auf der Liste zählen nicht');
select is((select zeilen from p where name = 'Test Anna'), 3, 'Anna: 3 Zeilen der Liste');
select is((select ohne_zeit from p where name = 'Test Anna'), 1, 'Anna: 1 Zeile ohne Zeit');
select is((select frei_min from p where name = 'Test Anna'), 120::numeric, 'Anna: 540 − 420 = 120 min frei');
select ok((select hinweis is null from p where name = 'Test Anna'), 'Anna: kein Hinweis');
select is((select hinweis from p where name = 'Test Beat'), 'Mehr zugeteilt als Arbeitszeit: verschieben oder Hilfe einplanen', 'Beat: 300 > 240 min ist ein Hinweis');
select is((select frei_min from p where name = 'Test Beat'), -60::numeric, 'Beat: 240 − 300 = −60 min');
select is((select da from p where name = 'Test Cleo'), false, 'Cleo: nicht eingeteilt, erscheint wegen der Zuteilung');
select is((select hinweis from p where name = 'Test Cleo'), 'Nicht in der Besetzung eingetragen', 'Cleo: Hinweis');
select is((select arbeit_min from besetzung_tag_summe where tag = '2030-03-06' and posten = 'Küche'), 540, 'Küche 06.03.: nur Anna, 540 min');
select is(besetzung_kopieren('2030-03-04', '2030-03-11'), 2, 'Woche kopieren: Anna und Beat');
select is(besetzung_kopieren('2030-03-04', '2030-03-11'), 0, 'Nochmals kopieren: bestehende Einträge bleiben');

select * from finish();
rollback;
