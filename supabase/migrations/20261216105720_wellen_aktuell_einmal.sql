-- «Heute» schneller: Wellen-Vorschlag nur einmal rechnen (16.12.2026)
--
-- wellen_aktuell las wellen_vorschlag in zwei Teilen der UNION je neu (je ~330 ms). Über planung_bedarf →
-- planung_produktion_komponente (direkt und via planung_produktion_schritt) wurde der Vorschlag so viermal pro
-- Aufruf gerechnet. Neu als MATERIALIZED-CTE: planung_produktion_komponente 1.4 s → 0.25 s.
-- Spalten, Reihenfolge und Zeilen unverändert (geprüft 16.12.: wellen_aktuell, planung_produktion_komponente,
-- tagesliste 17. und 18.12. zeilengleich per EXCEPT ALL).

create or replace view public.wellen_aktuell
with (security_invoker = true)
as
with v as materialized (
  select saison_id, nr, produktion_am, komponente_id, einheit_total, menge from public.wellen_vorschlag
)
select w.saison_id, 'plan'::text as quelle, w.nummer as nr, 'Welle '::text || w.nummer as bezug, w.datum,
       wk.komponente_id, wk.einheit,
       case when v.komponente_id is not null then v.menge else wk.menge end as menge
from public.produktionswelle w
join public.welle_komponente wk on wk.welle_id = w.id
left join v on v.saison_id = w.saison_id and v.komponente_id = wk.komponente_id and v.einheit_total = wk.einheit and v.nr = wk.vorschlag_nr
union all
select v.saison_id, 'vorschlag_neu'::text, 500 + dense_rank() over (partition by v.saison_id order by v.produktion_am)::integer,
       'Neu im Vorschlag, '::text || to_char(v.produktion_am::timestamp with time zone, 'DD.MM.YYYY'::text),
       v.produktion_am, v.komponente_id, v.einheit_total, v.menge
from v
where exists (select 1 from public.produktionswelle w where w.saison_id = v.saison_id)
  and not exists (select 1 from public.produktionswelle w join public.welle_komponente wk on wk.welle_id = w.id
                  where w.saison_id = v.saison_id and wk.komponente_id = v.komponente_id and wk.einheit = v.einheit_total and wk.vorschlag_nr = v.nr)
union all
select v.saison_id, 'vorschlag'::text, dense_rank() over (partition by v.saison_id order by v.produktion_am)::integer,
       'Welle '::text || dense_rank() over (partition by v.saison_id order by v.produktion_am),
       v.produktion_am, v.komponente_id, v.einheit_total, v.menge
from v
where not exists (select 1 from public.produktionswelle w where w.saison_id = v.saison_id);
