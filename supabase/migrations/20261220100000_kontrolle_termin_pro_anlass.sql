-- Kontrolle: «eingeplant» passt zum Bedarf (Befund Code-Review 19.12.2026, Entscheid Dominik 20.12.2026).
-- Vorher deckte ein offener Termin für ein Produkt jeden Bedarf dieses Produkts ab, auch den eines anderen Anlasses.
-- So konnte ein Termin für Anlass A den Hinweis für Anlass B verstecken, obwohl für B nichts eingeplant war.
-- Neu zählt ein Termin auf «Heute» nur für seinen Anlass (Kleinanlass) bzw. für die Services seiner Welle
-- (Wellen-Anlass, wie der Knopf «Einplanen» ihn speichert). Eine Lagerproduktion zählt weiter für jeden Bedarf
-- des Produkts, weil das Lager zuerst an den ersten Anlass geht. Sonst bleibt die Funktion gleich.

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
                     || '; eingeplant zählt ein offener Termin auf «Heute» für diesen Anlass (Welle: für diesen Service) oder eine Lagerproduktion ab heute bis zum spätesten Tag'
                when 'kontrolle_spaetestens_heute' then '; eingeplant zählt ein offener Termin auf «Heute» für diesen Anlass (Welle: für diesen Service) oder eine Lagerproduktion für heute'
                when 'kontrolle_spaetestens_vorbei' then '; kein offener Termin ab heute für diesen Anlass'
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

comment on function public.kontrolle(date, integer) is 'Tägliche Kontrolle (19.12.2026): Prüfhinweise rot/gelb über alle kommenden Anlässe, pro Anlass und Regel zusammengefasst. Produktion aus vorausplanung(p_heute) (fehlt noch, spätester Tag vorbei/heute/in 2 Werktagen, nicht eingeplant; eingeplant = offener Termin für diesen Anlass bzw. diese Welle oder Lagerproduktion, seit 20.12.2026), Vollständigkeit aus anlass_pruefhinweis für bestätigte Anlässe im Zeitraum (p_tage), dazu Komponenten ohne Produkt und Offerten im Zeitraum. Sperrt nichts.';

revoke all on function public.kontrolle(date, integer) from public, anon;
grant execute on function public.kontrolle(date, integer) to authenticated;

-- Nebenbei aus dem Review: die beiden Besetzungs-Ansichten bekommen dieselben Rechte wie alle anderen neuen Ansichten
-- (RLS der Tabellen sperrt anon schon, das hier ist nur einheitlich).
revoke all on public.besetzung_tag from anon;
revoke all on public.besetzung_tag_summe from anon;
grant select on public.besetzung_tag to authenticated;
grant select on public.besetzung_tag_summe to authenticated;
comment on view public.besetzung_tag is 'Besetzung pro Tag und Person: Beginn, Ende, Pause, Arbeitszeit in Minuten mit Herleitung.';
comment on view public.besetzung_tag_summe is 'Besetzung pro Tag und Posten zusammengezählt: Personen, Arbeitszeit in Minuten, Herleitung.';
