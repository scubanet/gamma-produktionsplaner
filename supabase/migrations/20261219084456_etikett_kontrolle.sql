-- Kontrolle vor dem Etikettendruck: woher die Haltbarkeit einer Komponente kommt und ob sie noch auf dem
-- automatischen Standard der Herstellart steht (z. B. «Frisch» ohne eigenen Wert = 3 Tage).
-- Gleiche Rechenregel wie komponente_zuteilung.haltbarkeit_tage; hier nur die Herkunft dazu, damit der Dialog
-- vor dem Druck warnen kann. Warnt nur, sperrt nichts (Dominik: Toleranz statt starrer Regeln).
create or replace view public.etikett_haltbarkeit
with (security_invoker = true) as
select
  z.id as komponente_id,
  z.haltbarkeit_tage,
  case
    when z.status = 'Zukauf' then 'zukauf'
    when coalesce(z.lager_tage, 0) > 0 then 'eigener_wert'
    when z.lager_tk then 'tk'
    when z.haltbarkeit_tage is null then 'fehlt'
    else 'herstellart'
  end as quelle,
  -- Standard der Herstellart, kein eigener Wert, höchstens 3 Tage: der häufigste Grund für Nachdrucke.
  (coalesce(z.lager_tage, 0) <= 0 and not coalesce(z.lager_tk, false) and z.status <> 'Zukauf'
    and z.haltbarkeit_tage is not null and z.haltbarkeit_tage <= 3) as standard_kurz,
  case
    when z.status = 'Zukauf' then 'Zukauf: keine Haltbarkeit aus der Systemzuteilung'
    when coalesce(z.lager_tage, 0) > 0 then format('Eigener Wert in der Systemzuteilung: %s Tage', z.lager_tage)
    when z.lager_tk then format('Lagerung TK: %s Tage (Standard TK)', z.haltbarkeit_tage)
    when z.haltbarkeit_tage is null then 'Keine Haltbarkeit in der Systemzuteilung'
    else format('Kein eigener Wert: Standard der Herstellart %s = %s Tage', array_to_string(z.produktion, ', '), z.haltbarkeit_tage)
  end as herleitung
from public.komponente_zuteilung z;

comment on view public.etikett_haltbarkeit is
  'Herkunft der Haltbarkeit pro Komponente für die Kontrolle vor dem Etikettendruck; standard_kurz = automatischer Standard der Herstellart (≤ 3 Tage) ohne eigenen Wert.';

revoke all on public.etikett_haltbarkeit from anon;
grant select on public.etikett_haltbarkeit to authenticated;
