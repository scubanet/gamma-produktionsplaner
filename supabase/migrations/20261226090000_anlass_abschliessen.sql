-- Anlass auf der Packliste abschliessen (Dominik, 26.12.2026: «in der Packliste einen Knopf …, um den Anlass abzuschliessen,
-- wenn er durch ist»).
--
-- Bisher schloss «Spiel/Anlass abschliessen» nur die Kisten eines Services. Der Anlass blieb «Bestätigt», ein
-- abgeschlossenes Spiel blieb in der Auswahl der Packliste.
--
--  1. service.abgeschlossen_am: wann der Service auf der Packliste abgeschlossen wurde.
--  2. service_abschliessen(): setzt abgeschlossen_am. Ist es der letzte offene Service und der letzte Tag erreicht, geht
--     der Anlass auf «Durchgeführt». Vor dem Tag des Services ist kein Abschluss möglich.
--  3. anlass_abschliessen(anlass, entscheide): schliesst alle Services eines Anlasses in einem Schritt.
--  4. Wird ein Anlass wieder geöffnet (Status zurück auf Option oder Bestätigt), sind seine Services wieder offen.
--  5. service_auswahl: Spalte abgeschlossen_am (am Ende). Die Packliste lässt abgeschlossene Services ohne offene Kisten
--     weg; Scannen zeigt sie für den Rückschub weiter.
--
-- Gelöscht wird nichts: Kisten, Beutel, Scans und Bewegungen bleiben für HACCP.

-- 1. Spalte --------------------------------------------------------------------------------------------------------------
alter table public.service add column abgeschlossen_am timestamptz;
comment on column public.service.abgeschlossen_am is
  'Zeitpunkt, an dem der Service (Spiel, Anlass) auf der Packliste abgeschlossen wurde; leer = offen. Wird geleert, wenn der Anlass wieder geöffnet wird.';

-- 2. Service abschliessen (Ersetzungen in der heutigen Fassung; trifft eine nicht, bricht die Migration ab) ----------------
do $$
declare
  v_def text := pg_get_functiondef('public.service_abschliessen(uuid, jsonb)'::regprocedure);
  v_neu text;
begin
  v_neu := replace(v_def,
    '  perform 1 from kiste k where k.service_id = p_service for update;' || chr(10),
    '  if exists (select 1 from service s where s.id = p_service and s.datum > (now() at time zone ''Europe/Zurich'')::date) then' || chr(10)
    || '    raise exception ''Abschliessen geht erst ab dem Tag des Anlasses.'' using errcode = ''23514'';' || chr(10)
    || '  end if;' || chr(10)
    || '  perform 1 from kiste k where k.service_id = p_service for update;' || chr(10));
  if v_neu = v_def then raise exception 'service_abschliessen: Sperre der Kisten nicht gefunden'; end if;
  v_def := v_neu;
  v_neu := replace(v_def,
    '  return jsonb_build_object(''kisten'', v_kisten,',
    '  update service set abgeschlossen_am = coalesce(abgeschlossen_am, now()) where id = p_service;' || chr(10)
    || '  -- Letzter offener Service und letzter Tag erreicht: der ganze Anlass ist durchgeführt.' || chr(10)
    || '  update anlass a set status = ''durchgefuehrt''' || chr(10)
    || '  where a.id = (select s.anlass_id from service s where s.id = p_service)' || chr(10)
    || '    and a.status in (''option'', ''bestaetigt'')' || chr(10)
    || '    and coalesce(anlass_ende(a.id) <= (now() at time zone ''Europe/Zurich'')::date, true)' || chr(10)
    || '    and not exists (select 1 from service s where s.anlass_id = a.id and s.abgeschlossen_am is null);' || chr(10) || chr(10)
    || '  return jsonb_build_object(''kisten'', v_kisten,');
  if v_neu = v_def then raise exception 'service_abschliessen: Rückgabe nicht gefunden'; end if;
  execute v_neu;
end;
$$;

-- 3. Ganzen Anlass abschliessen --------------------------------------------------------------------------------------------
create function public.anlass_abschliessen(p_anlass uuid, p_entscheide jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_service uuid;
  v_r jsonb;
  v_kisten integer := 0;
  v_verbraucht integer := 0;
  v_lager integer := 0;
  v_entsorgt integer := 0;
begin
  if not lager_recht('spiel_abschliessen') then
    raise exception 'Keine Berechtigung zum Abschliessen.' using errcode = '42501';
  end if;
  select a.status into v_status from anlass a where a.id = p_anlass for update;
  if not found then
    raise exception 'Anlass nicht gefunden.' using errcode = 'P0002';
  end if;
  if v_status = 'offerte' then
    raise exception 'Eine Offerte lässt sich nicht abschliessen.' using errcode = '23514';
  end if;
  if anlass_ende(p_anlass) > (now() at time zone 'Europe/Zurich')::date then
    raise exception 'Abschliessen geht erst ab dem letzten Tag des Anlasses.' using errcode = '23514';
  end if;

  for v_service in select s.id from service s where s.anlass_id = p_anlass order by s.datum nulls last, s.reihenfolge, s.id loop
    v_r := service_abschliessen(v_service, p_entscheide);
    v_kisten := v_kisten + (v_r ->> 'kisten')::int;
    v_verbraucht := v_verbraucht + (v_r ->> 'verbraucht')::int;
    v_lager := v_lager + (v_r ->> 'zurueck_im_lager')::int;
    v_entsorgt := v_entsorgt + (v_r ->> 'entsorgt')::int;
  end loop;

  return jsonb_build_object('kisten', v_kisten, 'verbraucht', v_verbraucht, 'zurueck_im_lager', v_lager, 'entsorgt', v_entsorgt);
end
$$;
comment on function public.anlass_abschliessen(uuid, jsonb) is
  'Knopf «Anlass abschliessen» auf der Packliste: schliesst alle Services des Anlasses (service_abschliessen) und setzt ihn damit auf «Durchgeführt». p_entscheide: Kisten-Code → verbraucht, lager oder entsorgt. Ab dem letzten Tag, nur Admin.';
revoke execute on function public.anlass_abschliessen(uuid, jsonb) from public, anon;
grant execute on function public.anlass_abschliessen(uuid, jsonb) to authenticated, service_role;

-- 4. Wieder öffnen ---------------------------------------------------------------------------------------------------------
create function public.anlass_wieder_offen()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update service set abgeschlossen_am = null where anlass_id = new.id and abgeschlossen_am is not null;
  return null;
end
$$;
revoke execute on function public.anlass_wieder_offen() from public, anon, authenticated;
create trigger wieder_offen after update of status on public.anlass
for each row when (old.status in ('durchgefuehrt', 'abgerechnet') and new.status in ('option', 'bestaetigt'))
execute function public.anlass_wieder_offen();

-- 5. Auswahl ---------------------------------------------------------------------------------------------------------------
do $$
declare
  v_def text := pg_get_viewdef('public.service_auswahl'::regclass);
  v_neu text;
begin
  v_neu := regexp_replace(v_def, 'a\.produktion(\s+FROM)', 'a.produktion, sv.abgeschlossen_am\1');
  if v_neu = v_def then raise exception 'service_auswahl: a.produktion nicht gefunden'; end if;
  v_def := v_neu;
  v_neu := regexp_replace(v_def, '(\n\s+produktion)(\s+FROM basis)', '\1, abgeschlossen_am\2');
  if v_neu = v_def then raise exception 'service_auswahl: produktion nicht gefunden'; end if;
  execute 'create or replace view public.service_auswahl with (security_invoker = true) as ' || v_neu;
end;
$$;
