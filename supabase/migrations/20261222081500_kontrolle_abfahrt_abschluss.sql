-- Sechs Punkte vor dem Spengler Cup (Durchsicht 22.12.2026, Entscheid Dominik 22.12.2026: «Ja, alle sechs Punkte»).
-- Hier die drei, die in der Datenbank rechnen:
--   1. Abfahrt: service.abfahrt_am = Tag, an dem die Ware Hünenberg verlässt. Der späteste Produktionstag ist dann
--      spätestens der Werktag davor. Bewusst pro Service und nur in der Vorausplanung: der Vorlauf des Anlasses
--      schneidet auch die Wellen, und die dürfen sich so kurz vor dem Anlass nicht verschieben.
--   2. Kontrolle schaut 5 statt 2 Werktage voraus; kontrolle_tage zählt pro Tag und Posten zusammen, was noch nicht
--      eingeplant ist.
--   3. Vorbei, aber nicht abgeschlossen: neuer gelber Hinweis kontrolle_abschluss_offen.

alter table public.service add column if not exists abfahrt_am date;
comment on column public.service.abfahrt_am is 'Tag, an dem die Ware Hünenberg verlässt (freiwillig). Vorausplanung: spätester Produktionstag = Werktag vor der Abfahrt, wenn das früher ist als Datum minus Vorlauf. Wellen und Einkauf rechnen weiter mit dem Vorlauf des Anlasses.';

