-- Vorausplanung (Wunsch Dominik 19.12.2026): «nicht nur die Vorschau, sondern eine vernünftige Planungsgrundlage».
-- Pro Produkt über alle kommenden Anlässe: Bedarf, abzüglich Lager, und das Zeitfenster, ab wann (Haltbarkeit)
-- frühestens und bis wann (Anlass minus Vorlauf, Werktag) spätestens produziert werden muss.
--
-- Regeln (wie anlass_lager_anrechnung, Migration 20261216153527):
--   * Lager ist nicht pro Welle reserviert: alle offenen Bedarfe (Services der Wellen-Anlässe ab heute, Kleinanlässe)
--     werden nach Datum aus einem Topf pro Produkt bedient, bei gleichem Datum Kleinanlass vor Welle.
--   * Gezählt werden etikettierte Beutel im Lager, die am Bedarfstag noch haltbar sind. Schon in Kisten Gepacktes
--     zählt für den Service bzw. Anlass der Kiste. kg und l gelten als eine Einheit (Annahme 1 l = 1 kg).
--   * Im Küchenpass abgehakt, aber ohne Charge (keine Beutel): gilt als erledigt, sonst würde doppelt gezählt.
--   * Von Hand «frisch» (anlass_quelle) nimmt nichts aus dem Lager.
--   * Nur Komponenten mit Systemzuteilung ok; Lagerware, Zukauf und was erst vor Ort entsteht, fehlen.
-- Zeitfenster:
--   * frühestens = Bedarfsdatum minus Haltbarkeit (kürzeste Haltbarkeit der Komponenten des Produkts), Samstag oder
--     Sonntag auf den Montag danach. Ab diesem Tag hält, was produziert wird, bis zum Bedarf.
--   * spätestens = Bedarfsdatum minus Vorlauf des Anlasses, auf den Werktag davor (werktag_bis, Mo–Fr; Feiertage
--     sind normale Produktionstage, Entscheid Dominik 17.12.2026).
--   * Liegt spätestens schon zurück, ist das kein Fehler (Dominik 05.12.: lieber Toleranz): zustand bleibt «jetzt».
-- Die Rechnung steckt in Funktionen mit festem Stichtag (p_heute), damit der Test mit festen Daten rechnen kann;
-- die Views rufen sie mit dem heutigen Tag in Zürich auf.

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
         (select min(s.datum) from service s where s.anlass_id = a.id) as datum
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
         n.vorlauf_tage, k.produkt_id, (case when w.einheit_total in ('kg', 'l') then 'kg|l' else w.einheit_total end) as gruppe,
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
         n.vorlauf_tage, k.produkt_id, (case when p.einheit_total in ('kg', 'l') then 'kg|l' else p.einheit_total end),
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
  select r.reihe, r.datum, r.anlass_id, r.anlass, r.produktion, r.service_id, r.service, r.vorlauf_tage, r.produkt_id, r.gruppe,
         min(r.einheit) as einheit, bool_or(r.frisch) as frisch, bool_and(r.abgehakt) as abgehakt,
         sum(r.menge) as menge, bool_or(r.menge is null) as ohne_menge
  from roh r
  group by r.reihe, r.datum, r.anlass_id, r.anlass, r.produktion, r.service_id, r.service, r.vorlauf_tage, r.produkt_id, r.gruppe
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
         werktag_bis(r.datum - r.vorlauf_tage) as spaetestens,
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
           || case when f.spaetestens <> f.datum - f.vorlauf_tage then ', auf den Werktag davor' else '' end || ')'
       )
from fertig f
join produkt p on p.id = f.produkt_id;
$$;

comment on function public.vorausplanung(date) is 'Vorausplanung (19.12.2026): pro Produkt und Bedarf (Service eines Wellen-Anlasses oder Kleinanlass ab p_heute) Bedarf, Gepacktes, Menge aus dem Lager (erstes Event zuerst), Fehlmenge und Zeitfenster frühestens (Datum minus Haltbarkeit, Wochenende auf Montag) bis spätestens (Datum minus Vorlauf, Werktag). zustand: jetzt (heute produzierbar), spaeter, gedeckt, abgehakt, ohne_menge, ohne_haltbarkeit.';

