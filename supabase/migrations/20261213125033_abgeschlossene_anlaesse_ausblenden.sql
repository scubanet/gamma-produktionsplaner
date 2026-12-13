-- Abgeschlossene Anlässe verschwinden von den Arbeitslisten (Dominik, 13.12.2026: «Schliesse sämtliche Anlässe bis und
-- mit heute und stelle sicher, dass sie zum Beispiel auf der Packliste nicht mehr ersichtlich sind»).
--
--  1. produktion_checkliste_anlass bekommt die Spalte anlass_status (am Ende angehängt, sonst unverändert).
--     Küchenpass und Produktionsplan («Kleinanlässe») blenden damit durchgeführte und abgerechnete Anlässe aus,
--     statt sie noch 2 Tage nach dem Anlass zu zeigen.
--  2. tagesliste («Heute»): Nicht erledigte Produktion eines durchgeführten oder abgerechneten Anlasses steht nicht
--     mehr als «überfällig» auf der Liste. Erledigte bleiben am Tag ihrer Erledigung sichtbar.
--  3. Die Packliste filtert in der App auf offene Anlässe (anlass_status Option oder Bestätigt). service_auswahl bleibt
--     unverändert, weil Scannen › Rückschub und das Abschliessen offener Kisten die durchgeführten Anlässe brauchen.
--
-- Ersetzt wird nur Text in der heutigen Fassung; trifft eine Ersetzung nicht, bricht die Migration ab.

do $$
declare
  v_def text;
  v_neu text;
begin
  -- 1. Status des Anlasses in der Checkliste der Kleinanlässe
  v_def := pg_get_viewdef('public.produktion_checkliste_anlass'::regclass);
  v_neu := replace(v_def, 'a.vorlauf_tage,', 'a.vorlauf_tage,' || chr(10) || '            a.status,');
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: a.vorlauf_tage nicht gefunden'; end if;
  v_def := v_neu;
  v_neu := replace(v_def, 'END AS haltbar_grundlage' || chr(10) || '   FROM ',
                   'END AS haltbar_grundlage,' || chr(10) || '    n.status AS anlass_status' || chr(10) || '   FROM ');
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: haltbar_grundlage nicht gefunden'; end if;
  execute 'create or replace view public.produktion_checkliste_anlass with (security_invoker = true) as ' || v_neu;

  -- 2. Heute: offene Produktion abgeschlossener Anlässe fällt weg
  v_def := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  v_neu := replace(v_def,
    '  where c.art in (''ok'', ''offen'')' || chr(10),
    '  where c.art in (''ok'', ''offen'')' || chr(10)
      || '    and (c.erledigt_am is not null or c.anlass_status not in (''durchgefuehrt'', ''abgerechnet''))' || chr(10));
  if v_neu = v_def then raise exception 'tagesliste: where c.art nicht gefunden'; end if;
  execute v_neu;
end;
$$;

comment on column public.produktion_checkliste_anlass.anlass_status is
  'Status des Anlasses (bestaetigt, durchgefuehrt). Küchenpass, Produktionsplan und Heute blenden durchgeführte und abgerechnete Anlässe aus (13.12.2026).';
