-- Durchsicht 04.12.2026, Punkt U9: Dominik hat am 05.12.2026 bestätigt («u9 passt»):
--   Lagerentnahme: ein Beutel nur, wenn mindestens 50 % davon gebraucht werden;
--   «Läuft ab»: Warnung ab 2 Tagen vor «verbrauchen bis»;
--   Gruppierung der Liste nach Person (sonst Rolle) – so gebaut, keine Änderung nötig.
-- Die Herleitungen tragen darum nicht mehr «Annahme» bzw. «Angabe Dominik offen».
-- «Auftauen / Entnahme am Vortag des Services» bleibt Annahme (nicht Teil von U9).

do $$
declare
  r record;
  d text;
begin
  for r in
    select * from (values
      ('public.lager_entnahme(date, date, numeric)', $a$'Annahme: Beutel mit frühestem Ablauf zuerst, ein Beutel nur, wenn mindestens '$a$,
                                                     $b$'Regel (Dominik 05.12.2026): Beutel mit frühestem Ablauf zuerst, ein Beutel nur, wenn mindestens '$b$),
      ('public.tagesliste(date)',                    $a$(Standard, Angabe Dominik offen)$a$,
                                                     $b$(Angabe Dominik 05.12.2026)$b$)
    ) v(fn, alt, neu)
  loop
    d := pg_get_functiondef(r.fn::regprocedure);
    if (length(d) - length(replace(d, r.alt, ''))) / length(r.alt) <> 1 then
      raise exception 'Funktion %: Text % kommt nicht genau einmal vor', r.fn, r.alt;
    end if;
    execute replace(d, r.alt, r.neu);
  end loop;
end $$;

comment on function public.lager_entnahme(date, date, numeric) is 'Lagerentnahme pro Service und Produkt passend zum Bedarf (Wunsch Dominik 04.12.2026: für 20 Personen keinen 2-l-Beutel aus dem TK): frühester Ablauf zuerst, ein Beutel nur, wenn mindestens p_mindest davon gebraucht wird (0.5, bestätigt von Dominik 05.12.2026).';