create or replace function public.vorausplanung_produkt(p_heute date)
returns table (
  produkt_id uuid,
  produkt_nr integer,
  produkt text,
  kategorie text,
  einheit text,
  gruppe text,
  haltbarkeit_tage integer,
  menge_im_lager numeric,
  menge_bedarf numeric,
  menge_aus_lager numeric,
  menge_fehlt numeric,
  menge_jetzt numeric,
  jetzt_bis date,
  jetzt_spaetestens date,
  menge_spaeter numeric,
  spaeter_ab date,
  spaeter_spaetestens date,
  naechster_bedarf date,
  letzter_bedarf date,
  bedarfe integer,
  anlaesse text,
  ohne_menge boolean,
  ohne_werktag boolean,
  eingeplant_am date,
  zustand text,
  herleitung text
)
language sql
stable
security invoker
set search_path = public
as $$
with b as materialized (
  select * from vorausplanung(p_heute)
), lager as materialized (
  select c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe, sum(e.menge) as menge
  from lagereinheit e
  join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= p_heute
  group by 1, 2
), termin as materialized (
  -- Schon eingeplant: offener Termin auf «Heute» (Anlass, Welle) oder offene Lagerproduktion
  select k.produkt_id, min(x.tag) as tag
  from (select t.komponente_id, t.tag from produktion_termin t where t.erledigt_am is null
        union all
        select l.komponente_id, l.tag from lagerproduktion l where l.erledigt_am is null) x
  join komponente k on k.id = x.komponente_id
  where k.produkt_id is not null
  group by k.produkt_id
), anl as (
  select b.produkt_id, b.gruppe, b.anlass, min(b.datum) as datum
  from b where b.zustand <> 'abgehakt'
  group by 1, 2, 3
), summe as (
  select b.produkt_id, b.gruppe, min(b.produkt_nr) as produkt_nr, min(b.produkt) as produkt, min(b.kategorie) as kategorie,
         mode() within group (order by b.einheit) as einheit,
         min(b.haltbarkeit_tage) as haltbarkeit_tage,
         sum(b.menge_bedarf) filter (where not b.abgehakt) as menge_bedarf,
         sum(b.menge_aus_lager) as menge_aus_lager,
         sum(b.menge_fehlt) filter (where not b.abgehakt) as menge_fehlt,
         coalesce(sum(b.menge_fehlt) filter (where b.zustand = 'jetzt'), 0) as menge_jetzt,
         max(b.datum) filter (where b.zustand = 'jetzt') as jetzt_bis,
         min(b.spaetestens) filter (where b.zustand = 'jetzt') as jetzt_spaetestens,
         coalesce(sum(b.menge_fehlt) filter (where b.zustand = 'spaeter'), 0) as menge_spaeter,
         min(b.fruehestens) filter (where b.zustand = 'spaeter') as spaeter_ab,
         min(b.spaetestens) filter (where b.zustand = 'spaeter') as spaeter_spaetestens,
         min(b.datum) filter (where b.zustand <> 'abgehakt') as naechster_bedarf,
         max(b.datum) filter (where b.zustand <> 'abgehakt') as letzter_bedarf,
         (count(*) filter (where b.zustand <> 'abgehakt'))::integer as bedarfe,
         bool_or(b.zustand = 'ohne_menge') as ohne_menge,
         bool_or(b.ohne_werktag and b.zustand in ('jetzt', 'spaeter')) as ohne_werktag,
         bool_or(b.zustand = 'ohne_haltbarkeit') as ohne_haltbarkeit
  from b
  group by b.produkt_id, b.gruppe
)
select s.produkt_id, s.produkt_nr, s.produkt, s.kategorie, s.einheit, s.gruppe, s.haltbarkeit_tage,
       round(coalesce(l.menge, 0), 3), s.menge_bedarf, s.menge_aus_lager, s.menge_fehlt,
       s.menge_jetzt, s.jetzt_bis, s.jetzt_spaetestens, s.menge_spaeter, s.spaeter_ab, s.spaeter_spaetestens,
       s.naechster_bedarf, s.letzter_bedarf, s.bedarfe,
       (select string_agg(a.anlass, ', ' order by a.datum, a.anlass) from anl a where a.produkt_id = s.produkt_id and a.gruppe = s.gruppe),
       s.ohne_menge, s.ohne_werktag, t.tag,
       case when s.menge_jetzt > 0 then 'jetzt'
            when s.menge_spaeter > 0 then 'spaeter'
            when s.ohne_haltbarkeit then 'ohne_haltbarkeit'
            when s.ohne_menge then 'ohne_menge'
            when s.bedarfe = 0 then 'abgehakt'
            else 'gedeckt' end,
       concat_ws('; ',
         'Bedarf ' || trim_scale(coalesce(s.menge_bedarf, 0)) || ' ' || s.einheit || ' in ' || s.bedarfe || ' Service(s) bzw. Anlässen',
         'aus dem Lager ' || trim_scale(coalesce(s.menge_aus_lager, 0)) || ' ' || s.einheit
           || ' (im Lager ' || trim_scale(round(coalesce(l.menge, 0), 3)) || ' ' || s.einheit || ', erstes Event zuerst)',
         'fehlt ' || trim_scale(coalesce(s.menge_fehlt, 0)) || ' ' || s.einheit,
         case when s.menge_jetzt > 0 then 'heute produzierbar ' || trim_scale(s.menge_jetzt) || ' ' || s.einheit
              || ': bei ' || s.haltbarkeit_tage || ' Tagen Haltbarkeit hält es bis ' || to_char(p_heute + s.haltbarkeit_tage, 'DD.MM.YYYY')
              || ' und deckt die Bedarfe bis ' || to_char(s.jetzt_bis, 'DD.MM.YYYY') end,
         case when s.menge_spaeter > 0 then trim_scale(s.menge_spaeter) || ' ' || s.einheit || ' erst ab '
              || to_char(s.spaeter_ab, 'DD.MM.YYYY') || ' produzieren (Haltbarkeit)' end,
         case when s.ohne_menge then 'Bedarf ohne Menge pro Gast: [Menge]' end,
         case when s.ohne_haltbarkeit then 'Haltbarkeit fehlt: [Haltbarkeit]' end,
         case when t.tag is not null then 'eingeplant am ' || to_char(t.tag, 'DD.MM.YYYY') end
       )
