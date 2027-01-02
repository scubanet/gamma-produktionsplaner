-- Inventarliste ohne Herkunft in Klammern (Dominik 02.01.2027): «(Preisliste)» und «(Warenkosten Rezept)» fallen in der
-- Herleitung weg, es bleibt die Rechnung. Sonst unverändert gegenüber 20261230090000_inventur.
create or replace view public.inventur_liste with (security_invoker = true) as
select b.inventur_id, 'beutel'::text as art, b.produkt_id, null::uuid as artikel_id, b.produkt_code as code, b.produkt as bezeichnung, b.kategorie as gruppe,
       b.orte, b.einheit, b.inhalt, b.soll, b.gezaehlt::numeric as gezaehlt, b.gefunden, b.fehlt, b.ohne_etikett, a.rest as abgelaufen, b.status,
       m.menge, w.preis, round(m.menge * w.preis, 2) as wert,
       case when b.gezaehlt is null then 'nicht gezählt'
            else concat_ws(' ', b.gezaehlt || case when a.rest > 0 then ' − ' || a.rest || ' abgelaufen' else '' end || ' Beutel ×', trim_scale(b.inhalt), b.einheit,
                 '=', trim_scale(m.menge), b.einheit) || coalesce(' × CHF ' || round(w.preis, 2), '; [Preis]') || case when b.status = 'unvollstaendig' then '; üblicher Lagerort nicht gezählt' else '' end end as herleitung
from inventur_beutel_stand b
cross join lateral (select case when b.status = 'unvollstaendig' then 0 else greatest(b.abgelaufen - coalesce(b.fehlt, 0), 0) end as rest) a
cross join lateral (select case when b.gezaehlt is not null then greatest(b.gezaehlt - a.rest, 0) * b.inhalt end as menge) m
left join lateral (
  select r.chf_pro_kg as preis from komponente k join rezept_warenkosten r on r.rezept_id = k.rezept_id
  where k.produkt_id = b.produkt_id and b.einheit in ('kg', 'l') and r.chf_pro_kg is not null
  order by (r.status = 'freigegeben') desc, k.id limit 1) w on true
union all
select z.inventur_id, 'zukauf', null, z.artikel_id, a.artikelnummer, z.bezeichnung, l.name,
       z.orte, z.einheit, null, null, z.menge, null, null, null, null, 'gezaehlt',
       z.menge, a.preis_pro_einheit, round(z.menge * a.preis_pro_einheit, 2),
       trim_scale(z.menge) || ' ' || z.einheit || coalesce(' × CHF ' || round(a.preis_pro_einheit, 2), '; [Preis]')
from (
  select g.inventur_id, g.artikel_id, g.bezeichnung, g.einheit, sum(g.menge) as menge,
         string_agg(g.ort || ': ' || trim_scale(g.menge), ', ' order by g.reihenfolge, g.ort) as orte
  from (select x.inventur_id, x.artikel_id, x.bezeichnung, x.einheit, k.name as ort, k.reihenfolge, sum(x.menge) as menge
        from inventur i join inventur_zaehlung x on x.inventur_id = i.id join kuehlstelle k on k.id = x.lagerort_id
        where i.gebucht_am is null and i.verworfen_am is null and x.produkt_id is null group by 1, 2, 3, 4, 5, 6) g
  group by 1, 2, 3, 4) z
left join artikel_mit_preis a on a.id = z.artikel_id
left join lieferant l on l.id = a.lieferant_id;
