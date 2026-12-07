-- Tagesliste schneller (07.12.2026)
--
-- Ursache: tagesliste() und tagesliste_buendel() fragten pro Zeile erneut die Views
-- produktion_checkliste_anlass, planung_service_komponente, planung_produktion_komponente
-- und wellen_vorschlag ab (korrelierte Unterabfragen). Jede Abfrage rechnet die ganze View
-- (30–170 ms), bei 70 Zeilen kamen 1.5–4.5 s zusammen. Laufen mehrere Aufrufe gleichzeitig
-- (Heute + Totale, mehrere Geräte), überschreiten sie das Limit von 8 s für «authenticated»
-- und die Seite «Heute» zeigt «Nicht geladen».
--
-- Lösung: die vier Views je einmal als MATERIALIZED-CTE rechnen und in den Unterabfragen
-- diese CTEs verwenden. Ergebnis zeilengleich (geprüft mit EXCEPT ALL für Montag und Freitag),
-- Laufzeit 0.5–0.8 s.
--
-- Umsetzung per Textersatz der bestehenden Definition, damit die Funktionen sonst unverändert bleiben.

do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
begin
  d := replace(d, E'with t0 as (', E'with ppk as materialized (\n  select saison_id, komponente_id, bezug_typ, bezug, bedarf_am, aktiv_min from planung_produktion_komponente\n),\npca as materialized (\n  select * from produktion_checkliste_anlass\n),\npsk as materialized (\n  select anlass_id, komponente_id, sum(portionen) as portionen from planung_service_komponente group by anlass_id, komponente_id\n),\nwv as materialized (\n  select saison_id, komponente_id, nr, menge, einheit_total from wellen_vorschlag\n),\nt0 as (');
  d := replace(d, 'from wellen_vorschlag v', 'from wv v');
  d := replace(d, 'from planung_produktion_komponente pk', 'from ppk pk');
  d := replace(d, 'sum(sk.portionen) from planung_service_komponente sk', 'sum(sk.portionen) from psk sk');
  d := replace(d, 'from produktion_checkliste_anlass c', 'from pca c');
  d := replace(d, 'join produktion_checkliste_anlass c', 'join pca c');
  if position('ppk as materialized' in d) = 0 then
    raise exception 'tagesliste: Ersatz nicht gefunden';
  end if;
  execute d;
end $$;

do $$
declare
  d text := pg_get_functiondef('public.tagesliste_buendel(date)'::regprocedure);
begin
  d := replace(d, E'with z as (', E'with pca as materialized (\n  select anlass_id, komponente_id, menge, einheit_total, kategorie from produktion_checkliste_anlass\n),\npsk as materialized (\n  select anlass_id, komponente_id, sum(portionen) as portionen from planung_service_komponente group by anlass_id, komponente_id\n),\nwv as materialized (\n  select saison_id, komponente_id, nr, menge, einheit_total from wellen_vorschlag\n),\nz as (');
  d := replace(d, 'from produktion_checkliste_anlass c', 'from pca c');
  d := replace(d, 'from planung_service_komponente sk', 'from psk sk');
  d := replace(d, 'from wellen_vorschlag v', 'from wv v');
  if position('pca as materialized' in d) = 0 then
    raise exception 'tagesliste_buendel: Ersatz nicht gefunden';
  end if;
  execute d;
end $$;
