-- Vorausplanung: farbig zeigen, was schon eingeplant ist (Wunsch Dominik 29.12.2026).
-- Quelle ist lager_deckung(): offene Lagerproduktion geht an den zeitlich ersten Bedarf, 2 % Toleranz; ein alter Termin
-- direkt auf der Welle oder dem Anlass (eigener_termin) gilt als ganz eingeplant.
-- Nur Bedarfe, für die etwas eingeplant ist; ein Produkt ohne Zeile ist noch gar nicht eingeplant.
create function public.vorausplanung_geplant(p_heute date)
returns table (
  produkt_id uuid, gruppe text, anlass_id uuid, service_id uuid, einheit text,
  stand text,                    -- dieser Bedarf: eingeplant | teilweise
  menge_geplant numeric,
  menge_offen numeric,
  geplant_am date,               -- Tag, an dem die Menge reicht; leer bei teilweise und bei altem Termin
  produkt_stand text,            -- alle Bedarfe des Produkts, denen etwas fehlt: eingeplant | teilweise
  produkt_menge_geplant numeric,
  produkt_menge_offen numeric,
  herleitung text
)
language sql
stable
security invoker
set search_path = public
as $$
  with b as (
    select d.produkt_id, d.gruppe, d.anlass_id, d.service_id, d.einheit, d.geplant_am, d.menge_fehlt, d.menge_offen, d.eigener_termin,
           case when d.eigener_termin then d.menge_fehlt else d.menge_geplant end as geplant,
           case when d.eigener_termin or d.geplant_am is not null then 'eingeplant'
                when d.menge_geplant > 0 then 'teilweise' end as stand
    from lager_deckung(p_heute) d
    where d.zustand in ('jetzt', 'spaeter', 'ohne_haltbarkeit') and d.menge_fehlt > 0
  ), p as (
    select b.*,
           bool_and(coalesce(b.stand = 'eingeplant', false)) over w as alles,
           sum(b.geplant) over w as p_geplant,
           sum(b.menge_offen) over w as p_offen
    from b
    window w as (partition by b.produkt_id, b.gruppe)
  )
  select p.produkt_id, p.gruppe, p.anlass_id, p.service_id, p.einheit, p.stand, round(p.geplant, 3), round(p.menge_offen, 3), p.geplant_am,
         case when p.alles then 'eingeplant' else 'teilweise' end, round(p.p_geplant, 3), round(p.p_offen, 3),
         'fehlt ' || trim_scale(round(p.menge_fehlt, 3)) || ' ' || p.einheit
           || case when p.eigener_termin then ', Termin direkt auf diesem Bedarf'
                   else ', davon ans Lager eingeplant ' || trim_scale(round(p.geplant, 3)) || ' ' || p.einheit
                        || coalesce(' bis ' || to_char(p.geplant_am, 'DD.MM.YYYY'), '') || ' (erstes Event zuerst)' end
  from p
  where p.stand is not null
$$;
comment on function public.vorausplanung_geplant(date) is 'Vorausplanung (29.12.2026): Bedarfe, für die schon Produktion eingeplant ist (ganz oder teilweise), mit Stand des ganzen Produkts. Rechnet auf lager_deckung.';

create view public.vorausplanung_geplant_heute
with (security_invoker = true) as
select * from public.vorausplanung_geplant((now() at time zone 'Europe/Zurich')::date);
comment on view public.vorausplanung_geplant_heute is 'Schon Eingeplantes der Vorausplanung (heute in Zürich), siehe Funktion vorausplanung_geplant.';

revoke all on function public.vorausplanung_geplant(date) from public, anon;
grant execute on function public.vorausplanung_geplant(date) to authenticated;
revoke all on public.vorausplanung_geplant_heute from public, anon;
grant select on public.vorausplanung_geplant_heute to authenticated;