create or replace function public.vorausplanung(p_heute date)
returns table (
  produkt_id uuid,
  produkt_nr integer,
  produkt text,
  kategorie text,
  anlass_id uuid,
  anlass text,
  produktion text,
  service_id uuid,
  service text,
  datum date,
  vorlauf_tage integer,
  einheit text,
  gruppe text,
  menge_bedarf numeric,
  menge_gepackt numeric,
  menge_aus_lager numeric,
  menge_fehlt numeric,
  ohne_menge boolean,
  frisch boolean,
  abgehakt boolean,
  haltbarkeit_tage integer,
  fruehestens date,
  spaetestens date,
  zustand text,
  ohne_werktag boolean,
  herleitung text
)
language sql
stable
security invoker
set search_path = public
as $$
with komp as materialized (
  -- Produzierbare Komponenten: Systemzuteilung ok, keine Lagerware, nicht nur vor Ort, mit Produkt
  select k.id as komponente_id, k.produkt_id, z.haltbarkeit_tage
  from komponente k
  join komponente_zuteilung z on z.id = k.id
  where k.produkt_id is not null and z.status = 'ok' and not z.ab_lager and not coalesce(z.nur_vor_ort, false)
), haltbar as materialized (
  -- Mehrere Komponenten pro Produkt: die kürzeste Haltbarkeit gilt
  select komp.produkt_id, min(komp.haltbarkeit_tage) as haltbarkeit_tage from komp group by komp.produkt_id
), anl as materialized (
  select a.id, a.name, a.produktion, a.vorlauf_tage,
         (select min(s.datum) from service s where s.anlass_id = a.id) as datum,
         (select min(s.abfahrt_am) from service s where s.anlass_id = a.id) as abfahrt_am
  from anlass a
  where a.status = 'bestaetigt'
), gepackt_service as materialized (
  -- Schon in Kisten gepackt: zählt für den Service der Kiste
  select ki.service_id, c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe, sum(e.menge) as menge
  from lagereinheit e
  join charge c on c.id = e.charge_id
  join kiste ki on ki.id = e.kiste_id
  where e.zustand = 'in_kiste' and ki.service_id is not null
  group by 1, 2, 3
), gepackt_anlass as materialized (
  select s.anlass_id, g.produkt_id, g.gruppe, sum(g.menge) as menge
  from gepackt_service g join service s on s.id = g.service_id
  group by 1, 2, 3
), roh as materialized (
  -- Services der Wellen-Anlässe ab heute
  select 'w|' || w.datum::text as reihe, w.datum, n.id as anlass_id, n.name as anlass, n.produktion, w.service_id, w.service,
         n.vorlauf_tage, s.abfahrt_am, k.produkt_id, (case when w.einheit_total in ('kg', 'l') then 'kg|l' else w.einheit_total end) as gruppe,
         w.einheit_total as einheit, false as frisch,
         (pa.erledigt_am is not null and not exists (
            select 1 from charge c where c.saison_id = w.saison_id and c.welle_nr = w.welle_nr and c.komponente_id = w.komponente_id)) as abgehakt,
         w.menge
  from bedarf_service_welle w
  join service s on s.id = w.service_id
  join anl n on n.id = s.anlass_id and n.produktion = 'wellen'
  join komp k on k.komponente_id = w.komponente_id
  left join produktion_aufgabe pa on pa.saison_id = w.saison_id and pa.komponente_id = w.komponente_id and pa.welle_nr = w.welle_nr
  where w.datum >= p_heute
  union all
  -- Kleinanlässe ab heute (Datum = erster Service)
  select 'a|' || n.id::text, n.datum, n.id, n.name, n.produktion, null::uuid, null::text,
         n.vorlauf_tage, n.abfahrt_am, k.produkt_id, (case when p.einheit_total in ('kg', 'l') then 'kg|l' else p.einheit_total end),
         p.einheit_total, coalesce(q.quelle = 'frisch', false),
         (t.erledigt_am is not null and not exists (
            select 1 from charge c where c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)),
         p.menge_total
  from produktionsliste_anlass p
  join anl n on n.id = p.anlass_id and n.produktion = 'anlass'
  join komp k on k.komponente_id = p.komponente_id
  left join anlass_quelle q on q.anlass_id = p.anlass_id and q.komponente_id = p.komponente_id
  left join produktion_aufgabe_anlass t on t.anlass_id = p.anlass_id and t.komponente_id = p.komponente_id
  where n.datum >= p_heute
), bedarf as materialized (
  -- Ein Bedarf pro Produkt und Service (Welle) bzw. Kleinanlass
  select r.reihe, r.datum, r.anlass_id, r.anlass, r.produktion, r.service_id, r.service, r.vorlauf_tage, r.abfahrt_am, r.produkt_id, r.gruppe,
         min(r.einheit) as einheit, bool_or(r.frisch) as frisch, bool_and(r.abgehakt) as abgehakt,
         sum(r.menge) as menge, bool_or(r.menge is null) as ohne_menge
  from roh r
  group by r.reihe, r.datum, r.anlass_id, r.anlass, r.produktion, r.service_id, r.service, r.vorlauf_tage, r.abfahrt_am, r.produkt_id, r.gruppe
), netto as materialized (
  select b.*, x.gepackt,
         case when b.abgehakt then 0 else greatest(coalesce(b.menge, 0) - x.gepackt, 0) end as offen
  from bedarf b
  left join gepackt_service gs on b.service_id is not null and gs.service_id = b.service_id and gs.produkt_id = b.produkt_id and gs.gruppe = b.gruppe
  left join gepackt_anlass ga on b.service_id is null and ga.anlass_id = b.anlass_id and ga.produkt_id = b.produkt_id and ga.gruppe = b.gruppe
  cross join lateral (select least(coalesce(b.menge, 0), coalesce(gs.menge, ga.menge, 0)) as gepackt) x
), lager as materialized (
  -- Etikettierte Beutel im Lager, die heute noch nicht abgelaufen sind
  select c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe,
         coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis, sum(e.menge) as menge
  from lagereinheit e
  join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= p_heute
  group by 1, 2, 3
), reihenfolge as materialized (
  -- Erstes Event zuerst: was frühere Bedarfe aus dem Topf brauchen (frisch und Abgehaktes ziehen nichts)
  select n.*,
         coalesce(sum(case when n.frisch then 0 else n.offen end) over (
           partition by n.produkt_id, n.gruppe order by n.datum, n.reihe, n.service_id
           rows between unbounded preceding and 1 preceding), 0) as vorher,
         (select coalesce(sum(l.menge), 0) from lager l
          where l.produkt_id = n.produkt_id and l.gruppe = n.gruppe and l.verbrauchen_bis >= n.datum) as im_lager_haltbar,
         (select coalesce(bool_or(l.gruppe = 'kg|l'), false) from lager l
          where l.produkt_id = n.produkt_id and l.gruppe = n.gruppe and n.gruppe = 'kg|l') as kg_l
  from netto n
), gerechnet as materialized (
  select r.*,
         case when r.frisch or r.abgehakt then 0 else greatest(least(r.offen, r.im_lager_haltbar - r.vorher), 0) end as aus_lager,
         h.haltbarkeit_tage,
         -- Fährt die Ware früher ab, gilt der Werktag vor der Abfahrt (least übergeht null)
         werktag_bis(least(r.datum - r.vorlauf_tage, r.abfahrt_am - 1)) as spaetestens,
         case when h.haltbarkeit_tage is null then null
              else (r.datum - h.haltbarkeit_tage)
                   + case extract(isodow from r.datum - h.haltbarkeit_tage)::int when 6 then 2 when 7 then 1 else 0 end end as fruehestens
  from reihenfolge r
  left join haltbar h on h.produkt_id = r.produkt_id
), fertig as (
  select g.*, g.offen - g.aus_lager as fehlt,
         case when g.abgehakt then 'abgehakt'
              when g.menge is null then 'ohne_menge'
              when g.offen - g.aus_lager <= 0 then 'gedeckt'
              when g.fruehestens is null then 'ohne_haltbarkeit'
              when g.fruehestens <= p_heute then 'jetzt'
              else 'spaeter' end as zustand
  from gerechnet g
)
select f.produkt_id, p.nr, p.name, p.kategorie,
       f.anlass_id, f.anlass, f.produktion, f.service_id, f.service, f.datum, f.vorlauf_tage, f.einheit, f.gruppe,
       round(f.menge, 3), round(f.gepackt, 3), round(f.aus_lager, 3), round(f.fehlt, 3),
       f.ohne_menge, f.frisch, f.abgehakt,
       f.haltbarkeit_tage, f.fruehestens, f.spaetestens, f.zustand,
       (f.fruehestens is not null and f.fruehestens > f.spaetestens),
       concat_ws('; ',
         case when f.abgehakt then 'im Küchenpass abgehakt, aber ohne Beutel im Lager: gilt als erledigt' end,
         case when f.menge is null then 'Menge pro Gast fehlt: [Menge]'
              else 'Bedarf ' || trim_scale(round(f.menge, 3)) || ' ' || f.einheit end,
         case when f.ohne_menge and f.menge is not null then 'eine Zeile ohne Menge pro Gast: [Menge]' end,
         case when f.gepackt > 0 then 'schon gepackt ' || trim_scale(round(f.gepackt, 3)) || ' ' || f.einheit end,
         case when f.frisch then 'von Hand: frisch produzieren, nichts aus dem Lager'
              when not f.abgehakt then
                'im Lager haltbar bis ' || to_char(f.datum, 'DD.MM.') || ' ' || trim_scale(round(f.im_lager_haltbar, 3)) || ' ' || f.einheit
                || case when least(f.vorher, f.im_lager_haltbar) > 0 then ', davon für frühere Bedarfe ' || trim_scale(round(least(f.vorher, f.im_lager_haltbar), 3)) || ' ' || f.einheit else '' end
                || ', für diesen ' || trim_scale(round(f.aus_lager, 3)) || ' ' || f.einheit end,
         case when f.kg_l then '1 l = 1 kg angenommen' end,
         case when not f.abgehakt and f.menge is not null then 'fehlt ' || trim_scale(round(f.fehlt, 3)) || ' ' || f.einheit end,
         case when f.haltbarkeit_tage is null then 'Haltbarkeit [Haltbarkeit]: kein frühester Tag'
              else 'frühestens ' || to_char(f.fruehestens, 'DD.MM.YYYY') || ' (' || to_char(f.datum, 'DD.MM.') || ' minus '
                   || f.haltbarkeit_tage || ' Tage Haltbarkeit' || case when f.fruehestens <> f.datum - f.haltbarkeit_tage then ', Wochenende auf Montag' else '' end || ')' end,
         'spätestens ' || to_char(f.spaetestens, 'DD.MM.YYYY') || ' (' || to_char(f.datum, 'DD.MM.') || ' minus ' || f.vorlauf_tage || ' Tag(e) Vorlauf'
           || case when f.abfahrt_am - 1 < f.datum - f.vorlauf_tage then ', Abfahrt ' || to_char(f.abfahrt_am, 'DD.MM.') || ' minus 1 Tag' else '' end
           || case when f.spaetestens <> least(f.datum - f.vorlauf_tage, f.abfahrt_am - 1) then ', auf den Werktag davor' else '' end || ')'
       )
