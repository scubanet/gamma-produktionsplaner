-- Die Patisserie packt selbständig (Dominik 31.12.2026): «Alles auf den Rollwagen» gilt getrennt für Küche und Patisserie.
drop function public.lieferung_alles_packen(uuid);
create function public.lieferung_alles_packen(p_kiste uuid, p_patisserie boolean default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_l uuid;
  r record;
  a jsonb;
  v_n integer := 0;
  v_fehlt jsonb;
  v_pat text[];
  v_knapp text;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  select k.lieferung_id into v_l from kiste k where k.id = p_kiste and k.traeger;
  if v_l is null then raise exception 'Rollwagen nicht gefunden.' using errcode = 'P0002'; end if;
  -- Patisserie: Komponenten mit diesem Posten und ihre Produkte (gleiche Regel wie in der App).
  select coalesce(array_agg(x.position_id), '{}') into v_pat from lieferung_positionen(v_l) x
  where exists (select 1 from komponente k where k.posten = 'Patisserie' and (k.id = x.komponente_id or k.produkt_id = x.produkt_id));
  for r in
    select x.position_id, x.art, x.soll, x.beutel_noetig from lieferung_positionen(v_l) x
    where x.zaehlt and not x.erledigt and (p_patisserie is null or (x.position_id = any (v_pat)) = p_patisserie)
  loop
    if (r.art = 'beutel' and r.beutel_noetig > 0) or (r.art = 'abhaken' and r.soll is not null) then
      a := lieferung_packen(p_kiste, r.position_id);
      if a ->> 'farbe' = 'rot' then return a; end if;
      v_n := v_n + 1;
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'menge', x.soll - x.ist, 'einheit', x.einheit) order by x.name), '[]') into v_fehlt
  from lieferung_positionen(v_l) x where x.zaehlt and not x.erledigt and (p_patisserie is null or (x.position_id = any (v_pat)) = p_patisserie);
  -- Kleine Fehlmengen gelten als gepackt, werden aber genannt.
  select string_agg(x.name || ' ' || trim_scale(x.soll - x.ist) || ' ' || x.einheit, ', ' order by x.name) into v_knapp
  from lieferung_positionen(v_l) x where x.zaehlt and x.erledigt and x.ist > 0 and x.ist < x.soll and (p_patisserie is null or (x.position_id = any (v_pat)) = p_patisserie);
  return jsonb_build_object('ergebnis', 'ok', 'farbe', case when v_fehlt = '[]' and v_knapp is null then 'gruen' else 'gelb' end, 'fehlt', v_fehlt,
    'meldung', v_n || case when v_n = 1 then ' Position' else ' Positionen' end || ' auf den Rollwagen gebucht.' || case when v_fehlt <> '[]' then ' ' || jsonb_array_length(v_fehlt) || ' noch offen.' else '' end || coalesce(' Kleine Mengen fehlen: ' || v_knapp || '.', ''));
end $$;
comment on function public.lieferung_alles_packen(uuid, boolean) is 'Alles, was noch fehlt und da ist, auf diesen Rollwagen (kleine Anlässe ohne Kisten). p_patisserie: true nur Patisserie, false nur Küche, leer beides.';
revoke all on function public.lieferung_alles_packen(uuid, boolean) from public, anon;
grant execute on function public.lieferung_alles_packen(uuid, boolean) to authenticated;
