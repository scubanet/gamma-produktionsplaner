-- Letzter Tag eines Anlasses berücksichtigt «Datum bis» (13.12.2026).
-- Anlass: Spengler Cup Bar-Karte. Die Barkarten laufen über das ganze Turnier (26.–31.12.), stehen aber als je ein
-- Service «alle Spiele» am 26.12. (Produktion 25.12.). Bisher galt das späteste Service-Datum als letzter Tag, darum hätte
-- die Automatik den Anlass schon am 27.12. auf «Durchgeführt» gesetzt. Dominik: Die Bar-Karte bleibt bis 31.12. offen.
-- Neu: letzter Tag = das spätere von spätestem Service-Datum und «Datum bis» (sonst «Datum»).
-- Wirkt nur, wo «Datum bis» nach dem letzten Service liegt (Stand 13.12.: nur Spengler Cup Bar-Karte).

create or replace function public.anlass_ende(p_anlass uuid)
returns date
language sql
stable
set search_path = public
as $$
  select coalesce(greatest((select max(s.datum) from service s where s.anlass_id = a.id), a.datum_bis), a.datum)
  from anlass a where a.id = p_anlass
$$;

comment on function public.anlass_ende(uuid) is
  'Letzter Tag des Anlasses: das spätere von spätestem Service-Datum und «Datum bis», sonst «Datum».';