from fertig f
join produkt p on p.id = f.produkt_id;
$$;

-- Fünfter Werktag nach heute (Mo–Fr; Feiertage sind normale Produktionstage, Entscheid 17.12.2026)
create or replace function public.kontrolle_knapp_bis(p_heute date)
returns date
language sql
immutable
set search_path = public
as $$
  select p_heute + case extract(isodow from p_heute)::int when 6 then 6 when 7 then 5 else 7 end;
$$;
comment on function public.kontrolle_knapp_bis(date) is 'Bis wann die Kontrolle vor dem spätesten Produktionstag warnt: fünfter Werktag nach p_heute.';

-- Produktionshinweise einzeln (bisher ein Teil von kontrolle): Grundlage für die Hinweise pro Anlass und die Summe pro Tag
create or replace function public.kontrolle_produktion(p_heute date, p_tage integer default 21)
returns table (
  code text,
  produkt_id uuid,
  produkt text,
  anlass_id uuid,
  anlass text,
  service text,
  datum date,
  fruehestens date,
  spaetestens date,
  menge_fehlt numeric,
  einheit text,
  gruppe text,
  termin_spaet date
)
language sql
stable
security invoker
set search_path = public
as $$
with b as materialized (
  select * from vorausplanung(p_heute)
), grenze as (
  select kontrolle_knapp_bis(p_heute) as knapp_bis, p_heute + p_tage as zeitraum_bis
), termin as materialized (
  -- Offene Termine ab heute, mit dem Bedarf, für den sie eingeplant sind (Befund Review 19.12.2026: vorher zählte
  -- jeder Termin für das Produkt, auch einer für einen anderen Anlass):
  --   * Kleinanlass: Termin mit diesem Anlass
  --   * Wellen-Anlass: Termin mit Saison und Welle, die diesen Service bedient (bedarf_service_welle)
  --   * Lagerproduktion: zählt für jeden Bedarf des Produkts (das Lager geht an den ersten Anlass zuerst)
  select k.produkt_id, t.tag, t.anlass_id, null::uuid as service_id, false as lager
  from produktion_termin t join komponente k on k.id = t.komponente_id
  where t.erledigt_am is null and t.tag >= p_heute and t.anlass_id is not null and k.produkt_id is not null
  union all
  select distinct k.produkt_id, t.tag, null::uuid, w.service_id, false
  from produktion_termin t
  join komponente k on k.id = t.komponente_id
  join bedarf_service_welle w on w.saison_id = t.saison_id and w.welle_nr = t.welle_nr and w.komponente_id = t.komponente_id
  where t.erledigt_am is null and t.tag >= p_heute and t.anlass_id is null and k.produkt_id is not null
  union all
  select k.produkt_id, l.tag, null::uuid, null::uuid, true
  from lagerproduktion l join komponente k on k.id = l.komponente_id
  where l.erledigt_am is null and l.tag >= p_heute and k.produkt_id is not null
), prod as (
  select b.*,
         (select min(t.tag) from termin t where t.produkt_id = b.produkt_id and (t.lager or t.anlass_id = b.anlass_id or t.service_id = b.service_id) and t.tag <= greatest(b.spaetestens, p_heute)) as termin_rechtzeitig,
         (select min(t.tag) from termin t where t.produkt_id = b.produkt_id and (t.lager or t.anlass_id = b.anlass_id or t.service_id = b.service_id) and t.tag > greatest(b.spaetestens, p_heute)) as termin_spaet
  from b
  where b.zustand in ('jetzt', 'spaeter', 'ohne_haltbarkeit')
), prod_treffer as (
  select p.*,
         case
           when p.zustand = 'jetzt' and p.datum = p_heute then 'kontrolle_anlasstag'
           when p.zustand = 'jetzt' and p.termin_rechtzeitig is not null then null
           when p.zustand = 'jetzt' and p.termin_spaet is not null then 'kontrolle_zu_spaet_eingeplant'
           when p.zustand = 'jetzt' and p.spaetestens < p_heute then 'kontrolle_spaetestens_vorbei'
           when p.zustand = 'jetzt' and p.spaetestens = p_heute then 'kontrolle_spaetestens_heute'
           when p.zustand = 'jetzt' and p.spaetestens <= g.knapp_bis then 'kontrolle_fenster_knapp'
           when p.zustand = 'spaeter' and p.ohne_werktag and p.datum <= g.zeitraum_bis then 'kontrolle_ohne_werktag'
           when p.zustand = 'ohne_haltbarkeit' and p.datum <= g.zeitraum_bis then 'kontrolle_ohne_haltbarkeit'
         end as code
  from prod p cross join grenze g
)
select t.code, t.produkt_id, t.produkt, t.anlass_id, t.anlass, t.service, t.datum, t.fruehestens, t.spaetestens,
       t.menge_fehlt, t.einheit, t.gruppe, t.termin_spaet
