-- Produktionsstand pro Anlass (Wunsch Dominik 10.12.2026): pro Anlass auf einen Blick, was produziert ist und was noch
-- produziert werden muss. Nur lesen, keine neue Tabelle; Quelle sind die bestehenden Häkchen und Teilmengen.
--
-- Kleinanlass (produktion = 'anlass'): eine Zeile der View produktion_checkliste_anlass, Häkchen produktion_aufgabe_anlass.
-- Wellen-Anlass (Spengler Cup, WEF, Snow Polo …): die Komponente wird in den Wellen der Saison produziert. Die Wellen, die
-- diesen Anlass beliefern, werden pro Service gleich bestimmt wie in wellen_vorschlag (letzte Welle mit Produktionstag vor
-- dem Service; ohne Haltbarkeit «ohne Welle» = 0). Produziert ist die Komponente für den Anlass, wenn alle diese Wellen
-- abgehakt sind; teilweise, wenn eine davon abgehakt ist oder eine Teilmenge hat.
--
-- stand: produziert, teilweise, offen (noch zu produzieren), vor_ort, lager (aus dem Lager), zukauf.
-- Kein «überfällig»: der Stand sagt nur, was erledigt ist (Entscheid 05.12.: Toleranz statt Warnungen).

create view public.anlass_produktionsstand with (security_invoker = true) as
with anl as (
  select a.id, a.produktion from public.anlass a
  where a.status in ('bestaetigt', 'durchgefuehrt')
),
hb as (
  select distinct b.saison_id, z.haltbarkeit_tage
  from public.service_komponente_bedarf b
  join public.komponente_zuteilung z on z.id = b.komponente_id
  where b.saison_id is not null and z.haltbarkeit_tage is not null
),
termine as materialized (
  select d.saison_id, d.haltbarkeit_tage, d.produktion_am,
         (row_number() over (partition by d.saison_id, d.haltbarkeit_tage order by d.produktion_am))::integer as nr
  from (select distinct hb.saison_id, hb.haltbarkeit_tage, w.produktion_am
        from hb cross join lateral public.wellen_termine(hb.saison_id, hb.haltbarkeit_tage) w(nr, produktion_am, haltbar_bis)) d
),
-- Welle pro Service des Anlasses und Komponente (wie wellen_vorschlag); NULL = Service ohne Datum oder vor der ersten Welle.
sw as (
  select distinct b.anlass_id, b.saison_id, b.komponente_id, b.einheit_total,
         case when z.haltbarkeit_tage is null then 0
              else (select max(t.nr) from termine t
                    where t.saison_id = b.saison_id and t.haltbarkeit_tage = z.haltbarkeit_tage and t.produktion_am < b.datum) end as welle_nr
  from public.service_komponente_bedarf b
  join anl on anl.id = b.anlass_id and anl.produktion = 'wellen'
  join public.komponente_zuteilung z on z.id = b.komponente_id
  where b.saison_id is not null
),
sws as (
  select sw.*, pa.erledigt_am,
         case when pa.erledigt_am is not null then coalesce(pa.produziert_am, (pa.erledigt_am at time zone 'Europe/Zurich')::date) end as produziert_am,
         exists (select 1 from public.teilproduktion t
                 where t.saison_id = sw.saison_id and t.welle_nr = sw.welle_nr and t.komponente_id = sw.komponente_id) as teil
  from sw
  left join public.produktion_aufgabe pa on pa.saison_id = sw.saison_id and pa.komponente_id = sw.komponente_id and pa.welle_nr = sw.welle_nr
),
wz as (
  select anlass_id, komponente_id, einheit_total,
         count(*) as wellen,
         count(*) filter (where erledigt_am is not null) as wellen_erledigt,
         bool_or(teil and erledigt_am is null) as teil,
         max(produziert_am) as produziert_am,
         string_agg(case when welle_nr is null then '[Welle]' when welle_nr = 0 then 'ohne Welle' else 'Welle ' || welle_nr end
                    || case when erledigt_am is not null then ' abgehakt' when teil then ' teilweise' else ' offen' end,
                    ', ' order by welle_nr nulls last) as wellen_text
  from sws
  group by anlass_id, komponente_id, einheit_total
),
zeilen as (
  select p.anlass_id, p.komponente_id, p.kategorie, p.komponente, round(p.menge_total, 3) as menge, p.einheit_total as einheit,
         case when z.ab_lager then 'lager' when p.status = 'Zukauf' then 'zukauf' when z.nur_vor_ort then 'vor_ort'
              when p.status = 'offen' then 'offen' else 'ok' end as art,
         coalesce(wz.wellen > 0 and wz.wellen = wz.wellen_erledigt, false) as erledigt,
         (coalesce(wz.wellen_erledigt, 0) > 0 or coalesce(wz.teil, false)) as teil,
         wz.produziert_am,
         wz.wellen_text,
         'Wellen der Saison für die Services dieses Anlasses: ' || coalesce(wz.wellen_text, '[Welle]') as herleitung
  from public.produktionsliste_anlass p
  join anl on anl.id = p.anlass_id and anl.produktion = 'wellen'
  join public.komponente_zuteilung z on z.id = p.komponente_id
  left join wz on wz.anlass_id = p.anlass_id and wz.komponente_id = p.komponente_id and wz.einheit_total = p.einheit_total
  union all
  select c.anlass_id, c.komponente_id, c.kategorie, c.komponente, c.menge, c.einheit_total, c.art,
         c.erledigt_am is not null,
         tp.teil_text is not null,
         c.produziert_am,
         null::text,
         case when c.erledigt_am is not null then 'Im Küchenpass abgehakt, produziert am ' || to_char(c.produziert_am, 'DD.MM.YYYY')
              when tp.teil_text is not null then 'Teilmengen im Küchenpass: ' || tp.teil_text || ' von '
                   || coalesce(trim_scale(c.menge)::text || ' ' || c.einheit_total, '[Menge]') || ' produziert'
              else 'Im Küchenpass noch nicht abgehakt' end
  from public.produktion_checkliste_anlass c
  left join (select x.anlass_id, x.komponente_id, string_agg(trim_scale(round(x.menge, 3))::text || ' ' || x.einheit, ' + ' order by x.einheit) as teil_text
             from (select t.anlass_id, t.komponente_id, t.einheit, sum(t.menge) as menge
                   from public.teilproduktion t where t.anlass_id is not null
                   group by t.anlass_id, t.komponente_id, t.einheit) x
             group by x.anlass_id, x.komponente_id) tp on tp.anlass_id = c.anlass_id and tp.komponente_id = c.komponente_id
)
select z.anlass_id, z.komponente_id, z.kategorie, z.komponente, z.menge, z.einheit, z.art,
       case when z.erledigt then 'produziert'
            when z.art in ('lager', 'zukauf') then z.art
            when z.teil then 'teilweise'
            when z.art = 'vor_ort' then 'vor_ort'
            else 'offen' end as stand,
       z.produziert_am, z.wellen_text, z.herleitung
