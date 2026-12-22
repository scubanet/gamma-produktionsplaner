-- Stand pro Anlass: zu welchem Gericht eine Komponente gehört (Wunsch Dominik 22.12.2026: «in der detaillierten Liste
-- beispielsweise Fenchel, Basiskomponente und zu welchem Gericht das es gehört»).
-- Pro Anlass und Komponente alle Gerichte der Menülinien, die im Anlass einen Service haben, nach Datum des ersten
-- Service und Reihenfolge in der Menülinie. Gerichtsname wie in vorausplanung_gerichte: Bezeichnung der Menülinie ohne
-- den Zusatz « (Aufbau +25 %)», dasselbe Gericht steht nur einmal. Eigene View, damit anlass_produktionsstand
-- unverändert bleibt.

create or replace view public.anlass_komponente_gericht
with (security_invoker = true) as
with g as (
  select s.anlass_id, mk.komponente_id,
         regexp_replace(mg.bezeichnung, '\s*\(Aufbau \+25 %\)\s*$', '') as gericht,
         min(s.datum) as datum,
         min(coalesce(mg.reihenfolge, 0)) as reihe
  from public.service s
  join public.menuelinie_gericht mg on mg.menuelinie_id = s.menuelinie_id
  join public.menuelinie_komponente mk on mk.linie_gericht_id = mg.id
  where mk.komponente_id is not null
    and nullif(trim(mg.bezeichnung), '') is not null
  group by 1, 2, 3
)
select g.anlass_id, g.komponente_id, array_agg(g.gericht order by g.datum nulls last, g.reihe, g.gericht) as gerichte
from g
group by 1, 2;

comment on view public.anlass_komponente_gericht is 'Stand pro Anlass (22.12.2026): Gerichte pro Anlass und Komponente, nach Datum des ersten Service und Reihenfolge der Menülinie; Zusatz «(Aufbau +25 %)» entfernt.';

revoke all on public.anlass_komponente_gericht from public, anon;
grant select on public.anlass_komponente_gericht to authenticated;
