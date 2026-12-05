-- «Spiel» nur noch beim Spengler Cup (Dominik, 05.12.2026).
--
-- Packliste, Scannen und Lager kannten bisher nur das Wort «Spiel». Für einen Kleinanlass wie «Leidessen Roffi»
-- passt das nicht: Dort ist der Service einfach der Anlass.
--
--  1. service_auswahl bekommt die Spalte produktion ('wellen' = Saison mit Wellen, Spengler Cup; 'anlass' = Kleinanlass).
--     Die App wählt damit die Beschriftung: «Spiel abschliessen» oder «Anlass abschliessen».
--  2. Meldungen und Herleitungen der Datenbank kommen ohne das Wort aus, weil sie für beide Arten gelten:
--       «Spiel nicht gefunden.»                          -> «Service nicht gefunden.»
--       «Keine Berechtigung, ein Spiel abzuschliessen.»  -> «Keine Berechtigung zum Abschliessen.»
--       «Abschluss des Spiels»                           -> «Abschluss auf der Packliste»
--       «… steht nicht im Bedarf dieses Spiels.»          -> «… steht nicht im Bedarf.»
--       «… gehört zu einem anderen Spiel (Spiel 3).»       -> «… gehört zu einem anderen Service (Spengler Cup · Spiel 3).»
--       «Soll des Spiels ist noch nicht gepackt: …»       -> «Soll ist noch nicht gepackt: …»
--       Packliste «aus dem Bedarf des Spiels» / «nicht im Bedarf dieses Spiels» -> «aus dem Bedarf» / «nicht im Bedarf»
--       Lager «nicht auf die Spiele verteilt»            -> «nicht auf die Services verteilt»
--     Die Funktionen und Views bleiben sonst unverändert: Ersetzt wird nur der Text in der heutigen Fassung,
--     und jede Ersetzung muss treffen, sonst bricht die Migration ab.

-- 1. Auswahl der Services mit Art der Produktion ------------------------------------------------------------------------
create or replace view public.service_auswahl with (security_invoker = true) as
with basis as (
  select sv.id, sv.name, sv.datum, sv.reihenfolge,
         a.id as anlass_id, a.name as anlass, a.status as anlass_status, a.sicherheitskontrolle,
         public.anlass_ende(a.id) as anlass_ende,
         (now() at time zone 'Europe/Zurich')::date as heute,
         (select count(*)::int from kiste k
           where k.service_id = sv.id and k.zustand not in ('abgeschlossen', 'aufgeloest')) as kisten_offen,
         a.produktion
  from service sv
  join anlass a on a.id = sv.anlass_id
  where a.status <> 'offerte'
)
select id, name, datum, reihenfolge, anlass_id, anlass, anlass_status, sicherheitskontrolle, anlass_ende, kisten_offen,
       coalesce(datum < heute, false) as vorbei,
       case
         when anlass_status in ('option', 'bestaetigt') then 'offen'
         when kisten_offen > 0 then kisten_offen || case when kisten_offen = 1 then ' Kiste' else ' Kisten' end || ' nicht abgeschlossen'
         else 'Rückschub bis ' || to_char(anlass_ende + 7, 'DD.MM.')
       end as grund,
       produktion
from basis
where anlass_status in ('option', 'bestaetigt')
   or kisten_offen > 0
   or (anlass_status = 'durchgefuehrt' and anlass_ende >= heute - 7);
comment on view public.service_auswahl is
  'Services für Packliste und Scannen: offene Anlässe immer, durchgeführte 7 Tage nach dem letzten Tag (Rückschub) und solange eine Kiste nicht abgeschlossen ist. vorbei = Service-Datum vor heute (Zürich). produktion: wellen (Saison, Service heisst «Spiel») oder anlass (Kleinanlass, Service heisst «Anlass»).';

-- 2. Texte in Funktionen und Views ---------------------------------------------------------------------------------------
do $$
declare
  r record;
  v_def text;
  v_neu text;
  v_paar text[];
begin
  for r in
    select * from (values
      ('public.service_abschliessen(uuid, jsonb)'::regprocedure, array[
        ['''Keine Berechtigung, ein Spiel abzuschliessen.''', '''Keine Berechtigung zum Abschliessen.'''],
        ['''Spiel nicht gefunden.''', '''Service nicht gefunden.'''],
        ['''Abschluss des Spiels''', '''Abschluss auf der Packliste''']]),
      ('public.beutel_einpacken(text, text, boolean, timestamptz, boolean)'::regprocedure, array[
        [' steht nicht im Bedarf dieses Spiels. Als', ' steht nicht im Bedarf. Als']]),
      ('public.scan_erfassen(text, uuid, text, uuid, text, timestamptz)'::regprocedure, array[
        ['''Spiel nicht gefunden.''', '''Service nicht gefunden.'''],
        [' gehört zu einem anderen Spiel ('' || (select s.name from service s where s.id = v_kiste.service_id) || '').''',
         ' gehört zu einem anderen Service ('' || (select a.name || '' · '' || s.name from service s join anlass a on a.id = s.anlass_id where s.id = v_kiste.service_id) || '').'''],
        ['''Soll des Spiels ist noch nicht gepackt: ''', '''Soll ist noch nicht gepackt: ''']]),
      ('public.kiste_anlegen_intern(uuid, uuid, uuid)'::regprocedure, array[
        ['''Spiel nicht gefunden.''', '''Service nicht gefunden.''']])
    ) as t(fn, paare)
  loop
    v_def := pg_get_functiondef(r.fn);
    v_neu := v_def;
    foreach v_paar slice 1 in array r.paare loop
      if position(v_paar[1] in v_neu) = 0 then
        raise exception 'Text nicht gefunden in %: %', r.fn, v_paar[1];
      end if;
      v_neu := replace(v_neu, v_paar[1], v_paar[2]);
    end loop;
    execute v_neu;
  end loop;

  -- Views: gleiche Spalten, nur andere Herleitung.
  v_def := pg_get_viewdef('public.packliste'::regclass);
  v_neu := replace(replace(v_def,
    ' aus dem Bedarf des Spiels''', ' aus dem Bedarf'''),
    '''nicht im Bedarf dieses Spiels: zusätzlich gepackt''', '''nicht im Bedarf: zusätzlich gepackt''');
  if v_neu = v_def then raise exception 'packliste: Text nicht gefunden'; end if;
  execute 'create or replace view public.packliste with (security_invoker = true) as ' || v_neu;

  v_def := pg_get_viewdef('public.lager_bedarf'::regclass);
  v_neu := replace(v_def, '''nicht auf die Spiele verteilt''', '''nicht auf die Services verteilt''');
  if v_neu = v_def then raise exception 'lager_bedarf: Text nicht gefunden'; end if;
  execute 'create or replace view public.lager_bedarf with (security_invoker = true) as ' || v_neu;
end;
$$;