from zeilen z;

comment on view public.anlass_produktionsstand is 'Pro Anlass und Komponente (Einheit): produziert, teilweise, offen, vor_ort, lager oder zukauf. Kleinanlass aus dem Küchenpass des Anlasses, Wellen-Anlass aus den Wellen, die seine Services beliefern. Herleitung pro Zeile.';

create view public.anlass_produktionsstand_summe with (security_invoker = true) as
select a.id as anlass_id, a.name as anlass, a.datum, a.datum_bis, a.status, a.produktion,
       count(*) filter (where s.stand in ('produziert', 'teilweise', 'offen'))::integer as zu_produzieren,
       count(*) filter (where s.stand = 'produziert')::integer as produziert,
       count(*) filter (where s.stand = 'teilweise')::integer as teilweise,
       count(*) filter (where s.stand = 'offen')::integer as offen,
       count(*) filter (where s.stand = 'vor_ort')::integer as vor_ort,
       count(*) filter (where s.stand = 'lager')::integer as lager,
       count(*) filter (where s.stand = 'zukauf')::integer as zukauf,
       count(*) filter (where s.stand = 'produziert')::text || ' produziert + '
         || count(*) filter (where s.stand = 'teilweise')::text || ' teilweise + '
         || count(*) filter (where s.stand = 'offen')::text || ' offen = '
         || count(*) filter (where s.stand in ('produziert', 'teilweise', 'offen'))::text
         || ' Komponenten zu produzieren; nicht gezählt: '
         || count(*) filter (where s.stand = 'vor_ort')::text || ' vor Ort, '
         || count(*) filter (where s.stand = 'lager')::text || ' aus dem Lager, '
         || count(*) filter (where s.stand = 'zukauf')::text || ' Zukauf' as herleitung
from public.anlass a
join public.anlass_produktionsstand s on s.anlass_id = a.id
group by a.id, a.name, a.datum, a.datum_bis, a.status, a.produktion;

comment on view public.anlass_produktionsstand_summe is 'Pro Anlass: Anzahl Komponenten produziert, teilweise, offen (zusammen «zu produzieren») sowie vor Ort, aus dem Lager und Zukauf, mit Herleitung.';

revoke all on public.anlass_produktionsstand, public.anlass_produktionsstand_summe from anon;
grant select on public.anlass_produktionsstand, public.anlass_produktionsstand_summe to authenticated;