from summe s
left join lager l on l.produkt_id = s.produkt_id and l.gruppe = s.gruppe
left join termin t on t.produkt_id = s.produkt_id;
$$;

comment on function public.vorausplanung_produkt(date) is 'Vorausplanung pro Produkt (19.12.2026): Summe aus vorausplanung(p_heute). menge_jetzt = Fehlmenge, die heute schon produziert werden kann (hält bis zum Bedarf), jetzt_bis = letzter Bedarf, den sie deckt, jetzt_spaetestens = erster Produktionstag, an dem sie gebraucht wird. menge_spaeter/spaeter_ab = was erst später produziert werden kann. zustand: jetzt, spaeter, gedeckt, ohne_menge, ohne_haltbarkeit, abgehakt.';

create or replace view public.vorausplanung_bedarf
with (security_invoker = true)
as select * from public.vorausplanung((now() at time zone 'Europe/Zurich')::date);

comment on view public.vorausplanung_bedarf is 'Vorausplanung pro Bedarf mit dem heutigen Tag (Zürich); siehe Funktion vorausplanung(date).';

create or replace view public.vorausplanung_uebersicht
with (security_invoker = true)
as select * from public.vorausplanung_produkt((now() at time zone 'Europe/Zurich')::date);

comment on view public.vorausplanung_uebersicht is 'Vorausplanung pro Produkt mit dem heutigen Tag (Zürich); siehe Funktion vorausplanung_produkt(date).';

-- Lesen dürfen alle angemeldeten Benutzer (wie die übrigen Planungs-Views); anon nicht.
revoke all on function public.vorausplanung(date) from public, anon;
revoke all on function public.vorausplanung_produkt(date) from public, anon;
grant execute on function public.vorausplanung(date) to authenticated;
grant execute on function public.vorausplanung_produkt(date) to authenticated;
revoke all on public.vorausplanung_bedarf, public.vorausplanung_uebersicht from anon;
grant select on public.vorausplanung_bedarf, public.vorausplanung_uebersicht to authenticated;