from prod_treffer t
where t.code is not null;
$$;
comment on function public.kontrolle_produktion(date, integer) is 'Produktionshinweise der Kontrolle, eine Zeile pro Produkt und Bedarf (Service bzw. Kleinanlass) mit dem Code der Prüfregel.';

create or replace function public.kontrolle(p_heute date, p_tage integer default 21)
returns table (
  farbe text,
  code text,
  text text,
  anlass_id uuid,
  anlass text,
  datum date,
  spaetestens date,
  anzahl integer,
  bezuege text[],
  herleitung text,
  rang integer
)
language sql
stable
security invoker
set search_path = public
as $$
with grenze as (
  select kontrolle_knapp_bis(p_heute) as knapp_bis, p_heute + p_tage as zeitraum_bis
), prod_gruppe as (
  select t.code, t.anlass_id, min(t.anlass) as anlass, min(t.datum) as datum, min(t.spaetestens) as spaetestens,
         count(*)::integer as anzahl,
         array_agg(
           t.produkt
           || case when t.menge_fehlt > 0 then ' ' || trim_scale(t.menge_fehlt) || ' ' || t.einheit else '' end
           || ' (' || coalesce(t.service || ', ', '') || to_char(t.datum, 'DD.MM.')
           || case when t.code in ('kontrolle_ohne_werktag', 'kontrolle_ohne_haltbarkeit') then ''
                   else ', spätestens ' || to_char(t.spaetestens, 'DD.MM.') end
           || case when t.code = 'kontrolle_ohne_werktag' then ', frühestens ' || to_char(t.fruehestens, 'DD.MM.') || ', spätestens ' || to_char(t.spaetestens, 'DD.MM.') else '' end
           || case when t.termin_spaet is not null then ', eingeplant am ' || to_char(t.termin_spaet, 'DD.MM.') else '' end
           || ')'
           order by t.spaetestens, t.datum, t.produkt, t.service) as bezuege
  from kontrolle_produktion(p_heute, p_tage) t
  group by t.code, t.anlass_id
), anl as materialized (
  select a.id, a.name, a.status,
         coalesce((select min(s.datum) from service s where s.anlass_id = a.id), a.datum) as datum
  from anlass a
  where a.status in ('bestaetigt', 'offerte', 'durchgefuehrt')
), anl_im_zeitraum as (
  select n.* from anl n cross join grenze g
  where n.datum is null or (n.datum >= p_heute and n.datum <= g.zeitraum_bis)
), anlass_treffer as (
  select h.code, h.anlass_id, h.bezug
  from anlass_pruefhinweis h
  join anl_im_zeitraum n on n.id = h.anlass_id and n.status = 'bestaetigt'
  union all
  -- Systemzuteilung ok, aber kein Produkt: Vorausplanung und Lagerabgleich sehen die Komponente nicht
  select distinct 'kontrolle_ohne_produkt', n.id, k.name
  from anl_im_zeitraum n
  join menuelinie l on l.anlass_id = n.id
  join menuelinie_gericht mg on mg.menuelinie_id = l.id
  join menuelinie_komponente mk on mk.linie_gericht_id = mg.id
  join komponente k on k.id = mk.komponente_id
  join komponente_zuteilung z on z.id = k.id
  where n.status = 'bestaetigt' and k.produkt_id is null and z.status = 'ok'
    and not z.ab_lager and not coalesce(z.nur_vor_ort, false)
  union all
  select 'kontrolle_offerte', n.id, null
  from anl_im_zeitraum n
  where n.status = 'offerte' and n.datum is not null
  union all
  -- Vorbei, aber es liegen noch Beutel in nicht abgeschlossenen Kisten: sie zählen sonst weiter zum Bestand.
  -- Wellen-Anlass pro Service (Spiel), Kleinanlass erst nach seinem letzten Tag.
  select 'kontrolle_abschluss_offen', a.id,
         s.name || coalesce(' ' || to_char(s.datum, 'DD.MM.'), '') || ': ' || count(distinct ki.id) || case when count(distinct ki.id) = 1 then ' Kiste, ' else ' Kisten, ' end || count(*) || ' Beutel'
  from anlass a
  join service s on s.anlass_id = a.id
  join kiste ki on ki.service_id = s.id and ki.zustand not in ('abgeschlossen', 'aufgeloest')
  join lagereinheit e on e.kiste_id = ki.id and e.zustand = 'in_kiste'
  where a.status in ('bestaetigt', 'durchgefuehrt')
    and (case when a.produktion = 'wellen' then s.datum else anlass_ende(a.id) end) < p_heute
  group by a.id, s.id, s.name, s.datum
), anlass_gruppe as (
  select t.code, t.anlass_id, min(n.name) as anlass, min(n.datum) as datum, null::date as spaetestens,
         count(*)::integer as anzahl,
         coalesce(array_agg(distinct t.bezug) filter (where t.bezug is not null), '{}') as bezuege
  from anlass_treffer t join anl n on n.id = t.anlass_id
  group by t.code, t.anlass_id
), alle as (
  select g.*, 'produktion' as quelle from prod_gruppe g
  union all
  select g.*, 'anlass' from anlass_gruppe g
)
select r.farbe, a.code, r.text, a.anlass_id, a.anlass, a.datum, a.spaetestens, a.anzahl, a.bezuege,
       concat_ws('; ',
         'Stichtag ' || to_char(p_heute, 'DD.MM.YYYY'),
         case when a.quelle = 'produktion' then
           'aus der Vorausplanung: Bedarf minus Lager (erstes Event zuerst) und Gepacktes'
           || '; spätestens = Bedarfstag minus Vorlauf, auf den Werktag davor; frühestens = Bedarfstag minus Haltbarkeit'
           || case a.code
                when 'kontrolle_fenster_knapp' then '; nächste 5 Werktage = bis ' || to_char((select knapp_bis from grenze), 'DD.MM.YYYY')
                     || '; eingeplant zählt ein offener Termin auf «Heute» für diesen Anlass (Welle: für diesen Service) oder eine Lagerproduktion ab heute bis zum spätesten Tag'
                when 'kontrolle_spaetestens_heute' then '; eingeplant zählt ein offener Termin auf «Heute» für diesen Anlass (Welle: für diesen Service) oder eine Lagerproduktion für heute'
                when 'kontrolle_spaetestens_vorbei' then '; kein offener Termin ab heute für diesen Anlass'
                when 'kontrolle_zu_spaet_eingeplant' then '; offener Termin erst nach dem spätesten Tag'
                when 'kontrolle_anlasstag' then '; produziert = Beutel etikettiert oder im Küchenpass abgehakt'
                else '' end
         when a.code = 'kontrolle_abschluss_offen' then
           'Service vor dem Stichtag (Kleinanlass: letzter Tag), Kiste weder abgeschlossen noch aufgelöst, mit Beuteln; abgeschlossen wird auf der Packliste'
         else
           'bestätigter Anlass mit erstem Service bis ' || to_char((select zeitraum_bis from grenze), 'DD.MM.YYYY') || ' (' || p_tage || ' Tage) oder ohne Datum'
           || case a.code
                when 'kontrolle_ohne_produkt' then '; Systemzuteilung ok, nicht Lagerware, nicht vor Ort, aber kein Produkt zugeordnet'
                when 'kontrolle_offerte' then '; Status Offerte, erster Service im Zeitraum'
                else '; Vollständigkeit wie im Anlass (Prüfhinweise)' end
         end
       ),
       (case r.farbe when 'rot' then 0 else 1 end) * 100
       + case a.code
           when 'kontrolle_spaetestens_vorbei' then 1 when 'kontrolle_spaetestens_heute' then 2 when 'kontrolle_anlasstag' then 3
           when 'kontrolle_fenster_knapp' then 4 when 'kontrolle_zu_spaet_eingeplant' then 5 when 'kontrolle_ohne_werktag' then 6
           when 'kontrolle_ohne_haltbarkeit' then 7 when 'kontrolle_offerte' then 8 when 'kontrolle_abschluss_offen' then 9 when 'kontrolle_ohne_produkt' then 30
           else 10 end
