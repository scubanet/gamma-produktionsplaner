-- Heute: ein eingeplanter Termin über die ganze Menge ersetzt die Produktionszeile (Hinweis Dominik 05.12.2026,
-- American Soft Dinner Roll stand zweimal: überfällige Zeile vom 06.12. und Termin am 07.12.).
-- Die Zeile der Checkliste erscheint nicht mehr, sobald es für sie einen Termin ohne Menge gibt (offen oder erledigt;
-- erledigt hakt er die Zeile ohnehin ab). Termine mit Teilmenge lassen die Zeile stehen (Rest laut Stand).
-- Der Termin übernimmt Menge, Personen und Zuständigkeit der Zeile.
do $do$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  ersetzungen text[][] := array[
    [$a$  where c.welle_nr > 0
$a$, $a$  where c.welle_nr > 0
    and not exists (select 1 from produktion_termin pt where pt.menge is null and pt.anlass_id is null and pt.saison_id = c.saison_id
                      and pt.welle_nr = c.welle_nr and pt.komponente_id = c.komponente_id)
$a$],
    [$a$  where c.art in ('ok', 'offen')
$a$, $a$  where c.art in ('ok', 'offen')
    and not exists (select 1 from produktion_termin pt where pt.menge is null and pt.anlass_id = c.anlass_id
                      and pt.komponente_id = c.komponente_id)
$a$],
    [$a$select pt.*, pa.menge_total, pa.kategorie, pa.personen_total,$a$,
     $a$select pt.*, pa.menge_total, pa.kategorie, pa.personen_total, pa.einheit_total_pa, pa.zustaendig_pa,$a$],
    [$a$select c.menge as menge_total, c.kategorie,$a$,
     $a$select c.menge as menge_total, c.kategorie, c.einheit_total as einheit_total_pa, c.zustaendig as zustaendig_pa,$a$],
    [$a$'ganze Menge' || coalesce(' (' || menge_text(null, null, x.personen_total) || ')', '')$a$,
     $a$coalesce(menge_text(x.menge_total, x.einheit_total_pa, x.personen_total, x.kategorie = 'Basiskomponenten'), 'ganze Menge')$a$],
    [$a$       null, hr.rolle, null::numeric, x.tag,$a$,
     $a$       x.zustaendig_pa, hr.rolle, null::numeric, x.tag,$a$]
  ];
  i int;
  n int;
begin
  for i in 1 .. array_length(ersetzungen, 1) loop
    n := (length(d) - length(replace(d, ersetzungen[i][1], ''))) / length(ersetzungen[i][1]);
    if n <> 1 then
      raise exception 'Ersetzung % passt %-mal statt einmal', i, n;
    end if;
    d := replace(d, ersetzungen[i][1], ersetzungen[i][2]);
  end loop;
  execute d;
end
$do$;
