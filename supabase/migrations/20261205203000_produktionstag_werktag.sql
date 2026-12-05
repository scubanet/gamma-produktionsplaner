-- NOCH NICHT EINGESPIELT (wartet auf Dominiks Ja, Stand 05.12.2026). Danach Datei nach der DB-Version umbenennen.
-- Produktionstag von Kleinanlässen nur Montag bis Freitag (Vorgabe Dominik: «GAMMA produziert nur Montag bis Freitag;
-- am Freitag gehört das Wochenende mit auf die Liste»).
--
-- Bisher: Produktionstag = erster Service minus Vorlauf, auch wenn das auf einen Samstag oder Sonntag fiel (Anlass am
-- Sonntag 20.12.2026 mit 1 Tag Vorlauf ergab Samstag 19.12.). Neu wird ein Samstag oder Sonntag auf den Freitag davor
-- vorgezogen. Feiertage kennt die Datenbank nicht.
--
--  1. werktag_bis(datum): Samstag und Sonntag → Freitag davor, sonst unverändert.
--  2. produktion_checkliste_anlass: Produktionstag und geplante Haltbarkeit über werktag_bis.
--  3. einkauf_bedarf, Weg «kleinanlass»: Bedarf am Produktionstag, also ebenfalls über werktag_bis.
--  4. tagesliste: Herleitung nennt die Regel.
--
-- Views und Funktion werden aus ihrer aktuellen Definition umgeschrieben (wie 20261205210000), damit spätere Änderungen
-- daran erhalten bleiben; passt eine Ersetzung nicht genau, bricht die Migration ab.

create function public.werktag_bis(p_datum date)
returns date
language sql
immutable
set search_path = public
as $$
  select case extract(isodow from p_datum)::int when 6 then p_datum - 1 when 7 then p_datum - 2 else p_datum end
$$;
comment on function public.werktag_bis(date) is 'Letzter Produktionstag (Montag bis Freitag) bis zu diesem Datum: Samstag und Sonntag → Freitag davor. Ohne Feiertage.';

do $do$
declare
  d text;
  alt text;
  n int;
begin
  -- 2. Küchenpass Kleinanlässe
  d := pg_get_viewdef('public.produktion_checkliste_anlass'::regclass);
  alt := '(n.erster_service - n.vorlauf_tage)';
  n := (length(d) - length(replace(d, alt, ''))) / length(alt);
  if n <> 2 then
    raise exception 'produktion_checkliste_anlass: Ausdruck passt %-mal statt zweimal', n;
  end if;
  d := replace(d, alt, 'werktag_bis(n.erster_service - n.vorlauf_tage)');
  execute 'create or replace view public.produktion_checkliste_anlass with (security_invoker = true) as ' || d;

  -- 3. Einkauf Kleinanlässe
  d := pg_get_viewdef('public.einkauf_bedarf'::regclass);
  alt := '(( SELECT min(s.datum) AS min';
  n := (length(d) - length(replace(d, alt, ''))) / length(alt);
  if n <> 1 then
    raise exception 'einkauf_bedarf: Ausdruck passt %-mal statt einmal', n;
  end if;
  d := replace(d, alt, 'werktag_bis(( SELECT min(s.datum) AS min');
  execute 'create or replace view public.einkauf_bedarf with (security_invoker = true) as ' || d;

  -- 4. Herleitung in «Heute»
  d := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  alt := $a$' minus Vorlauf' ||$a$;
  n := (length(d) - length(replace(d, alt, ''))) / length(alt);
  if n <> 1 then
    raise exception 'tagesliste: Herleitung passt %-mal statt einmal', n;
  end if;
  d := replace(d, alt, $a$' minus Vorlauf, Samstag und Sonntag auf Freitag vorgezogen' ||$a$);
  execute d;
end
$do$;

comment on view public.produktion_checkliste_anlass is 'Küchenpass «Kleinanlässe»: pro Kleinanlass (bestätigt oder durchgeführt) jede Komponente mit Menge, Produktionstag (erster Service minus Vorlauf, Samstag/Sonntag auf Freitag vorgezogen), Haltbarkeit und Erledigt-Status. art: offen, ok, zukauf, vor_ort.';
