-- Preisliste in der App pflegen (Wunsch Dominik 06.12.2026). Live eingespielt am 06.12.2026 als Version 20261206201050.
--
-- Der Preisverlauf steht in artikel_preis (eine Zeile pro Artikel und «gültig ab»), der aktuelle Preis, mit dem
-- alle Kalkulationen rechnen, in preis_artikel. Bisher schrieb nur importer.artikel beide Tabellen. Der Bianchi-Import
-- vom 06.12.2026 schrieb nur artikel_preis; seine 124 Artikel hatten deshalb in artikel_mit_preis keinen Preis.
--
-- 1. Ein Trigger hält preis_artikel auf dem jüngsten Preis aus artikel_preis. Eine Preisänderung ist damit eine neue
--    Zeile in artikel_preis; der alte Preis bleibt als Verlauf stehen (nichts wird überschrieben).
-- 2. Fehlende Einträge in preis_artikel werden aus artikel_preis nachgetragen (nur INSERT, bestehende bleiben).
-- 3. View preisliste für die Seite Einkauf › Preisliste: Artikel, Lieferant, aktueller und vorheriger Preis.
--
-- Rechte bleiben wie bisher: lesen und schreiben der Preise nur Planer (RLS auf artikel_preis und preis_artikel);
-- die Küche sieht in der View null statt Preis.

-- 1. Trigger --------------------------------------------------------------------------------------------------

create or replace function public.artikel_preis_uebernehmen()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare
  j record;
begin
  -- Jüngster Preis dieses Artikels (der eben geschriebene oder ein späterer).
  select ap.preis_pro_einheit into j
  from artikel_preis ap
  where ap.artikel_id = new.artikel_id
  order by ap.gueltig_ab desc
  limit 1;

  -- Preis pro Gebinde wie in importer.artikel: bei kg und l gleich dem Preis pro Einheit, sonst leer.
  insert into preis_artikel (artikel_id, preis_pro_einheit, preis_chf)
  select a.id, j.preis_pro_einheit, case when a.einheit in ('kg', 'l') then j.preis_pro_einheit end
  from artikel a
  where a.id = new.artikel_id
  on conflict (artikel_id) do update
    set preis_pro_einheit = excluded.preis_pro_einheit, preis_chf = excluded.preis_chf;
  return new;
end $function$;

comment on function public.artikel_preis_uebernehmen() is
  'Trigger: setzt preis_artikel (aktueller Preis) auf den jüngsten Eintrag in artikel_preis.';
revoke execute on function public.artikel_preis_uebernehmen() from public, anon;

create trigger aktuell_uebernehmen
after insert or update of preis_pro_einheit, gueltig_ab on public.artikel_preis
for each row execute function public.artikel_preis_uebernehmen();

-- 2. Fehlende aktuelle Preise nachtragen -----------------------------------------------------------------------

insert into public.preis_artikel (artikel_id, preis_pro_einheit, preis_chf)
select distinct on (ap.artikel_id) ap.artikel_id, ap.preis_pro_einheit,
       case when a.einheit in ('kg', 'l') then ap.preis_pro_einheit end
from public.artikel_preis ap
join public.artikel a on a.id = ap.artikel_id
order by ap.artikel_id, ap.gueltig_ab desc
on conflict (artikel_id) do nothing;

-- 3. View für die Seite Preisliste -----------------------------------------------------------------------------

create view public.preisliste with (security_invoker = true) as
select a.id, a.name, a.artikelnummer, a.einheit, a.gebinde_g, a.lieferant_id, l.name as lieferant,
       a.preisquelle, a.aktiv,
       p.preis_pro_einheit,
       v.gueltig_ab, v.quelle,
       v.vorher_preis, v.vorher_gueltig_ab,
       coalesce(v.anzahl_preise, 0)::int as anzahl_preise
from public.artikel a
left join public.lieferant l on l.id = a.lieferant_id
left join public.preis_artikel p on p.artikel_id = a.id
left join lateral (
  select max(x.gueltig_ab) filter (where x.rang = 1) as gueltig_ab,
         max(x.quelle) filter (where x.rang = 1) as quelle,
         max(x.preis_pro_einheit) filter (where x.rang = 2) as vorher_preis,
         max(x.gueltig_ab) filter (where x.rang = 2) as vorher_gueltig_ab,
         count(*) as anzahl_preise
  from (
    select ap.gueltig_ab, ap.quelle, ap.preis_pro_einheit, row_number() over (order by ap.gueltig_ab desc) as rang
    from public.artikel_preis ap
    where ap.artikel_id = a.id
  ) x
) v on true;

comment on view public.preisliste is
  'Preisliste: Artikel mit Lieferant, aktuellem Preis (preis_artikel) und vorherigem Preis (artikel_preis). Preise nur für Planer.';
revoke all on public.preisliste from anon;
grant select on public.preisliste to authenticated;
