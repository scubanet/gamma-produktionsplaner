-- Tägliche Kontrolle (Wunsch Dominik 19.12.2026): «dass wir nicht irgendwo etwas vergessen, verpassen oder zu wenig
-- produziert haben». Eine feste, nachvollziehbare Prüfung über alle kommenden Anlässe, die jeden Tag neu rechnet,
-- sobald jemand die Seite oder «Heute» öffnet. Keine Mails, keine geplanten Aufgaben ausserhalb der App.
--
-- Zwei Quellen, beide schon da:
--   * vorausplanung(p_heute) (Migration 20261219084930): pro Produkt und Bedarf, was nach Lager und Gepacktem noch
--     fehlt, mit frühestens (Haltbarkeit) und spätestens (Vorlauf, Werktag).
--   * anlass_pruefhinweis: was an bestätigten Anlässen fehlt (Service, Gäste, Menü, Menge pro Gast, Systemzuteilung).
--
-- Regeln Produktion (nur Bedarfe, für die noch Menge fehlt und die schon produziert werden können):
--   * «eingeplant» = offener Termin für das Produkt auf «Heute» (produktion_termin) oder offene Lagerproduktion, mit
--     Tag ab heute. Ein Termin bis zum spätesten Tag deckt den Bedarf ab, ein späterer ist «zu spät eingeplant».
--   * spätester Tag vorbei, Anlass noch nicht da, nicht eingeplant: rot «so bald wie möglich» (nie «überfällig»).
--   * spätester Tag heute, nicht eingeplant: rot.
--   * spätester Tag in den nächsten 2 Werktagen, nicht eingeplant: gelb.
--   * Anlass heute, Menge noch nicht als produziert erfasst: gelb, nicht rot. Bei gewissen Anlässen wird bewusst im
--     letzten Moment produziert (Dominik 05.12.: Toleranz statt starrer Regeln).
--   * Haltbarkeit kürzer als Vorlauf (kein Werktag zwischen frühestens und spätestens) oder Haltbarkeit fehlt:
--     gelb, nur für Anlässe im Zeitraum.
-- Regeln Anlass (bestätigt, erster Service im Zeitraum, Standard 21 Tage; ohne Datum immer):
--   * alle Hinweise aus anlass_pruefhinweis, zusammengefasst pro Anlass und Regel.
--   * Komponenten mit Systemzuteilung ok, aber ohne Produkt: fehlen in Vorausplanung und Lagerabgleich (gelb).
--   * Offerte mit Datum im Zeitraum: wird nicht geplant, solange sie nicht bestätigt ist (gelb).
-- Hinweise sperren nichts. Zusatzbedarf an Personal oder Gerät ist hier kein Thema.

insert into public.pruefregel (code, farbe, text) values
  ('kontrolle_spaetestens_vorbei', 'rot', 'Spätester Produktionstag vorbei, Menge fehlt noch: so bald wie möglich produzieren'),
  ('kontrolle_spaetestens_heute', 'rot', 'Heute ist der späteste Produktionstag, Menge fehlt noch'),
  ('kontrolle_fenster_knapp', 'gelb', 'Spätester Produktionstag in den nächsten 2 Werktagen, noch nicht eingeplant'),
  ('kontrolle_zu_spaet_eingeplant', 'gelb', 'Eingeplant erst nach dem spätesten Produktionstag'),
  ('kontrolle_anlasstag', 'gelb', 'Anlass heute: Menge noch nicht als produziert erfasst'),
  ('kontrolle_ohne_werktag', 'gelb', 'Haltbarkeit kürzer als der Vorlauf: kein Werktag zwischen frühestens und spätestens'),
  ('kontrolle_ohne_haltbarkeit', 'gelb', 'Haltbarkeit fehlt [Haltbarkeit]: kein Zeitfenster für die Produktion'),
  ('kontrolle_ohne_produkt', 'gelb', 'Komponente ohne Produkt: fehlt in Vorausplanung und Lagerabgleich'),
  ('kontrolle_offerte', 'gelb', 'Noch Offerte: wird erst geplant, wenn der Anlass bestätigt ist')
