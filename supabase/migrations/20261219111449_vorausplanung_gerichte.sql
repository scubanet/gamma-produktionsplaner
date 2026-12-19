-- Vorausplanung: in welchen Gerichten ein Produkt eingesetzt wird (Wunsch Dominik 19.12.2026: «Wenn ich zum Beispiel
-- einfach Fenchel sehe, dann weiss ich nicht genau, wo er hinkommt.»)
-- Pro Produkt und Bedarf wie in vorausplanung(): Wellen-Anlass pro Service, Kleinanlass über alle Services.
-- Gerichtsname = Bezeichnung in der Menülinie; der Zusatz « (Aufbau +25 %)» fällt weg, damit dasselbe Gericht nur einmal steht.

create or replace function public.vorausplanung_gerichte(p_heute date)
returns table (produkt_id uuid, anlass_id uuid, service_id uuid, gerichte text[])
language sql
stable
security invoker
set search_path = public
as $$
  with g as (
    select k.produkt_id, a.id as anlass_id,
           case when a.produktion = 'wellen' then s.id end as service_id,
           regexp_replace(mg.bezeichnung, '\s*\(Aufbau \+25 %\)\s*$', '') as gericht,
           min(coalesce(mg.reihenfolge, 0)) as reihe
    from anlass a
    join service s on s.anlass_id = a.id
    join menuelinie_gericht mg on mg.menuelinie_id = s.menuelinie_id
    join menuelinie_komponente mk on mk.linie_gericht_id = mg.id
    join komponente k on k.id = mk.komponente_id and k.produkt_id is not null
    where a.status = 'bestaetigt'
      and (case when a.produktion = 'wellen' then s.datum
                else (select min(s2.datum) from service s2 where s2.anlass_id = a.id) end) >= p_heute
      and nullif(trim(mg.bezeichnung), '') is not null
    group by 1, 2, 3, 4
  )
  select g.produkt_id, g.anlass_id, g.service_id, array_agg(g.gericht order by g.reihe, g.gericht)
  from g
  group by 1, 2, 3;
$$;

comment on function public.vorausplanung_gerichte(date) is 'Vorausplanung (19.12.2026): Gerichte, in denen ein Produkt eingesetzt wird, pro Bedarf wie vorausplanung(): Wellen-Anlass pro Service, Kleinanlass über alle Services (service_id leer). Zusatz «(Aufbau +25 %)» entfernt.';

create or replace view public.vorausplanung_gericht
with (security_invoker = true) as
select * from public.vorausplanung_gerichte((now() at time zone 'Europe/Zurich')::date);

comment on view public.vorausplanung_gericht is 'Gerichte pro Produkt und Bedarf der Vorausplanung (heute in Zürich), siehe Funktion vorausplanung_gerichte.';

revoke all on function public.vorausplanung_gerichte(date) from public, anon;
grant execute on function public.vorausplanung_gerichte(date) to authenticated;
revoke all on public.vorausplanung_gericht from public, anon;
grant select on public.vorausplanung_gericht to authenticated;
