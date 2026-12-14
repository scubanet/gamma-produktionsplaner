-- Gemischte IFCO-Kisten (Dominik, 14.12.2026: «generell als Wahl»).
--
-- Bisher war jede IFCO-Kiste sortenrein: ein zweites Produkt war rot («Anderes Produkt als in der Kiste»). Gemischt ging
-- nur in der Kühlbox, direkt auf dem Rollwagen und im Beipack. Neu kann jede offene IFCO-Kiste zwischen sortenrein und
-- gemischt wechseln.
--
--  1. kiste.gemischt. Vorgabe beim Anlegen: IFCO bei einem Kleinanlass (anlass.produktion = 'anlass') gemischt,
--     sonst (Spengler Cup, Saison) sortenrein. Umstellen geht jederzeit, solange die Kiste offen ist.
--  2. kiste_gemischt_setzen(kiste, gemischt): umstellen. Zurück auf sortenrein geht nur mit höchstens einem Produkt drin.
--  3. Trigger: eine gemischte Kiste bekommt wie Kühlbox und Beipack kein Produkt (kiste.produkt_id bleibt leer),
--     damit greift die Prüfung «anderes Produkt» nicht.
--  4. beutel_einpacken: TK zusammen mit nicht gefrorener Ware in derselben Kiste (gemischte IFCO oder Kühlbox) ist gelb
--     mit Bestätigung, sperrt aber nicht (HACCP: Gekühltes friert an, TK taut an). Kommt schon ein anderes Gelb
--     (nicht im Bedarf, Soll erreicht), steht es als Hinweis nach dem Einpacken.
--  5. Etikett: Kiste mit mehreren Produkten heisst «Gemischt», neue Zeile «Produkte» mit den ersten Namen und «+N weitere».
--     Frühestes Datum und Lagerung (alle Stufen in der Kiste) wie bisher.
--  6. etikett_kiste, kiste_stand und kiste_erstellen geben gemischt mit.
--
-- Eine Kiste gehört weiterhin zu genau einem Service: über Anlässe hinweg wird nie gemischt.
-- Die Packliste schätzt die Anzahl Kisten weiter sortenrein (Richtwert).
-- Wie Migration 20261205200011 werden bestehende Funktionen in ihrer heutigen Fassung geändert: jede Ersetzung muss
-- genau treffen, sonst bricht die Migration ab.

-- 1. Spalte -------------------------------------------------------------------------------------------------------------
alter table public.kiste add column gemischt boolean not null default false;
comment on column public.kiste.gemischt is 'IFCO-Kiste darf verschiedene Produkte enthalten (Wahl beim Packen, Vorgabe: Kleinanlass gemischt, Saison sortenrein). Kühlbox, Rollwagen und Beipack sind immer gemischt, unabhängig von diesem Feld.';

-- 2.–6. Bestehende Funktionen und View ----------------------------------------------------------------------------------
do $$
declare
  v_f record;
  v_def text;
  v_neu text;
  v_paar text[];