from alle a
join pruefregel r on r.code = a.code;
$$;

comment on function public.kontrolle(date, integer) is 'Tägliche Kontrolle: Prüfhinweise rot/gelb über alle Anlässe, pro Anlass und Regel zusammengefasst. Produktion aus kontrolle_produktion (fehlt noch, spätester Tag vorbei/heute/in 5 Werktagen, nicht eingeplant), Vollständigkeit aus anlass_pruefhinweis für bestätigte Anlässe im Zeitraum (p_tage), dazu Komponenten ohne Produkt, Offerten im Zeitraum und vergangene Services mit nicht abgeschlossenen Kisten. Sperrt nichts.';

create or replace function public.kontrolle_tage(p_heute date)
returns table (
  tag date,
  posten text,
  produkte integer,
  kg numeric,
  stueck numeric,
  herleitung text
)
language sql
stable
security invoker
set search_path = public
as $$
with patisserie as (
  select distinct k.produkt_id from komponente k where k.posten = 'Patisserie' and k.produkt_id is not null
)
select greatest(t.spaetestens, p_heute), case when p.produkt_id is null then 'Küche' else 'Patisserie' end,
       count(distinct t.produkt_id)::integer,
       round(coalesce(sum(t.menge_fehlt) filter (where t.gruppe = 'kg|l'), 0), 1),
       round(coalesce(sum(t.menge_fehlt) filter (where t.gruppe is distinct from 'kg|l'), 0), 0),
       'Fehlmengen aus der Vorausplanung mit diesem spätesten Produktionstag, ohne rechtzeitigen Termin; 1 l = 1 kg angenommen; vergangene Tage zählen zu heute'
