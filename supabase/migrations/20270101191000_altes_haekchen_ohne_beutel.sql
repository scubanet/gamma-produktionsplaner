-- Altes Häkchen ohne Beutel deckt keinen Bedarf mehr (01.01.2027). Eine Welle bedient mehrere Anlässe: wer ein Produkt im Dezember für
-- den Spengler Cup abgehakt, aber nie etikettiert hat, hatte damit auch den WEF im Januar als erledigt markiert (5 Produkte,
-- rund 120 kg, z. B. Jasminreis 93.6 kg). Neu gilt ein Häkchen auf einer Welle ohne Beutel noch 7 Tage, gleich wie die abgehakte
-- Lagerproduktion ohne Etikett (lagerproduktion_ohne_etikett). Das Häkchen selbst bleibt. Häkchen auf einem Kleinanlass gehören
-- genau zu diesem Anlass und gelten unverändert.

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
declare
  d text := pg_get_functiondef('public.vorausplanung(date)'::regprocedure);
  c_charge constant text := E'select 1 from charge c where c.saison_id = w.saison_id and c.welle_nr = w.welle_nr and c.komponente_id = w.komponente_id)) as abgehakt,';
begin
  d := pg_temp.ersetze(d, E'(pa.erledigt_am is not null and not exists (\n', E'(pa.erledigt_am is not null and (pa.erledigt_am at time zone ''Europe/Zurich'')::date >= p_heute - 7 and not exists (\n');
  d := pg_temp.ersetze(d, c_charge, c_charge || E'\n         (pa.erledigt_am is not null and (pa.erledigt_am at time zone ''Europe/Zurich'')::date < p_heute - 7 and not exists (\n            '
    || replace(c_charge, 'as abgehakt', 'as altes_haekchen'));
  d := pg_temp.ersetze(d, E'c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)),\n', E'c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)),\n         false,\n');
  d := pg_temp.ersetze(d, 'bool_and(r.abgehakt) as abgehakt,', 'bool_and(r.abgehakt) as abgehakt, bool_or(r.altes_haekchen) as altes_haekchen,');
  d := pg_temp.ersetze(d, E'gilt als erledigt'' end,\n', E'gilt als erledigt'' end,\n         case when f.altes_haekchen and not f.abgehakt then ''im Küchenpass abgehakt, aber seit mehr als 7 Tagen ohne Beutel: zählt nicht mehr (Annahme)'' end,\n');
  execute d;
end $do$;
reset search_path;
