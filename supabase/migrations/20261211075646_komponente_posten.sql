-- Posten pro Komponente: wer stellt sie her, Küche oder Patisserie (Wunsch Dominik 11.12.2026: in der Systemzuteilung
-- «sämtliche Produkte definieren, die von der Patisserie hergestellt werden»).
--
-- * komponente.posten: 'Küche' (Vorgabe) oder 'Patisserie'. Weitere Posten (z. B. Garde-manger) später nur über die Prüfung
--   unten ergänzen, ohne Umbau.
-- * Ein Produkt steht oft als mehrere Komponenten in der Datenbank (Kopie pro Anlass oder Kollektion). Der Trigger hält den
--   Posten aller Komponenten desselben Produkts gleich, wie bei der Kategorie (Migration 20261208092947).
-- * View komponente_zuteilung zeigt den Posten als letzte Spalte (angehängt, damit abhängige Views unverändert bleiben).
-- Rechte: wie bisher über RLS auf komponente (ändern dürfen Planer und Admins); der Trigger läuft mit den Rechten des Aufrufers.

alter table public.komponente
  add column posten text not null default 'Küche'
  constraint komponente_posten_check check (posten in ('Küche', 'Patisserie'));
comment on column public.komponente.posten is
  'Wer die Komponente herstellt: Küche (Vorgabe) oder Patisserie. Gilt für alle Komponenten desselben Produkts (Trigger komponente_posten_nach).';

create or replace function public.komponente_posten_nach()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.produkt_id is not null and new.posten is distinct from old.posten then
    update komponente set posten = new.posten
     where produkt_id = new.produkt_id and id <> new.id and posten is distinct from new.posten;
  end if;
  return null;
end;
$$;
comment on function public.komponente_posten_nach() is 'Posten (Küche/Patisserie) auf alle Komponenten desselben Produkts übertragen.';

create trigger komponente_posten_nach
  after update of posten on public.komponente
  for each row execute function public.komponente_posten_nach();

create or replace view public.komponente_zuteilung with (security_invoker = true) as
select k.id, k.kollektion_id, k.kategorie, k.quelle_zeile, k.name, k.cf_stufe, k.produktion,
  k.lager_0_2, k.lager_tk, k.lager_gedeckt, k.lager_tage, k.regeneration, k.bemerkung, k.hauptartikel_id, k.rezept_id,
  case
    when k.cf_stufe in (4, 5) then 'Zukauf'
    when cardinality(k.produktion) = 0 then 'offen'
    else 'ok'
  end as status,
  case
    when k.cf_stufe in (4, 5) then null
    when coalesce(k.lager_tage, 0) > 0 then k.lager_tage
    when k.lager_tk then (select haltbarkeit_tage from public.produktionssystem where code = 'TK')
    else nullif((select max(p.haltbarkeit_tage) from public.produktionssystem p
                 where p.code = any (k.produktion) and p.code <> 'Minute'), 0)
  end as haltbarkeit_tage,
  (k.produktion = array['Minute']) as nur_vor_ort,
  k.lager_trocken,
  k.ab_lager,
  k.posten
from public.komponente k;
