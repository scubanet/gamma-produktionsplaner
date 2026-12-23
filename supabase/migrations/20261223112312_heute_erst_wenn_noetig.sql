-- Heute zeigt eine Produktion erst zum Tag, an dem sie wirklich nötig ist (Meldung Dominik 23.12.2026: «Ich habe jetzt für
-- Freitag die Liste voll. Das ist gar nicht realisierbar.»).
--
-- Ursache: Der Wellenvorschlag gibt allen Komponenten einer Haltbarkeit denselben Produktionstag, Welle 1 ist überall der
-- 24.12. Damit standen auch Produktionen auf der Liste, deren erster Anlass erst Mitte Januar ist. Dazu zeigte die Liste
-- eines kommenden Tages alles Offene der Tage davor als überfällig, also doppelt.
--
--  1. wellen_faellig(p_heute): spätester Tag pro Welle und Komponente aus dem ersten Bedarf, der nach Lager und offener
--     Lagerproduktion noch fehlt. Dieselbe Regel wie in der Vorausplanung (Vorlauf, Abfahrt, Werktag davor).
--  2. tagesliste, einkauf_tag: Wellen-Zeilen am Tag max(Produktionstag der Welle, spätester Tag des ersten Bedarfs).
--     Ein Tag aus dem Wellenplan (von Hand) gilt unverändert.
--  3. tagesliste: Fehlt weniger als die ganze Welle, steht dabei, wie viel bis wann fehlt.
--  4. tagesliste: Die Liste eines kommenden Tages wiederholt nicht, was erst an einem Tag bis dahin fällig ist. Was heute
--     schon überfällig ist, bleibt auf jeder Liste; was liegen bleibt, rückt wie bisher am Tag selbst nach.
--  5. tagesliste: Ein Termin auf die ganze Zeile gilt als erledigt, wenn die Zeile seit dem Einplanen im Küchenpass
--     abgehakt wurde (bisher musste man auf Heute nochmals abhaken).
--  6. heute_spaeter(p_tag): was dadurch erst später erscheint, für den Hinweis auf Heute.
-- An Terminen, Häkchen und Beuteln ändert sich nichts.

create function public.wellen_faellig(p_heute date)
returns table (
  saison_id uuid, welle_nr integer, komponente_id uuid,
  faellig_am date,       -- spätester Produktionstag für den ersten Bedarf, der noch fehlt
  bedarf_am date,        -- Datum dieses Bedarfs
  bald_bis date,         -- letzter Bedarf innert 7 Tagen nach dem ersten (Annahme)
  menge_bald numeric,    -- fehlt bis und mit bald_bis
  einheit text
)
language sql
stable
security invoker
set search_path = public
as $$
with d as materialized (
  select x.produkt_id, x.gruppe, x.einheit, x.service_id, x.datum,
         case when x.eigener_termin then x.menge_fehlt else x.menge_offen end as fehlt,
         werktag_bis(least(s.datum - a.vorlauf_tage, s.abfahrt_am - 1)) as spaetestens
  from lager_deckung(p_heute) x
  join service s on s.id = x.service_id
  join anlass a on a.id = s.anlass_id
  where x.zustand not in ('gedeckt', 'abgehakt') and x.geplant_am is null
), z as (
  select w.saison_id, w.welle_nr, w.komponente_id, d.einheit, d.datum, d.fehlt, d.spaetestens,
         min(d.datum) over (partition by w.saison_id, w.welle_nr, w.komponente_id) as erster
  from bedarf_service_welle w
  join komponente k on k.id = w.komponente_id
  join d on d.service_id = w.service_id and d.produkt_id = k.produkt_id
        and d.gruppe = case when w.einheit_total in ('kg', 'l') then 'kg|l' else w.einheit_total end
  where w.welle_nr is not null
)
select z.saison_id, z.welle_nr, z.komponente_id, min(z.spaetestens), min(z.erster),
       max(z.datum) filter (where z.datum <= z.erster + 7),
       case when count(distinct z.einheit) = 1 then round(sum(z.fehlt) filter (where z.datum <= z.erster + 7), 3) end,
       min(z.einheit)
