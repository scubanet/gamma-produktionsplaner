-- Fertige Anlässe abschliessen (Wunsch Dominik 05.12.2026: «gerne» zum Vorschlag).
--
-- Bisher blieb ein Anlass nach dem letzten Service auf «Bestätigt», bis jemand den Status von Hand änderte. Packliste und
-- Scannen boten alle Services an und öffneten mit dem ältesten.
--
--  1. anlass.durchgefuehrt_am: wann der Anlass auf «Durchgeführt» ging (automatisch oder von Hand). Bleibt stehen, wenn
--     jemand den Anlass wieder auf «Bestätigt» setzt: dann schliesst ihn die Automatik nicht noch einmal.
--  2. anlass_ende(anlass): letzter Tag des Anlasses = spätestes Service-Datum, ohne Service Datum bis bzw. Datum.
--  3. anlaesse_abschliessen(): setzt bestätigte Anlässe auf «Durchgeführt», deren letzter Tag vor heute (Zürich) liegt.
--     Nur wenn jeder Service ein Datum hat. pg_cron täglich 04:00 UTC (05:00 bzw. 06:00 Uhr in Zürich).
--  4. View service_auswahl: Services für Packliste und Scannen. Offene Anlässe (Option, Bestätigt) immer; durchgeführte
--     noch 7 Tage nach dem letzten Tag (Rückschub) und solange eine Kiste des Services nicht abgeschlossen ist
--     («Spiel abschliessen» fehlt). Abgerechnete nur mit offener Kiste. Spalte «grund» als Herleitung.
--
-- Gelöscht wird nichts: Kisten, Etiketten, Scans und Zahlen bleiben für HACCP und Rentabilität.

-- 1. Spalte und Trigger --------------------------------------------------------------------------------------------------
alter table public.anlass add column durchgefuehrt_am timestamptz;
comment on column public.anlass.durchgefuehrt_am is
  'Zeitpunkt, an dem der Anlass auf «Durchgeführt» ging (automatisch am Morgen nach dem letzten Service oder von Hand). Bleibt beim Wiederöffnen stehen; die Automatik fasst den Anlass dann nicht mehr an.';

create function public.anlass_durchgefuehrt_merken()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'durchgefuehrt' and old.status is distinct from 'durchgefuehrt' and new.durchgefuehrt_am is null then
    new.durchgefuehrt_am := now();
  end if;
  return new;
end
$$;
revoke execute on function public.anlass_durchgefuehrt_merken() from public, anon, authenticated;
create trigger durchgefuehrt_merken before update of status on public.anlass
for each row execute function public.anlass_durchgefuehrt_merken();

-- 2. Letzter Tag ---------------------------------------------------------------------------------------------------------
create function public.anlass_ende(p_anlass uuid)
returns date
language sql
stable
set search_path = public
as $$
  select coalesce((select max(s.datum) from service s where s.anlass_id = a.id), a.datum_bis, a.datum)
  from anlass a where a.id = p_anlass
$$;
comment on function public.anlass_ende(uuid) is 'Letzter Tag des Anlasses: spätestes Service-Datum, ohne Service-Datum «Datum bis», sonst «Datum».';

-- 3. Automatisch abschliessen --------------------------------------------------------------------------------------------
create function public.anlaesse_abschliessen()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_heute date := (now() at time zone 'Europe/Zurich')::date;
  v_n integer;
begin
  update anlass a set status = 'durchgefuehrt'
  where a.status = 'bestaetigt'
    and a.durchgefuehrt_am is null
    and anlass_ende(a.id) < v_heute
    and not exists (select 1 from service s where s.anlass_id = a.id and s.datum is null);
  get diagnostics v_n = row_count;
  return v_n;
end
$$;
comment on function public.anlaesse_abschliessen() is
  'Bestätigte Anlässe, deren letzter Tag (anlass_ende) vor heute in Zürich liegt und deren Services alle ein Datum haben, auf «Durchgeführt» setzen. Wiedergeöffnete (durchgefuehrt_am gesetzt) bleiben. Täglich per pg_cron.';
revoke execute on function public.anlaesse_abschliessen() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('anlaesse-abschliessen', '0 4 * * *', 'select public.anlaesse_abschliessen()');

-- 4. Services für Packliste und Scannen ----------------------------------------------------------------------------------
create view public.service_auswahl with (security_invoker = true) as
with basis as (
  select sv.id, sv.name, sv.datum, sv.reihenfolge,
         a.id as anlass_id, a.name as anlass, a.status as anlass_status, a.sicherheitskontrolle,
         public.anlass_ende(a.id) as anlass_ende,
         (now() at time zone 'Europe/Zurich')::date as heute,
         (select count(*)::int from kiste k
           where k.service_id = sv.id and k.zustand not in ('abgeschlossen', 'aufgeloest')) as kisten_offen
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
       end as grund
from basis
where anlass_status in ('option', 'bestaetigt')
   or kisten_offen > 0
   or (anlass_status = 'durchgefuehrt' and anlass_ende >= heute - 7);
comment on view public.service_auswahl is
  'Services für Packliste und Scannen: offene Anlässe immer, durchgeführte 7 Tage nach dem letzten Tag (Rückschub) und solange eine Kiste nicht abgeschlossen ist. vorbei = Service-Datum vor heute (Zürich).';
