-- Ort pro Service (01.01.2027): ein Anlass kann an einem Tag mehrere Abladestellen haben (WEF: Kurpark, Time-Out, HCD, Ice Village).
-- Bisher galt der Ort des Anlasses, darum war ein ganzer WEF-Tag eine einzige Lieferung mit einer Packliste. Leer = Ort des Anlasses.

alter table public.service add column if not exists ort text;
comment on column public.service.ort is 'Abladestelle dieses Services, wenn sie vom Ort des Anlasses abweicht. Gleicher Transporttag und gleicher Ort ergeben eine Lieferung.';

-- Ersetzt eine Stelle im Live-Text und bricht ab, wenn sie nicht genau einmal vorkommt.
create or replace function pg_temp.ersetze(d text, alt text, neu text) returns text language plpgsql as $$
begin
  if (length(d) - length(replace(d, alt, ''))) / length(alt) <> 1 then
    raise exception 'Stelle nicht genau einmal gefunden: %', left(alt, 80);
  end if;
  return replace(d, alt, neu);
end $$;
-- pg_get_viewdef lässt das Schema nur weg, wenn public im Suchpfad liegt.
set search_path = public, extensions;
do $do$
declare d text;
begin
  d := pg_get_viewdef('public.lieferung_auswahl'::regclass, true);
  d := pg_temp.ersetze(d, 'NULLIF(btrim(a.ort), ''''::text) AS ort', 'COALESCE(NULLIF(btrim(sv.ort), ''''::text), NULLIF(btrim(a.ort), ''''::text)) AS ort');
  execute 'create or replace view public.lieferung_auswahl with (security_invoker = true) as ' || d;
  d := pg_get_functiondef('public.lieferung_oeffnen(uuid[])'::regprocedure);
  d := pg_temp.ersetze(d, '(array_agg(btrim(a.ort) order by s.datum, s.reihenfolge, s.id) filter (where btrim(a.ort) <> ''''))[1]', '(array_agg(o.ort order by s.datum, s.reihenfolge, s.id) filter (where o.ort is not null))[1]');
  d := pg_temp.ersetze(d, 'from service s join anlass a on a.id = s.anlass_id where s.id = any (p_services);',
    E'from service s join anlass a on a.id = s.anlass_id\n    cross join lateral (select coalesce(nullif(btrim(s.ort), ''''), nullif(btrim(a.ort), '''')) as ort) o\n    where s.id = any (p_services);');
  execute d;
end $do$;
reset search_path;

comment on view public.lieferung_auswahl is 'Lieferungen zum Packen. lieferung_id leer = Vorschlag: bestätigte, nicht abgeschlossene Services mit gleichem Transporttag und gleichem Ort (Ort des Services, sonst des Anlasses; ohne Ort: gleicher Anlass).';