from z
group by z.saison_id, z.welle_nr, z.komponente_id
$$;
comment on function public.wellen_faellig(date) is 'Spätester Produktionstag pro Welle und Komponente aus dem ersten Bedarf, der nach Lager und Lagerproduktion noch fehlt, und wie viel innert 7 Tagen fehlt (Annahme).';
revoke execute on function public.wellen_faellig(date) from public, anon;
grant execute on function public.wellen_faellig(date) to authenticated;

do $do$
declare
  d text;
  neu text;
begin
  d := pg_get_functiondef('public.tagesliste(date)'::regprocedure);

  neu := replace(d, $a$t0 as (
$a$, $a$fa as materialized (
  select * from wellen_faellig((now() at time zone 'Europe/Zurich')::date)
),
t0 as (
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «t0» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$  select tag, case when extract(isodow from tag) = 5 then tag + 2 else tag end as bis from t0
$a$, $a$  -- alt: Offenes von vor diesem Tag steht noch auf der Liste. Für einen kommenden Tag nur, was heute schon überfällig ist.
  select tag, case when extract(isodow from tag) = 5 then tag + 2 else tag end as bis,
         least(tag, (now() at time zone 'Europe/Zurich')::date) as alt from t0
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «t» nicht gefunden'; end if;
  d := neu;

  -- Wellen
  neu := replace(d, $a$         ts.stand_text,
         s.name as saison
  from pc c
  cross join t
$a$, $a$         ts.stand_text,
         s.name as saison,
         f.faellig_am,
         fa.bedarf_am, fa.bald_bis, fa.menge_bald, fa.einheit as bald_einheit,
         (select sum(v.menge) from wv v where v.saison_id = c.saison_id and v.komponente_id = c.komponente_id and v.nr = c.welle_nr) as welle_total
  from pc c
  cross join t
  left join fa on fa.saison_id = c.saison_id and fa.welle_nr = c.welle_nr and fa.komponente_id = c.komponente_id and c.erledigt_am is null
  cross join lateral (select case when c.plan_nummer is not null then c.produktion_am else greatest(c.produktion_am, fa.faellig_am) end as faellig_am) f
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «saison» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$                      and pt.welle_nr = c.welle_nr and pt.komponente_id = c.komponente_id)
    and (c.produktion_am between t.tag and t.bis
         or (c.erledigt_am is null and c.produktion_am < t.tag and c.produktion_am >= t.tag - 14)
$a$, $a$                      and pt.welle_nr = c.welle_nr and pt.komponente_id = c.komponente_id)
    and (f.faellig_am between t.tag and t.bis
         or (c.erledigt_am is null and f.faellig_am < t.alt and f.faellig_am >= t.tag - 14)
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Tag der Welle» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$x.saison || ', Welle ' || x.welle_nr, x.stand_text),
       x.zustaendig, hr.rolle, x.aktiv_min, x.produktion_am,
       case when x.erledigt_am is not null then 'erledigt' when x.produktion_am < t.tag then 'ueberfaellig' else 'offen' end,$a$,
    $a$x.saison || ', Welle ' || x.welle_nr, x.stand_text,
                 case when x.menge_bald > 0 and x.menge_bald < x.welle_total * 0.98
                      then 'bis ' || to_char(x.bald_bis, 'DD.MM.') || ' fehlen ' || menge_lesbar(x.menge_bald, x.bald_einheit) end),
       x.zustaendig, hr.rolle, x.aktiv_min, x.faellig_am,
       case when x.erledigt_am is not null then 'erledigt' when x.faellig_am < t.tag then 'ueberfaellig' else 'offen' end,$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Zeile der Welle» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$       'Produktionstag ' || to_char(x.produktion_am, 'DD.MM.YYYY') || ' aus '
         || case when x.plan_nummer is not null then 'dem Wellenplan' else 'dem Wellenvorschlag (spätester Termin)' end
$a$, $a$       case when x.faellig_am is distinct from x.produktion_am
            then 'Spätester Tag ' || to_char(x.faellig_am, 'DD.MM.YYYY') || ' für den ersten Bedarf, der noch fehlt (' || to_char(x.bedarf_am, 'DD.MM.YYYY') || '); die Welle beginnt am ' || to_char(x.produktion_am, 'DD.MM.YYYY')
            else 'Produktionstag ' || to_char(x.produktion_am, 'DD.MM.YYYY') || ' aus '
              || case when x.plan_nummer is not null then 'dem Wellenplan' else 'dem Wellenvorschlag (spätester Termin)' end end
         || case when x.menge_bald > 0 and x.menge_bald < x.welle_total * 0.98
                 then '; Menge vorne = ganze Welle, davon fehlt nach Lager und Lagerproduktion bis ' || to_char(x.bald_bis, 'DD.MM.YYYY') || ' ' || menge_lesbar(x.menge_bald, x.bald_einheit)
                      || ' (Bedarf innert 7 Tagen nach dem ersten, Annahme)' else '' end
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Herleitung der Welle» nicht gefunden'; end if;
  d := neu;

  -- Kleinanlässe, Lagerproduktion: kommende Tage nicht doppelt
  neu := replace(d, $a$         or (c.erledigt_am is null and c.produktion_am < t.tag and c.produktion_am >= t.tag - 14)
$a$, $a$         or (c.erledigt_am is null and c.produktion_am < t.alt and c.produktion_am >= t.tag - 14)
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Tag des Kleinanlasses» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$     or (lp.erledigt_am is null and lp.tag < t.tag)
$a$, $a$     or (lp.erledigt_am is null and lp.tag < t.alt)
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Tag der Lagerproduktion» nicht gefunden'; end if;
  d := neu;

  -- Termine: erledigt, wenn die Zeile seit dem Einplanen abgehakt wurde
  neu := replace(d, $a$             and v.nr = pt.welle_nr) as welle_menge
  from produktion_termin pt
  cross join t
$a$, $a$             and v.nr = pt.welle_nr) as welle_menge,
         h.fertig_am, pt.erledigt_am is null and h.fertig_am is not null as ueber_zeile
  from produktion_termin pt
  cross join t
  cross join lateral (
    select coalesce(pt.erledigt_am, case when pt.menge is null then (
      select max(x.am) from (
        select c.erledigt_am as am from pc c where pt.anlass_id is null and c.saison_id = pt.saison_id and c.welle_nr = pt.welle_nr and c.komponente_id = pt.komponente_id
        union all
        select c.erledigt_am from pca c where c.anlass_id = pt.anlass_id and c.komponente_id = pt.komponente_id) x
      where x.am >= pt.erstellt_am) end) as fertig_am) h
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «termine» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$     or (pt.erledigt_am is null and pt.tag < t.tag and pt.tag >= t.tag - 14)
     or (pt.erledigt_am at time zone 'Europe/Zurich')::date between t.tag and t.bis
$a$, $a$     or (h.fertig_am is null and pt.tag < t.alt and pt.tag >= t.tag - 14)
     or (h.fertig_am at time zone 'Europe/Zurich')::date between t.tag and t.bis
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Tag des Termins» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$       case when x.erledigt_am is not null then 'erledigt' when x.tag < t.tag then 'ueberfaellig' else 'offen' end,
       x.erledigt_am, 'termin', x.saison_id,$a$, $a$       case when x.fertig_am is not null then 'erledigt' when x.tag < t.tag then 'ueberfaellig' else 'offen' end,
       -- Über die Zeile erledigt: das Häkchen gehört der Zeile, dort wird es auch zurückgenommen
       x.fertig_am, case when not x.ueber_zeile then 'termin' when x.anlass_id is not null then 'produktion_anlass' else 'produktion' end, x.saison_id,$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Zeile des Termins» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$where not (x.erledigt_am is not null
            and (x.erledigt_am at time zone 'Europe/Zurich')::date < t.tag)$a$, $a$where not (x.fertig_am is not null
            and (x.fertig_am at time zone 'Europe/Zurich')::date < t.tag)$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Ende der Termine» nicht gefunden'; end if;
  execute neu;

  -- Einkauf: gleicher Tag wie auf Heute, und nichts für Zeilen, die schon abgehakt sind
  d := pg_get_functiondef('public.einkauf_tag(date)'::regprocedure);
  neu := replace(d, $a$  select c.saison_id, c.komponente_id, c.welle_nr, c.produktion_am
  from public.produktion_checkliste c, t
  where c.produktion_am = t.tag and c.erledigt_am is null and c.welle_nr > 0
$a$, $a$  select c.saison_id, c.komponente_id, c.welle_nr, f.faellig_am as produktion_am
  from public.produktion_checkliste c
  cross join t
  left join public.wellen_faellig((now() at time zone 'Europe/Zurich')::date) w
         on w.saison_id = c.saison_id and w.welle_nr = c.welle_nr and w.komponente_id = c.komponente_id
  cross join lateral (select case when c.plan_nummer is not null then c.produktion_am else greatest(c.produktion_am, w.faellig_am) end as faellig_am) f
  where f.faellig_am = t.tag and c.erledigt_am is null and c.welle_nr > 0
$a$);
  if neu = d then raise exception 'einkauf_tag: Stelle «pc» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$ laut Wellenplan; Menge = ganze Welle$a$, $a$ (spätester Tag für den ersten Bedarf, der noch fehlt, oder Tag der Welle); Menge = ganze Welle$a$);
  if neu = d then raise exception 'einkauf_tag: Stelle «Herleitung» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$  where p.menge is null and p.anlass_id is null
$a$, $a$  where p.menge is null and p.anlass_id is null
    and not exists (select 1 from public.produktion_aufgabe pa where pa.saison_id = p.saison_id and pa.welle_nr = p.welle_nr
                      and pa.komponente_id = p.komponente_id and pa.erledigt_am >= p.erstellt_am)
$a$);
  if neu = d then raise exception 'einkauf_tag: Stelle «Termin der Welle» nicht gefunden'; end if;
  execute neu;
end
$do$;

create function public.heute_spaeter(p_tag date default null)
returns table (saison_id uuid, welle_nr integer, komponente_id uuid, komponente text, faellig_am date, bedarf_am date, menge text)
language sql
stable
security invoker
set search_path = public
set statement_timeout = '30s'
as $$
with t as (
  select x.tag, case when extract(isodow from x.tag) = 5 then x.tag + 2 else x.tag end as bis
  from (select coalesce(p_tag, (now() at time zone 'Europe/Zurich')::date) as tag) x
), wv as materialized (
  select v.saison_id, v.komponente_id, v.nr, v.menge, v.menge_bekannt, v.einheit_total from wellen_vorschlag v
)
select c.saison_id, c.welle_nr, c.komponente_id, z.name, f.faellig_am, f.bedarf_am,
       (select string_agg(coalesce(menge_lesbar(v.menge, v.einheit_total), menge_lesbar(nullif(v.menge_bekannt, 0), v.einheit_total) || ' + [Menge]', '[Menge]'), ' + ' order by v.einheit_total)
          from wv v where v.saison_id = c.saison_id and v.komponente_id = c.komponente_id and v.nr = c.welle_nr)
from produktion_checkliste c
cross join t
join wellen_faellig((now() at time zone 'Europe/Zurich')::date) f on f.saison_id = c.saison_id and f.welle_nr = c.welle_nr and f.komponente_id = c.komponente_id
join komponente z on z.id = c.komponente_id
where c.welle_nr > 0 and c.erledigt_am is null and c.plan_nummer is null
  and c.produktion_am <= t.bis and f.faellig_am > t.bis
  and not exists (select 1 from produktion_termin pt where pt.menge is null and pt.anlass_id is null and pt.saison_id = c.saison_id
                    and pt.welle_nr = c.welle_nr and pt.komponente_id = c.komponente_id)
order by f.faellig_am, z.name
$$;
comment on function public.heute_spaeter(date) is 'Produktionen, deren Welle schon begonnen hat, die aber erst nach dem Tag der Liste nötig sind: Hinweis auf Heute, Planung über die Vorausplanung.';
revoke execute on function public.heute_spaeter(date) from public, anon;
grant execute on function public.heute_spaeter(date) to authenticated;
