-- Desserts überall ausblenden (Dominik 23.12.2026): «überall die Desserts ausgeblendet haben und nur auf Wunsch einblenden».
-- Die App blendet Zeilen aus; wo die Datenbank zusammenzählt, braucht es die Zahl ohne Patisserie.
--   * kontrolle(p_heute, p_tage, p_ohne_patisserie): gleiche Regeln, auf Wunsch ohne Patisserie; View kontrolle_heute_kueche
--   * leitstand_wellen, leitstand_rezepte: neue Spalten *_kueche (ohne Patisserie)
-- Dazu: einkauf_liste braucht live 10 bis 11 s, das Zeitlimit für Angemeldete ist 8 s. Zeitlimit wie bei tagesliste 30 s.

CREATE OR REPLACE FUNCTION public.kontrolle(p_heute date, p_tage integer, p_ohne_patisserie boolean)
 RETURNS TABLE(farbe text, code text, text text, anlass_id uuid, anlass text, datum date, spaetestens date, anzahl integer, bezuege text[], herleitung text, rang integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
with patisserie as (
  select k.id, k.produkt_id from komponente k where p_ohne_patisserie and k.posten = 'Patisserie'
), grenze as (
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
  where not exists (select 1 from patisserie p where p.produkt_id = t.produkt_id)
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
  left join menuelinie_gericht hg on hg.id = h.linie_gericht_id
  where not exists (select 1 from patisserie p where p.id = h.komponente_id)
    -- Gericht ohne Komponenten: nur der Gang sagt, dass es ein Dessert ist
    and not (p_ohne_patisserie and h.code = 'gericht_ohne_komponenten' and coalesce(hg.gang, '') = 'Dessert')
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
    and not exists (select 1 from patisserie p where p.id = k.id)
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
$function$;

create or replace function public.kontrolle(p_heute date, p_tage integer default 21)
 returns table(farbe text, code text, text text, anlass_id uuid, anlass text, datum date, spaetestens date, anzahl integer, bezuege text[], herleitung text, rang integer)
 language sql
 stable
 set search_path to 'public'
as $function$
  select * from kontrolle(p_heute, p_tage, false);
$function$;

revoke execute on function public.kontrolle(date, integer, boolean) from public, anon;
grant execute on function public.kontrolle(date, integer, boolean) to authenticated, service_role;

create or replace view public.kontrolle_heute_kueche with (security_invoker = true) as
select * from kontrolle((now() at time zone 'Europe/Zurich')::date, 21, true);
revoke all on public.kontrolle_heute_kueche from anon;
grant select on public.kontrolle_heute_kueche to authenticated, service_role;
comment on view public.kontrolle_heute_kueche is 'Tägliche Kontrolle ohne Patisserie (Vorgabe in der App, Knopf «Patisserie einblenden» zeigt kontrolle_heute).';

create or replace view public.leitstand_wellen with (security_invoker = true) as
select c.saison_id, c.welle_nr,
       count(*)::integer as aufgaben,
       count(c.erledigt_am)::integer as erledigt,
       (count(*) filter (where k.posten is distinct from 'Patisserie'))::integer as aufgaben_kueche,
       (count(c.erledigt_am) filter (where k.posten is distinct from 'Patisserie'))::integer as erledigt_kueche
from produktion_checkliste c
left join komponente k on k.id = c.komponente_id
group by c.saison_id, c.welle_nr;

create or replace view public.leitstand_rezepte with (security_invoker = true) as
select a.saison_id,
       count(distinct r.id)::integer as rezepte,
       (count(distinct r.id) filter (where r.status = 'freigegeben'))::integer as freigegeben,
       (count(distinct r.id) filter (where k.posten is distinct from 'Patisserie'))::integer as rezepte_kueche,
       (count(distinct r.id) filter (where r.status = 'freigegeben' and k.posten is distinct from 'Patisserie'))::integer as freigegeben_kueche
from anlass_komponente_bedarf b
join anlass a on a.id = b.anlass_id
join komponente k on k.id = b.komponente_id
join rezept r on r.id = k.rezept_id
where a.saison_id is not null
group by a.saison_id;

alter function public.einkauf_liste(uuid) set statement_timeout = '30s';
alter function public.einkauf_liste_anlass(uuid) set statement_timeout = '30s';
alter function public.einkauf_tag(date) set statement_timeout = '30s';