on conflict (code) do nothing;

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
with b as materialized (
  select * from vorausplanung(p_heute)
), grenze as (
  -- zweiter Werktag nach heute (Mo–Fr; Feiertage sind normale Produktionstage, Entscheid 17.12.2026)
  select p_heute + case extract(isodow from p_heute)::int when 4 then 4 when 5 then 4 when 6 then 3 else 2 end as knapp_bis,
         p_heute + p_tage as zeitraum_bis
), termin as materialized (
  select k.produkt_id, x.tag
  from (select t.komponente_id, t.tag from produktion_termin t where t.erledigt_am is null and t.tag >= p_heute
        union all
        select l.komponente_id, l.tag from lagerproduktion l where l.erledigt_am is null and l.tag >= p_heute) x
  join komponente k on k.id = x.komponente_id
  where k.produkt_id is not null
), prod as (
  select b.*,
         (select min(t.tag) from termin t where t.produkt_id = b.produkt_id and t.tag <= greatest(b.spaetestens, p_heute)) as termin_rechtzeitig,
         (select min(t.tag) from termin t where t.produkt_id = b.produkt_id and t.tag > greatest(b.spaetestens, p_heute)) as termin_spaet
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
  from prod_treffer t
  where t.code is not null
  group by t.code, t.anlass_id
), anl as materialized (
  select a.id, a.name, a.status,
         coalesce((select min(s.datum) from service s where s.anlass_id = a.id), a.datum) as datum
  from anlass a
  where a.status in ('bestaetigt', 'offerte')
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
                when 'kontrolle_fenster_knapp' then '; nächste 2 Werktage = bis ' || to_char((select knapp_bis from grenze), 'DD.MM.YYYY')
                     || '; eingeplant zählt ein offener Termin auf «Heute» oder eine Lagerproduktion ab heute bis zum spätesten Tag'
                when 'kontrolle_spaetestens_heute' then '; eingeplant zählt ein offener Termin auf «Heute» oder eine Lagerproduktion für heute'
                when 'kontrolle_spaetestens_vorbei' then '; kein offener Termin ab heute'
                when 'kontrolle_zu_spaet_eingeplant' then '; offener Termin erst nach dem spätesten Tag'
                when 'kontrolle_anlasstag' then '; produziert = Beutel etikettiert oder im Küchenpass abgehakt'
                else '' end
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
           when 'kontrolle_ohne_haltbarkeit' then 7 when 'kontrolle_offerte' then 8 when 'kontrolle_ohne_produkt' then 30
           else 10 end
from alle a
join pruefregel r on r.code = a.code;
$$;

comment on function public.kontrolle(date, integer) is 'Tägliche Kontrolle (19.12.2026): Prüfhinweise rot/gelb über alle kommenden Anlässe, pro Anlass und Regel zusammengefasst. Produktion aus vorausplanung(p_heute) (fehlt noch, spätester Tag vorbei/heute/in 2 Werktagen, nicht eingeplant), Vollständigkeit aus anlass_pruefhinweis für bestätigte Anlässe im Zeitraum (p_tage), dazu Komponenten ohne Produkt und Offerten im Zeitraum. Sperrt nichts.';

create or replace view public.kontrolle_heute
with (security_invoker = true)
as select * from public.kontrolle((now() at time zone 'Europe/Zurich')::date, 21);

comment on view public.kontrolle_heute is 'Tägliche Kontrolle mit dem heutigen Tag (Zürich) und 21 Tagen Zeitraum; siehe Funktion kontrolle(date, integer).';

revoke all on function public.kontrolle(date, integer) from public, anon;
grant execute on function public.kontrolle(date, integer) to authenticated;
revoke all on public.kontrolle_heute from anon;
grant select on public.kontrolle_heute to authenticated;
