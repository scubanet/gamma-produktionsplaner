-- Dominik 31.12.2026: Fehlt beim Packen eine kleine Menge, nur warnen und zulassen; sonst auf ganze Beutel aufrunden.
-- Klein = bis 10 % vom Gesamtgewicht (Dominik 31.12.2026), gerechnet auf den ganzen Bedarf des Produkts in der Lieferung.
-- Der Wert steht nur hier.
create function public.packen_toleranz(p_soll numeric) returns numeric
language sql immutable
set search_path = public
as $$ select coalesce(p_soll, 0) * 0.1 $$;
comment on function public.packen_toleranz(numeric) is 'So viel darf beim Packen einer Lieferung fehlen, ohne dass die Position offen bleibt (10 % vom Bedarf, Entscheid Dominik 31.12.2026). Die App warnt trotzdem.';
revoke all on function public.packen_toleranz(numeric) from public, anon;
grant execute on function public.packen_toleranz(numeric) to authenticated;

do $$
declare
  r record;
  d text;
begin
  for r in
    select * from (values
      ('lieferung_positionen(uuid)', 'case when z.art = ''abhaken'' then z.alle_erledigt else z.zaehlt and coalesce(z.ist >= z.soll, false) end as fertig',
       '(z.art = ''abhaken'' and z.alle_erledigt) or (z.zaehlt and coalesce(z.ist > 0 and z.ist >= z.soll - packen_toleranz(z.soll) or z.soll = 0, false)) as fertig'),
      ('lieferung_positionen(uuid)', 'where y.vorher < z.soll - z.ist)', 'where y.vorher < z.soll - z.ist - packen_toleranz(z.soll))'),
      ('lieferung_positionen(uuid)', 'case when z.art = ''beutel'' then ''im Lager ''',
       'case when f.fertig and z.ist < z.soll then trim_scale(z.soll - z.ist) || '' '' || z.einheit || '' weniger als nötig, gilt als gepackt (bis 10 %)'' end,
                   case when z.art = ''beutel'' and l.noetig > 0 then ''Vorschlag '' || l.noetig || '' ganze Beutel'' end,
                   case when z.art = ''beutel'' then ''im Lager '''),
      -- Nach dem Buchen nachsehen, ob noch etwas fehlt.
      ('lieferung_packen(uuid,text,integer,numeric)', '  return jsonb_build_object(''ergebnis'', ''ok'', ''farbe'', case when v_hinweis is null',
       '  if v_hinweis is null and coalesce(v_drin, 1) > 0 and coalesce(v_menge, 1) > 0 then
    select x.name || '': '' || trim_scale(x.soll - x.ist) || '' '' || x.einheit || case when x.erledigt then '' weniger als nötig, gilt als gepackt.'' else '' fehlen noch.'' end into v_hinweis
    from lieferung_positionen(v_k.lieferung_id) x where x.position_id = p_position and x.zaehlt and x.ist < x.soll;
  end if;
  return jsonb_build_object(''ergebnis'', ''ok'', ''farbe'', case when v_hinweis is null')
    ) v(name, alt, neu)
  loop
    d := pg_get_functiondef(('public.' || r.name)::regprocedure);
    if (length(d) - length(replace(d, r.alt, ''))) / length(r.alt) <> 1 then
      raise exception '%: Stelle «%» kommt nicht genau einmal vor', r.name, left(r.alt, 60);
    end if;
    execute replace(d, r.alt, r.neu);
  end loop;
end $$;
