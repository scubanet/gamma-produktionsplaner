-- Heute: Total, wenn dasselbe Produkt am selben Tag für mehrere Anlässe oder Wellen produziert wird (Wunsch Dominik 06.12.2026,
-- «besser ersichtlich»). Die App zeigt eine Karte mit dem Total oben und den Anlässen darunter; das Total rechnet die Datenbank.
-- Grundlage sind die Produktionszeilen von tagesliste(p_tag) mit derselben Komponente:
--   Anlass:   produktion_checkliste_anlass.menge (Einheit der Zeile), Personen = Portionen der Services laut Planung
--   Welle:    wellen_vorschlag.menge (Einheit der Zeile), ohne Personen
--   Termin:   eingeplante Menge (Personen anteilig) oder ohne Menge die ganze Menge der Zeile; ein doppelt eingeplanter
--             Termin ohne Menge für dieselbe Zeile zählt nur einmal.
-- Verschiedene Einheiten werden nicht zusammengezählt (Total leer, Herleitung nennt die Einheiten).

create function public.tagesliste_buendel(p_tag date default null)
returns table (komponente_id uuid, zeilen int, anlaesse int, total text, herleitung text)
language sql
stable
set search_path = public
as $$
with z as (
  select * from tagesliste(p_tag) z where z.bereich = 'produktion' and z.komponente_id is not null
),
m as (
  select z.schluessel, z.komponente_id, z.anlass_id, z.saison_id, z.welle_nr, x.menge, x.einheit, x.personen, x.basis, x.gleiche
  from z
  left join produktion_termin pt on pt.id = z.termin_id
  left join lateral (
    select a.menge, a.einheit, a.personen, a.basis,
           case when z.abhaken = 'termin' and pt.menge is null
                then 'ganz|' || z.komponente_id || '|' || coalesce(pt.anlass_id::text, pt.saison_id || '|' || pt.welle_nr) end as gleiche
    from (
      -- Kleinanlass (Zeile oder Termin)
      select case when z.abhaken = 'termin' and pt.menge is not null then pt.menge else c.menge end as menge,
             coalesce(case when z.abhaken = 'termin' and pt.menge is not null then pt.einheit end, c.einheit_total) as einheit,
             case when z.abhaken = 'termin' and pt.menge is not null
                  then pt.menge / nullif(c.menge, 0) * p.personen else p.personen end as personen,
             c.kategorie = 'Basiskomponenten' as basis
      from (select c.menge, c.einheit_total, c.kategorie
              from produktion_checkliste_anlass c
             where z.anlass_id is not null and c.anlass_id = z.anlass_id and c.komponente_id = z.komponente_id
               and c.einheit_total = coalesce(pt.einheit, z.einheit, c.einheit_total)
             limit 1) c
      cross join lateral (select sum(sk.portionen) as personen from planung_service_komponente sk
                           where sk.anlass_id = z.anlass_id and sk.komponente_id = z.komponente_id) p
      union all
      -- Welle der Saison (Zeile oder Termin)
      select case when z.abhaken = 'termin' and pt.menge is not null then pt.menge else v.menge end,
             coalesce(case when z.abhaken = 'termin' and pt.menge is not null then pt.einheit end, v.einheit_total),
             null::numeric, false
      from (select sum(v.menge) as menge, min(v.einheit_total) as einheit_total, count(distinct v.einheit_total) as einheiten
              from wellen_vorschlag v
             where z.anlass_id is null and z.saison_id is not null
               and v.saison_id = z.saison_id and v.komponente_id = z.komponente_id and v.nr = z.welle_nr) v
      where v.einheiten = 1
    ) a
    limit 1
  ) x on true
),
eindeutig as (
  -- doppelt eingeplante Termine ohne Menge nur einmal zählen
  select distinct on (coalesce(m.gleiche, m.schluessel)) m.*
  from m
  order by coalesce(m.gleiche, m.schluessel), m.schluessel
)
select z.komponente_id,
       count(*)::int as zeilen,
       count(distinct coalesce(z.anlass_id::text, z.saison_id || '|' || z.welle_nr))::int as anlaesse,
       case when count(distinct e.einheit) = 1 and count(e.menge) = count(e.schluessel) then
         menge_text(round(sum(e.menge), 3), min(e.einheit),
                    case when count(e.personen) = count(e.schluessel) then sum(e.personen) end,
                    bool_or(e.basis), bool_or(e.personen is not null and e.personen <> round(e.personen)))
       end as total,
       case when count(distinct e.einheit) = 1 and count(e.menge) = count(e.schluessel) then
         case when count(e.schluessel) = 1 then 'Menge der Zeile: ' else 'Summe von ' || count(e.schluessel) || ' Zeilen: ' end
           || string_agg(trim_scale(round(e.menge, 3)) || ' ' || e.einheit, ' + ' order by e.schluessel)
           || case when count(e.personen) = count(e.schluessel) then '; Personen = Summe der Portionen laut Planung' else '' end
           || case when count(e.schluessel) < count(*) then '; doppelt eingeplanter Termin nur einmal gezählt' else '' end
       when count(distinct e.einheit) > 1 then
         'Kein Total: verschiedene Einheiten (' || string_agg(distinct e.einheit, ', ') || ')'
       else 'Kein Total: Menge fehlt bei mindestens einer Zeile' end as herleitung
from z
left join eindeutig e on e.schluessel = z.schluessel
group by z.komponente_id
having count(*) > 1
$$;

comment on function public.tagesliste_buendel(date) is
  'Heute: Total pro Komponente, wenn sie in tagesliste(p_tag) mehrfach in der Produktion steht (mehrere Anlässe, Wellen oder Termine).';

revoke execute on function public.tagesliste_buendel(date) from public, anon;
grant execute on function public.tagesliste_buendel(date) to authenticated;
