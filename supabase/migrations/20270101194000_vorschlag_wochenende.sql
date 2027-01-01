-- Zu spät Erkanntes gehört vor den Anlass (01.01.2027).
-- Bisher begann der Vorschlag am Wochenende erst am Montag. Was für einen Anlass am Sonntag noch fehlt, landete so auf dem Tag danach.
-- Neu beginnt er am ersten planbaren Tag. Auf einen Samstag oder Sonntag kommt nur, was sonst zu spät wäre; alles andere bleibt auf Werktagen.
do $do$
declare
  d text := pg_get_functiondef('public.produktion_vorschlag(date,date)'::regprocedure);
  c_alt constant text := E'  -- erster planbarer Werktag\n  v_ab := v_ab + case extract(isodow from v_ab)::integer when 6 then 2 when 7 then 1 else 0 end;\n';
begin
  if (length(d) - length(replace(d, c_alt, ''))) / length(c_alt) <> 1 then raise exception 'Stelle nicht genau einmal gefunden'; end if;
  execute replace(d, c_alt, '');
end $do$;
