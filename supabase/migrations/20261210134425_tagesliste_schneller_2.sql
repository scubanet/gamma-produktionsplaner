-- Tagesliste schneller, zweiter Schritt (10.12.2026)
--
-- Ursache: tagesliste() brauchte 15 s (Limit für «authenticated» 8 s, Seite «Heute» lud nicht).
-- Jeder Teil allein läuft in 0.05–0.2 s. Mit mehr Daten (WEF 2027, neue Kleinanlässe) schätzt
-- der Planer aber die Views produktion_checkliste, teilproduktion_stand, etikett_vorschlag,
-- etikett_vorschlag_anlass und packliste_fortschritt auf 1 Zeile und rechnet sie in
-- Schleifen viele Male neu.
--
-- Lösung wie am 07.12.: diese fünf Views je einmal als MATERIALIZED-CTE rechnen.
-- Ergebnis zeilengleich (md5 über alle Zeilen alt = neu, 10.12.2026), Laufzeit 1.2 s statt 15 s.

do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
begin
  d := replace(d, 'with ppk as materialized (',
    E'with pc as materialized (\n  select * from produktion_checkliste\n),\n'
    || E'tps as materialized (\n  select * from teilproduktion_stand\n),\n'
    || E'ev as materialized (\n  select * from etikett_vorschlag\n),\n'
    || E'eva as materialized (\n  select * from etikett_vorschlag_anlass\n),\n'
    || E'plf as materialized (\n  select * from packliste_fortschritt\n),\n'
    || 'ppk as materialized (');
  d := replace(d, E'from produktion_checkliste c\n', E'from pc c\n');
  d := replace(d, 'join produktion_checkliste c on', 'join pc c on');
  d := replace(d, 'left join teilproduktion_stand ts', 'left join tps ts');
  d := replace(d, 'from etikett_vorschlag_anlass e', 'from eva e');
  d := replace(d, 'from etikett_vorschlag e', 'from ev e');
  d := replace(d, 'from packliste_fortschritt p', 'from plf p');
  if position('pc as materialized' in d) = 0 then
    raise exception 'tagesliste: Ersatz nicht gefunden';
  end if;
  execute d;
end $$;
