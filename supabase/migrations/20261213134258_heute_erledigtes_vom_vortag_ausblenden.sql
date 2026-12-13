-- «Heute»: Was an einem früheren Tag abgehakt wurde, erscheint nicht mehr (13.12.2026)
--
-- Wunsch Dominik: Erledigte Punkte (Beispiel: «Etiketten: Gulaschsuppe» und «Etiketten: Tiger-Milk»,
-- am 10.12. von Hand abgehakt) haben am nächsten Tag nichts mehr auf der Liste zu suchen.
--
-- Ursache: Die Etiketten-Zeile bleibt bis 7 Tage nach der Produktion stehen, solange der Planer
-- Beutel ohne Etikett zählt, und zeigt das frühere Häkchen weiter an. Ähnlich können eine Produktion
-- oder ein Termin, die vor ihrem Tag abgehakt wurden, und von Hand abgehakte Packen-Zeilen stehen bleiben.
--
-- Regel (für alle Zeilen gleich): Ist eine Zeile erledigt und liegt das Erledigt-Datum (Zürcher Zeit)
-- vor dem angezeigten Tag, fällt sie weg. Am selben Tag Abgehaktes bleibt durchgestrichen stehen.
-- Offene und überfällige Zeilen tragen sich weiter wie bisher. Zeilen ohne Erledigt-Zeit
-- (automatisch erledigtes Packen) bleiben unverändert.
--
-- Umsetzung per Textersatz der bestehenden Definition (verträglich mit 20261213140000_mengen_in_kg_und_l).

do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  n text := d;
  bedingung text := $r$not (%1$s.status = 'erledigt' and %1$s.erledigt_am is not null
            and (%1$s.erledigt_am at time zone 'Europe/Zurich')::date < t.tag)$r$;
begin
  if position('erledigt_am at time zone ''Europe/Zurich'')::date < t.tag' in d) > 0 then
    raise notice 'tagesliste: Regel schon vorhanden, nichts geändert';
    return;
  end if;
  n := replace(n,
    E'from alles a\nunion all\n',
    E'from alles a\ncross join t\nwhere ' || format(bedingung, 'a') || E'\nunion all\n');
  n := replace(n,
    E'from termine x cross join t\nleft join rezept_hauptrolle hr on hr.rezept_id = x.rezept_id\n',
    E'from termine x cross join t\nleft join rezept_hauptrolle hr on hr.rezept_id = x.rezept_id\nwhere '
      || replace(format(bedingung, 'x'), 'x.status = ''erledigt'' and ', '') || E'\n');
  if (length(n) - length(replace(n, '::date < t.tag)', ''))) / length('::date < t.tag)') <> 2 then
    raise exception 'tagesliste: Ersetzung nicht gefunden, Funktion unverändert';
  end if;
  execute n;
end $$;
