-- Heute schneller (Durchsicht 12.12.2026, Punkt 3).
-- Bisher rief die Seite «Heute» tagesliste(p_tag) und tagesliste_buendel(p_tag) getrennt auf; tagesliste_buendel rechnet
-- die ganze Tagesliste intern nochmals. Jedes offene Gerät lädt jede Minute neu, also doppelte Last auf der Datenbank.
--
--  1. tagesliste_mit_summen(p_tag): rechnet die Tagesliste einmal und gibt Zeilen und Totale zusammen zurück
--     ({"zeilen": [...], "summen": [...]}). Die Totale entstehen mit genau derselben Abfrage wie in tagesliste_buendel
--     (aus der live gültigen Definition übernommen), nur auf den schon gerechneten Zeilen.
--     tagesliste und tagesliste_buendel bleiben unverändert aufrufbar (ältere App-Stände, Druck).
--  2. tagesliste: Packfortschritt nur für Services der nächsten Tage statt für alle (dieselben Services wie im Teil
--     «Packen», der ohnehin nur Services von heute bis Freitag+Wochenende zeigt). Spart rund 0.1 s pro Aufruf.

-- 1. Tagesliste mit Totalen in einem Aufruf --------------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.tagesliste_buendel(date)'::regprocedure);
  q text;
  alt text := 'from tagesliste(p_tag) z where';
begin
  -- Rumpf der Funktion: zwischen den $function$-Marken.
  q := substring(d from position('$function$' in d) + length('$function$'));
  q := substring(q from 1 for position('$function$' in q) - 1);
  if (length(q) - length(replace(q, alt, ''))) / length(alt) <> 1 then
    raise exception 'tagesliste_buendel: Aufruf von tagesliste nicht genau einmal gefunden, nichts geändert';
  end if;
  q := replace(q, alt, 'from alle z where');

  execute format($f$
create or replace function public.tagesliste_mit_summen(p_tag date default null)
returns jsonb
language sql
stable
set search_path = public
as $body$
with alle as materialized (
  select row_number() over () as n, t.* from tagesliste(p_tag) t
),
summen as (
%s
)
select jsonb_build_object(
  'zeilen', coalesce((select jsonb_agg(to_jsonb(a) - 'n' order by a.n) from alle a), '[]'::jsonb),
  'summen', coalesce((select jsonb_agg(to_jsonb(s)) from summen s), '[]'::jsonb)
)
$body$
$f$, q);
end $$;

comment on function public.tagesliste_mit_summen(date) is
  'Seite Heute: Zeilen von tagesliste(p_tag) und Totale wie tagesliste_buendel(p_tag), die Tagesliste nur einmal gerechnet. Zeilen in der Reihenfolge von tagesliste.';

revoke execute on function public.tagesliste_mit_summen(date) from public, anon;
grant execute on function public.tagesliste_mit_summen(date) to authenticated;

-- 2. tagesliste: Packfortschritt nur für die Services der nächsten Tage ------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  alt text := $r$select * from packliste_fortschritt
),$r$;
  neu text := $r$select * from packliste_fortschritt
  -- nur Services, die im Teil «Packen» vorkommen können (heute bis Freitag+Wochenende, plus 1 Tag wie «services»)
  where service_id in (select sv.id from service sv
                        where sv.datum between coalesce(p_tag, (now() at time zone 'Europe/Zurich')::date)
                                           and coalesce(p_tag, (now() at time zone 'Europe/Zurich')::date) + 3)
),$r$;
begin
  if (length(d) - length(replace(d, alt, ''))) / length(alt) <> 1 then
    raise exception 'tagesliste: Packfortschritt nicht genau einmal gefunden, nichts geändert';
  end if;
  execute replace(d, alt, neu);
end $$;