from kontrolle_produktion(p_heute) t
left join patisserie p on p.produkt_id = t.produkt_id
where t.code in ('kontrolle_spaetestens_vorbei', 'kontrolle_spaetestens_heute', 'kontrolle_fenster_knapp', 'kontrolle_zu_spaet_eingeplant')
group by 1, 2
order by 1, 2;
$$;
comment on function public.kontrolle_tage(date) is 'Was pro spätestem Produktionstag noch nicht eingeplant ist: Anzahl Produkte, kg (l als kg) und Stück, getrennt nach Küche und Patisserie (komponente.posten).';

create or replace view public.kontrolle_tage_heute
with (security_invoker = true)
as select * from public.kontrolle_tage((now() at time zone 'Europe/Zurich')::date);
comment on view public.kontrolle_tage_heute is 'kontrolle_tage mit dem heutigen Tag (Zürich).';

insert into public.pruefregel (code, farbe, text) values
  ('kontrolle_fenster_knapp', 'gelb', 'Spätester Produktionstag in den nächsten 5 Werktagen, noch nicht eingeplant'),
  ('kontrolle_abschluss_offen', 'gelb', 'Vorbei, aber noch nicht abgeschlossen: Beutel in Kisten sind nicht ausgebucht')
on conflict (code) do update set text = excluded.text;

revoke all on function public.kontrolle_knapp_bis(date) from public, anon;
revoke all on function public.kontrolle_produktion(date, integer) from public, anon;
revoke all on function public.kontrolle_tage(date) from public, anon;
grant execute on function public.kontrolle_knapp_bis(date) to authenticated;
grant execute on function public.kontrolle_produktion(date, integer) to authenticated;
grant execute on function public.kontrolle_tage(date) to authenticated;
revoke all on public.kontrolle_tage_heute from anon;
grant select on public.kontrolle_tage_heute to authenticated;
