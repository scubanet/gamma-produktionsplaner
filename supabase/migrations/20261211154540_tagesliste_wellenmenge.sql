-- Tagesliste: Gesamtmenge bei eingeplanten Wellen (11.12.2026, Wunsch Dominik «Gesamtmenge pro Gericht»)
--
-- Vorher: Ein über «Einplanen» ohne Teilmenge geplanter Wellen-Termin (Spengler Cup, Saison) zeigte auf
-- «Heute» nur «ganze Menge», weil die Menge nur für Anlässe (produktion_checkliste_anlass) gesucht wurde.
-- Neu: Für Wellen-Termine steht die Menge der ganzen Welle aus dem Wellenvorschlag (wie bei den
-- Wellenzeilen ohne Termin, nur Gewicht bzw. Volumen), z. B. «38.25 kg · Winter 2026/27, Welle 1».
-- Fehlt sie im Wellenvorschlag, bleibt «ganze Menge». Herleitung: «Menge = ganze Welle laut Wellenvorschlag».
-- tagesliste_buendel rechnet Wellen schon aus dem Wellenvorschlag, bleibt unverändert.

do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  n text;
begin
  n := replace(d,
    E'coalesce(s.name || \', Welle \' || pt.welle_nr, a.name) as bezug\n  from produktion_termin pt',
    E'coalesce(s.name || \', Welle \' || pt.welle_nr, a.name) as bezug,\n'
    || E'         (select string_agg(trim_scale(round(v.menge, 2)) || \' \' || v.einheit_total, \' + \' order by v.einheit_total)\n'
    || E'            from wv v\n'
    || E'           where pt.anlass_id is null and v.saison_id = pt.saison_id and v.komponente_id = pt.komponente_id\n'
    || E'             and v.nr = pt.welle_nr) as welle_menge\n'
    || E'  from produktion_termin pt');
  n := replace(n,
    $r$x.kategorie = 'Basiskomponenten'), 'ganze Menge')$r$,
    $r$x.kategorie = 'Basiskomponenten'), x.welle_menge, 'ganze Menge')$r$);
  n := replace(n,
    $r$'; abhaken hakt die ganze Zeile ab' end,$r$,
    $r$'; abhaken hakt die ganze Zeile ab' end$r$ || E'\n'
    || $r$         || case when x.menge is null and x.anlass_id is null and x.welle_menge is not null then '; Menge = ganze Welle laut Wellenvorschlag' else '' end,$r$);
  if n = d or position('welle_menge' in n) = 0 or position('x.welle_menge, ''ganze Menge''' in n) = 0
     or position('laut Wellenvorschlag''' in n) = 0 then
    raise exception 'tagesliste: Ersetzung nicht gefunden, Funktion unverändert';
  end if;
  execute n;
end $$;
