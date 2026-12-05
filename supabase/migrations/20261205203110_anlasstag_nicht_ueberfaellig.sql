-- «Heute»: Produktion für einen Kleinanlass gilt bis und mit Anlasstag nicht als überfällig (Dominik 05.12.2026:
-- «alles bleibt auf der Produktionsliste des Vortages, aber wir drücken ein Auge zu, wenn etwas erst am Morgen des
-- Anlasstages gemacht wird»). Die Zeile steht weiter am Produktionstag (Vortag bzw. Freitag) und bleibt danach auf der
-- Liste, solange sie offen ist; die Marke «überfällig» kommt erst am Tag nach dem ersten Service.
-- Wellen (Saison) und eingeplante Termine bleiben unverändert.

do $do$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  ersetzungen text[][] := array[
    [$a$when x.produktion_am < t.tag then 'ueberfaellig' else 'offen' end,
       x.erledigt_am, 'produktion_anlass'$a$,
     $a$when x.produktion_am < t.tag and t.tag > x.anlass_datum then 'ueberfaellig' else 'offen' end,
       x.erledigt_am, 'produktion_anlass'$a$],
    [$a$' minus Vorlauf, Samstag und Sonntag auf Freitag vorgezogen' ||$a$,
     $a$' minus Vorlauf, Samstag und Sonntag auf Freitag vorgezogen; bis und mit Anlasstag nicht überfällig (am Morgen frisch zubereiten ist zulässig)' ||$a$]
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
