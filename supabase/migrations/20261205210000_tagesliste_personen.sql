-- Heute: bei Anlässen die Anzahl Personen vor das Gewicht (Wunsch Dominik 05.12.2026, z. B. Sandwich Personalessen).
-- Personen = Summe der Portionen der Services des Anlasses für diese Komponente (planung_service_komponente.portionen).
-- Basiskomponenten zeigen zuerst das Gewicht, die Personen in Klammern. Eingeplante Teilmengen rechnen die Personen
-- anteilig um (≈). Wellen (Saison) bleiben beim Gewicht, weil eine Welle mehrere Services mit verschiedenen Gästen deckt.

create function public.menge_text(p_menge numeric, p_einheit text, p_personen numeric,
                                  p_gewicht_zuerst boolean default false, p_ungefaehr boolean default false)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_personen is null or p_personen <= 0 then
      case when p_menge is not null then trim_scale(p_menge) || ' ' || p_einheit end
    else (
      select case
               when p_menge is null then x.p
               when p_gewicht_zuerst then trim_scale(p_menge) || ' ' || p_einheit || ' (für ' || x.p || ')'
               else x.p || ' (' || trim_scale(p_menge) || ' ' || p_einheit || ')'
             end
      from (select case when p_ungefaehr then '≈ ' else '' end
                   || trim_scale(greatest(round(p_personen, case when p_ungefaehr then 0 else 1 end), 1))
                   || case when round(p_personen, 1) <= 1 then ' Person' else ' Personen' end as p) x)
  end
$$;
comment on function public.menge_text(numeric, text, numeric, boolean, boolean) is
  'Mengentext für Heute: «9 Personen (1.35 kg)», bei Basiskomponenten «0.55 kg (für 10 Personen)», ohne Personen nur das Gewicht.';

do $do$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  ersetzungen text[][] := array[
    [$a$         ts.stand_text
  from produktion_checkliste_anlass c
$a$, $a$         ts.stand_text,
         (select sum(sk.portionen) from planung_service_komponente sk
           where sk.anlass_id = c.anlass_id and sk.komponente_id = c.komponente_id) as personen
  from produktion_checkliste_anlass c
$a$],
    [$a$concat_ws(' · ', coalesce(trim_scale(x.menge) || ' ' || x.einheit_total, '[Menge]'), x.anlass, x.stand_text)$a$,
     $a$concat_ws(' · ', coalesce(menge_text(x.menge, x.einheit_total, x.personen, x.kategorie = 'Basiskomponenten'), '[Menge]'), x.anlass, x.stand_text)$a$],
    [$a$' minus Vorlauf'$a$,
     $a$' minus Vorlauf' || case when x.personen > 0 then '; Personen = Portionen der Services laut Planung' else '' end$a$],
    [$a$  select pt.*, z.name as komponente, z.rezept_id,
$a$, $a$  select pt.*, pa.menge_total, pa.kategorie, pa.personen_total, z.name as komponente, z.rezept_id,
$a$],
    [$a$  left join anlass a on a.id = pt.anlass_id
  where pt.tag between$a$, $a$  left join anlass a on a.id = pt.anlass_id
  left join lateral (select c.menge as menge_total, c.kategorie,
                            (select sum(sk.portionen) from planung_service_komponente sk
                              where sk.anlass_id = c.anlass_id and sk.komponente_id = c.komponente_id) as personen_total
                       from produktion_checkliste_anlass c
                      where c.anlass_id = pt.anlass_id and c.komponente_id = pt.komponente_id
                        and c.einheit_total = coalesce(pt.einheit, c.einheit_total)
                      limit 1) pa on true
  where pt.tag between$a$],
    [$a$coalesce(trim_scale(x.menge) || ' ' || x.einheit, 'ganze Menge')$a$,
     $a$coalesce(case when x.menge is null then 'ganze Menge' || coalesce(' (' || menge_text(null, null, x.personen_total) || ')', '')
                     else menge_text(x.menge, x.einheit, x.menge / nullif(x.menge_total, 0) * x.personen_total, x.kategorie = 'Basiskomponenten', true) end,
                'ganze Menge')$a$]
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