begin
  -- Zuerst die View: kiste_stand und zpl_kiste lesen gemischt daraus.
  -- etikett_kiste: gleiche Spalten, neu gemischt am Ende.
  v_def := pg_get_viewdef('public.etikett_kiste'::regclass);
  v_neu := regexp_replace(v_def, 'a\.sicherheitskontrolle(\s+FROM\s)', 'a.sicherheitskontrolle, ki.gemischt\1');
  if v_neu = v_def then raise exception 'etikett_kiste: Text nicht gefunden'; end if;
  execute 'create or replace view public.etikett_kiste with (security_invoker = true) as ' || v_neu;

  for v_f in
    select * from (values
      ('public.kiste_anlegen_intern(uuid, uuid, uuid)'::regprocedure, array[
        ['insert into kiste (service_id, code, laufnummer, gebinde_id, erstellt_von) values (p_service, v_code, v_nr, p_gebinde, p_benutzer)',
         'insert into kiste (service_id, code, laufnummer, gebinde_id, erstellt_von, gemischt) values (p_service, v_code, v_nr, p_gebinde, p_benutzer,'
         || E'\n    ' || '-- Vorgabe: IFCO bei einem Kleinanlass gemischt, sonst sortenrein (Migration 20261214090000).'
         || E'\n    ' || 'v_art = ''ifco'' and exists (select 1 from service s join anlass a on a.id = s.anlass_id where s.id = p_service and a.produktion = ''anlass''))']]),
      ('public.kiste_kuehlbox_ohne_produkt()'::regprocedure, array[
        ['or new.beipack_zu_id is not null)', 'or new.beipack_zu_id is not null or new.gemischt)']]),
      ('public.kiste_stand(uuid)'::regprocedure, array[
        ['''auf_traeger'', k.auf_traeger_titel)', '''auf_traeger'', k.auf_traeger_titel, ''gemischt'', k.gemischt)']]),
      ('public.kiste_erstellen(uuid, uuid)'::regprocedure, array[
        ['''traeger'', v_kiste.traeger', '''traeger'', v_kiste.traeger, ''gemischt'', v_kiste.gemischt']]),
      ('public.kiste_erstellen(uuid, uuid, text)'::regprocedure, array[
        ['''traeger'', v_kiste.traeger', '''traeger'', v_kiste.traeger, ''gemischt'', v_kiste.gemischt']]),
      ('public.beutel_einpacken(text, text, boolean, timestamptz, boolean)'::regprocedure, array[
        ['v_gebinde text;', 'v_gebinde text;' || E'\n  ' || 'v_tk_mix boolean := false;'],
        ['  if v_code is not null and not p_ohne_netz and (v_rot or not p_bestaetigt) then',
         '  -- Gemischte Kiste oder Kühlbox: TK zusammen mit nicht gefrorener Ware ist gelb mit Bestätigung, sperrt nicht.' || E'\n'
         || '  if not v_rot and not v_kiste.traeger and v_kiste.produkt_id is null then' || E'\n'
         || '    select exists (select 1 from lagereinheit e join charge c on c.id = e.charge_id join komponente ko on ko.id = c.komponente_id' || E'\n'
         || '                   where e.kiste_id = v_kiste.id and e.zustand = ''in_kiste'' and e.id <> v_einheit.id' || E'\n'
         || '                     and coalesce(ko.lager_tk, false) <> coalesce((select kn.lager_tk from komponente kn where kn.id = v_charge.komponente_id), false))' || E'\n'
         || '      into v_tk_mix;' || E'\n'
         || '    if v_tk_mix and v_code is null then' || E'\n'
         || '      v_code := ''tk_gemischt'';' || E'\n'
         || '      v_meldung := ''TK zusammen mit nicht gefrorener Ware in derselben Kiste. Trotzdem einpacken?'';' || E'\n'
         || '    elsif v_tk_mix then' || E'\n'
         || '      v_hinweise := v_hinweise || jsonb_build_object(''code'', ''tk_gemischt'', ''text'', ''TK zusammen mit nicht gefrorener Ware in derselben Kiste.'');' || E'\n'
         || '    end if;' || E'\n'
         || '  end if;' || E'\n\n'
         || '  if v_code is not null and not p_ohne_netz and (v_rot or not p_bestaetigt) then'],
        ['case v_code when ''nicht_im_bedarf'' then ''zusätzlich'' when ''soll_erreicht'' then ''über dem Soll'' else v_code end',
         'case v_code when ''nicht_im_bedarf'' then ''zusätzlich'' when ''soll_erreicht'' then ''über dem Soll'' when ''tk_gemischt'' then ''TK gemischt'' else v_code end']]),
      ('public.zpl_kiste(uuid)'::regprocedure, array[
        ['v_eingerollt text;', 'v_eingerollt text;' || E'\n  ' || 'v_produkte text;' || E'\n  ' || 'v_name text;' || E'\n  ' || 'v_rest int := 0;'],
        ['    v_titel := coalesce(k.produkt, k.service);',
         '    if k.produkte > 1 then' || E'\n'
         || '      -- Gemischt: Titel «Gemischt», Zeile «Produkte» mit den ersten Namen, die Platz haben, und «+N weitere».' || E'\n'
         || '      v_titel := ''Gemischt'';' || E'\n'
         || '      select string_agg(x.name, '', '' order by x.name) into v_produkte' || E'\n'
         || '      from (select distinct pp.name from lagereinheit e join charge c on c.id = e.charge_id join produkt pp on pp.id = c.produkt_id' || E'\n'
         || '            where e.kiste_id = k.kiste_id and e.zustand in (''in_kiste'', ''verbraucht'')) x;' || E'\n'
         || '      -- Passen nicht alle Namen in die Zeile (36 Zeichen): die ersten, dann «+N weitere».' || E'\n'
         || '      if length(v_produkte) > 36 then' || E'\n'
         || '      v_produkte := null;' || E'\n'
         || '      for v_name in select distinct pp.name from lagereinheit e join charge c on c.id = e.charge_id join produkt pp on pp.id = c.produkt_id' || E'\n'
         || '                    where e.kiste_id = k.kiste_id and e.zustand in (''in_kiste'', ''verbraucht'') order by 1 loop' || E'\n'
         || '        if v_produkte is null then v_produkte := v_name;' || E'\n'
         || '        elsif v_rest = 0 and length(v_produkte || '', '' || v_name) <= 24 then v_produkte := v_produkte || '', '' || v_name;' || E'\n'
         || '        else v_rest := v_rest + 1;' || E'\n'
         || '        end if;' || E'\n'
         || '      end loop;' || E'\n'
         || '      v_produkte := v_produkte || '' +'' || v_rest || '' weitere'';' || E'\n'
         || '      end if;' || E'\n'
         || '    else' || E'\n'
         || '      v_titel := coalesce(k.produkt, k.service);' || E'\n'
         || '    end if;'],
        ['[''Lagerung'', coalesce(k.lagerung, ''-'')]];',
         '[''Lagerung'', coalesce(k.lagerung, ''-'')]];' || E'\n'
         || '    if v_produkte is not null then' || E'\n'
         || '      v_zeilen := array[[''Produkte'', v_produkte]] || v_zeilen;' || E'\n'
         || '    end if;']])
    ) as t(f, paare)
  loop
    v_def := pg_get_functiondef(v_f.f);
    v_neu := v_def;
    foreach v_paar slice 1 in array v_f.paare loop
      if (length(v_neu) - length(replace(v_neu, v_paar[1], ''))) / length(v_paar[1]) <> 1 then
        raise exception '%: Text nicht genau einmal gefunden: %', v_f.f, v_paar[1];
      end if;
      v_neu := replace(v_neu, v_paar[1], v_paar[2]);
    end loop;
    execute v_neu;
  end loop;

end;
$$;

-- 2. Umstellen ----------------------------------------------------------------------------------------------------------
create function public.kiste_gemischt_setzen(p_kiste text, p_gemischt boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kiste kiste%rowtype;
  v_art text;
  v_produkte int;
  v_produkt uuid;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_kiste from kiste k where k.code = substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  if not found then
    raise exception 'Kiste nicht gefunden.' using errcode = 'P0002';
  end if;
  select g.art into v_art from gebinde g where g.id = v_kiste.gebinde_id;
  if coalesce(v_art, 'ifco') <> 'ifco' or v_kiste.beipack_zu_id is not null then
    raise exception 'Nur eine IFCO-Kiste wechselt zwischen sortenrein und gemischt. Kühlbox, Rollwagen und Beipack sind immer gemischt.' using errcode = '22023';
  end if;
  if v_kiste.zustand <> 'offen' then
    raise exception 'Die Kiste ist nicht mehr offen.' using errcode = '23514';
  end if;
  select count(distinct c.produkt_id)::int, (array_agg(distinct c.produkt_id))[1] into v_produkte, v_produkt
  from lagereinheit e join charge c on c.id = e.charge_id
  where e.kiste_id = v_kiste.id and e.zustand = 'in_kiste';
  if not p_gemischt and v_produkte > 1 then
    raise exception 'In der Kiste sind % Produkte. Sortenrein geht erst, wenn nur noch eines drin ist.', v_produkte using errcode = '23514';
  end if;
  update kiste set gemischt = p_gemischt, produkt_id = case when p_gemischt then null else v_produkt end where id = v_kiste.id;
  return kiste_stand(v_kiste.id);
end
$$;
comment on function public.kiste_gemischt_setzen(text, boolean) is 'Offene IFCO-Kiste zwischen sortenrein und gemischt umstellen. Sortenrein nur mit höchstens einem Produkt in der Kiste.';
revoke execute on function public.kiste_gemischt_setzen(text, boolean) from public, anon;
grant execute on function public.kiste_gemischt_setzen(text, boolean) to authenticated;
