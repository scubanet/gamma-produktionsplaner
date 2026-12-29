-- Abgeschlossene Spiele zählen nicht mehr zum Bedarf (Dominik, 29.12.2026: Spiele 1–10 des Spengler Cup ausbuchen, was
-- fehlt, vergessen).
--
-- Beim Abschliessen gehen die Beutel von «in Kiste» auf «verbraucht». vorausplanung() zählt als gepackt nur Beutel in
-- Kisten: ein am Spieltag abgeschlossenes Spiel stand darum bis Mitternacht wieder mit der ganzen Menge als fehlend auf
-- der Kontrolle und nahm in der Rechnung späteren Anlässen Lagerbestand weg. Services mit abgeschlossen_am fallen jetzt weg.
-- Wird der Anlass wieder geöffnet, ist abgeschlossen_am leer und der Bedarf wieder da.
do $$
declare
  v_def text := pg_get_functiondef('public.vorausplanung(date)'::regprocedure);
  v_neu text;
begin
  v_neu := replace(v_def, '  where w.datum >= p_heute' || chr(10), '  where w.datum >= p_heute and s.abgeschlossen_am is null' || chr(10));
  if v_neu = v_def then raise exception 'vorausplanung: Bedingung für Services nicht gefunden'; end if;
  execute v_neu;
end;
$$;
