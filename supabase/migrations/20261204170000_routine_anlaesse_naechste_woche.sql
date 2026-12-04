-- Routinen mit den Anlässen der nächsten Woche (Angabe Dominik, 04.12.2026): jeden Freitag Wagen für alle Anlässe der
-- nächsten Woche im Kühlraum bereitstellen (damit ankommende Ware zugeteilt werden kann) und alle Function Sheets der
-- nächsten Woche am Brett in der Küche aufhängen. Die Routine zeigt die bestätigten Anlässe der Folgewoche (Mo–So).

alter table public.routine add column anlaesse_naechste_woche boolean not null default false;
comment on column public.routine.anlaesse_naechste_woche is 'In «Heute» die bestätigten Anlässe mit Service in der Folgewoche (Mo–So) anzeigen.';

insert into public.routine (name, wochentage, zeitpunkt, reihenfolge, anlaesse_naechste_woche, bemerkung) values
  ('Wagen für die Anlässe der nächsten Woche im Kühlraum bereitstellen', '{5}', null, 30, true, 'Angabe Dominik 04.12.2026: damit ankommende Ware zugeteilt werden kann'),
  ('Function Sheets der nächsten Woche am Brett in der Küche aufhängen', '{5}', null, 40, true, 'Angabe Dominik 04.12.2026');

create or replace function public.tagesliste(p_tag date default null)
returns table (
  schluessel   text,
  bereich      text,
  sortierung   int,
  titel        text,
  detail       text,
  zustaendig   text,
  rolle        text,
  aktiv_min    numeric,
  faellig_am   date,
  status       text,
  erledigt_am  timestamptz,
  abhaken      text,
  saison_id    uuid,
  anlass_id    uuid,
  komponente_id uuid,
  welle_nr     int,
  link         text,
  herleitung   text,
  termin_id    uuid,
  einheit      text
)
language sql
stable
security invoker
set search_path = public
as $$
with t0 as (
  select coalesce(p_tag, (now() at time zone 'Europe/Zurich')::date) as tag
),
-- Produziert wird Montag bis Freitag: am Freitag reicht die Liste bis Sonntag (bis), sonst nur über den Tag.
t as (
  select tag, case when extract(isodow from tag) = 5 then tag + 2 else tag end as bis from t0
),
-- Produktion Saison: eine Zeile pro Komponente und Welle
saison as (
  select c.*, z.name as komponente, z.rezept_id,
         (select string_agg(trim_scale(round(v.menge, 2)) || ' ' || v.einheit_total, ' + ' order by v.einheit_total)
            from wellen_vorschlag v
           where v.saison_id = c.saison_id and v.komponente_id = c.komponente_id and v.nr = c.welle_nr) as menge,
         (select case when count(*) filter (where pk.aktiv_min is null) = 0 then sum(pk.aktiv_min) end
            from planung_produktion_komponente pk
           where pk.saison_id = c.saison_id and pk.komponente_id = c.komponente_id
             and pk.bezug_typ = 'welle' and pk.bedarf_am = c.produktion_am) as aktiv_min,
         ts.stand_text,
         s.name as saison
  from produktion_checkliste c
  cross join t
  join komponente_zuteilung z on z.id = c.komponente_id
  join saison s on s.id = c.saison_id
  left join teilproduktion_stand ts on ts.saison_id = c.saison_id and ts.komponente_id = c.komponente_id
                                   and ts.welle_nr = c.welle_nr and ts.anlass_id is null
  where c.welle_nr > 0
    and (c.produktion_am between t.tag and t.bis
         or (c.erledigt_am is null and c.produktion_am < t.tag and c.produktion_am >= t.tag - 14)
         or (c.erledigt_am at time zone 'Europe/Zurich')::date between t.tag and t.bis)
),
-- Produktion Kleinanlass: nur was in der Küche produziert wird (nicht Zukauf, nicht nur vor Ort)
kleinanlass as (
  select c.*,
         (select case when count(*) filter (where pk.aktiv_min is null) = 0 then sum(pk.aktiv_min) end
            from planung_produktion_komponente pk
            join anlass a on a.saison_id = pk.saison_id and a.name = pk.bezug
           where a.id = c.anlass_id and pk.komponente_id = c.komponente_id
             and pk.bezug_typ = 'anlass' and pk.bedarf_am = c.produktion_am) as aktiv_min,
         ts.stand_text
  from produktion_checkliste_anlass c
  cross join t
  left join teilproduktion_stand ts on ts.anlass_id = c.anlass_id and ts.komponente_id = c.komponente_id
  where c.art in ('ok', 'offen')
    and (c.produktion_am between t.tag and t.bis
         or (c.erledigt_am is null and c.produktion_am < t.tag and c.produktion_am >= t.tag - 14)
         or (c.erledigt_am at time zone 'Europe/Zurich')::date between t.tag and t.bis)
),
-- Services am Tag und am Folgetag (nur bestätigte oder durchgeführte Anlässe)
services as (
  select sv.id, sv.name, sv.datum, sv.reihenfolge, a.id as anlass_id, a.name as anlass
  from service sv
  join anlass a on a.id = sv.anlass_id
  cross join t
  where sv.datum between t.tag and t.bis + 1 and a.status in ('bestaetigt', 'durchgefuehrt')
),
auftauen as (
  select sk.service_id, sk.komponente_id, sk.komponente, sk.menge, sk.einheit, s.name as service, s.anlass, s.datum,
         'Auftauen' = any(z.regeneration) as regeneration_auftauen, z.lager_tk
  from planung_service_komponente sk
  join services s on s.id = sk.service_id
  join komponente_zuteilung z on z.id = sk.komponente_id
  cross join t
  where s.datum between t.tag + 1 and t.bis + 1 and ('Auftauen' = any(z.regeneration) or z.lager_tk)
),
temperatur as (
  select k.id, k.messungen_pro_tag,
         count(m.id)::int as messungen,
         coalesce(bool_or(m.abweichung), false) as abweichung,
         max(m.gemessen_am) as letzte_am
  from kuehlstelle k
  cross join t
  left join temperaturmessung m on m.kuehlstelle_id = k.id and m.storniert_am is null
                               and (m.gemessen_am at time zone 'Europe/Zurich')::date = t.tag
  where k.aktiv
  group by k.id, k.messungen_pro_tag
),
temperatur_summe as (
  select count(*)::int as stellen,
         coalesce(sum(least(m.messungen, m.messungen_pro_tag)), 0)::int as gemessen,
         coalesce(sum(m.messungen_pro_tag), 0)::int as soll,
         coalesce(bool_or(m.abweichung), false) as abweichung,
         max(m.letzte_am) as letzte_am
  from temperatur m
),
etiketten as (
  select 'etiketten|' || e.saison_id || '|' || e.komponente_id || '|' || e.welle_nr as schluessel,
         e.produkt, e.beutel, e.beutel_vorhanden, e.beutel_rest, e.saison_id, null::uuid as anlass_id, e.komponente_id, e.welle_nr,
         c.produziert_am, 'Welle ' || e.welle_nr as bezug
  from etikett_vorschlag e
  join produktion_checkliste c on c.saison_id = e.saison_id and c.komponente_id = e.komponente_id and c.welle_nr = e.welle_nr
  cross join t
  where e.status = 'gerechnet' and e.beutel_rest > 0 and c.erledigt_am is not null
    and c.produziert_am between t.tag - 7 and t.tag
  union all
  select 'etiketten|' || e.anlass_id || '|' || e.komponente_id,
         e.produkt, e.beutel, e.beutel_vorhanden, e.beutel_rest, null, e.anlass_id, e.komponente_id, null,
         c.produziert_am, c.anlass
  from etikett_vorschlag_anlass e
  join produktion_checkliste_anlass c on c.anlass_id = e.anlass_id and c.komponente_id = e.komponente_id
  cross join t
  where e.status = 'gerechnet' and e.beutel_rest > 0 and c.erledigt_am is not null
    and c.produziert_am between t.tag - 7 and t.tag
),
-- Eingeplante Produktion im Zeitraum, dazu offene der letzten 14 Tage
termine as (
  select pt.*, z.name as komponente, z.rezept_id,
         coalesce(s.name || ', Welle ' || pt.welle_nr, a.name) as bezug
  from produktion_termin pt
  cross join t
  join komponente_zuteilung z on z.id = pt.komponente_id
  left join public.saison s on s.id = pt.saison_id
  left join anlass a on a.id = pt.anlass_id
  where pt.tag between t.tag and t.bis
     or (pt.erledigt_am is null and pt.tag < t.tag and pt.tag >= t.tag - 14)
     or (pt.erledigt_am at time zone 'Europe/Zurich')::date between t.tag and t.bis
),
-- Lagerentnahme für die Services bis drei Tage nach dem Zeitraum (damit vorgesehene Beutel nicht als «läuft ab» erscheinen)
entnahme as (
  select x.* from t, lateral lager_entnahme(t.tag + 1, t.bis + 3) x
),
-- Beutel im Lager, die bis zwei Tage nach dem Zeitraum ablaufen und für keinen Service vorgesehen sind
ablauf as (
  select e.produkt_id, e.produkt, e.einheit, e.verbrauchen_bis, e.verbrauchen_bis < t.tag as abgelaufen,
         count(*)::int as beutel, sum(e.menge) as menge, string_agg('Nr. ' || e.laufnummer, ', ' order by e.laufnummer) as nummern
  from lager_einheit e
  cross join t
  where e.zustand = 'im_lager' and e.verbrauchen_bis <= t.bis + 2
    and not exists (select 1 from entnahme x where e.lagereinheit_id = any (x.beutel_ids))
  group by e.produkt_id, e.produkt, e.einheit, e.verbrauchen_bis, t.tag
),
routinen as (
  select r.*, d::date as tag
  from routine r
  cross join t
  cross join generate_series(t.tag, t.bis, interval '1 day') d
  where r.aktiv and extract(isodow from d)::smallint = any (r.wochentage)
),
alles (schluessel, bereich, sortierung, titel, detail, zustaendig, rolle, aktiv_min, faellig_am, status, erledigt_am, abhaken,
       saison_id, anlass_id, komponente_id, welle_nr, link, herleitung) as (
-- Produktion Saison
select 'produktion|' || x.saison_id || '|' || x.komponente_id || '|' || x.welle_nr,
       'produktion', 1,
       x.komponente,
       concat_ws(' · ', coalesce(x.menge, '[Menge]'), x.saison || ', Welle ' || x.welle_nr, x.stand_text),
       x.zustaendig, hr.rolle, x.aktiv_min, x.produktion_am,
       case when x.erledigt_am is not null then 'erledigt' when x.produktion_am < t.tag then 'ueberfaellig' else 'offen' end,
       x.erledigt_am, 'produktion', x.saison_id, null::uuid, x.komponente_id, x.welle_nr,
       '/kueche/',
       'Produktionstag ' || to_char(x.produktion_am, 'DD.MM.YYYY') || ' aus '
         || case when x.plan_nummer is not null then 'dem Wellenplan' else 'dem Wellenvorschlag (spätester Termin)' end
         || case when x.aktiv_min is not null then '; Zeit aus den Rezeptschritten der Welle' else '' end
from saison x cross join t
left join rezept_hauptrolle hr on hr.rezept_id = x.rezept_id
union all
-- Produktion Kleinanlass
select 'produktion_anlass|' || x.anlass_id || '|' || x.komponente_id,
       'produktion', 1,
       x.komponente,
       concat_ws(' · ', coalesce(trim_scale(x.menge) || ' ' || x.einheit_total, '[Menge]'), x.anlass, x.stand_text),
       x.zustaendig, hr.rolle, x.aktiv_min, x.produktion_am,
       case when x.erledigt_am is not null then 'erledigt' when x.produktion_am < t.tag then 'ueberfaellig' else 'offen' end,
       x.erledigt_am, 'produktion_anlass', null, x.anlass_id, x.komponente_id, null,
       '/kueche/?ansicht=anlaesse',
       'Produktionstag ' || to_char(x.produktion_am, 'DD.MM.YYYY') || ' = erster Service ' || to_char(x.anlass_datum, 'DD.MM.YYYY') || ' minus Vorlauf'
from kleinanlass x cross join t
left join rezept_hauptrolle hr on hr.rezept_id = x.rezept_id
union all
-- Auftauen für morgen
select 'auftauen|' || a.service_id || '|' || a.komponente_id,
       'vorbereiten', 2,
       'Auftauen: ' || a.komponente,
       concat_ws(' · ', coalesce(trim_scale(round(a.menge, 2)) || ' ' || a.einheit, '[Menge]'), a.anlass || ', ' || a.service || ' am ' || to_char(a.datum, 'DD.MM.YYYY'),
                 case when x.beutel > 0 then 'aus dem Lager: ' || x.beutel_text end,
                 case when x.rest > 0 and x.beutel > 0 then 'Rest ' || trim_scale(round(x.rest, 2)) || ' ' || x.einheit || ' frisch' end),
       null, null, null, a.datum - 1,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, 'tagesaufgabe', null, null, a.komponente_id, null,
       null,
       'Annahme: auftauen am Vortag des Services, weil '
         || case when a.regeneration_auftauen then 'Regeneration «Auftauen»' else 'Lagerung TK' end || ' in der Systemzuteilung'
from auftauen a cross join t
left join tagesaufgabe_erledigt e on e.tag = a.datum - 1 and e.schluessel = 'auftauen|' || a.service_id || '|' || a.komponente_id
left join lateral (select y.* from entnahme y where y.service_id = a.service_id and y.komponente_id = a.komponente_id limit 1) x on true
union all
-- Aus dem Lager nehmen (was nicht schon beim Auftauen steht), am Vortag des Services
select 'lager|' || x.service_id || '|' || x.produkt_id,
       'lager', 2,
       'Aus dem Lager: ' || coalesce(x.produkt, '[Produkt]'),
       concat_ws(' · ', x.beutel || ' Beutel ' || x.beutel_text, x.anlass || ', ' || x.service || ' am ' || to_char(x.datum, 'DD.MM.YYYY'),
                 case when x.rest > 0 then 'Rest ' || trim_scale(round(x.rest, 2)) || ' ' || x.einheit || ' frisch' end),
       null, null, null, x.datum - 1,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, 'tagesaufgabe', null, x.anlass_id, x.komponente_id, null,
       '/lager/',
       'Annahme: Entnahme am Vortag des Services; ' || x.herleitung
from entnahme x
cross join t
join anlass an on an.id = x.anlass_id and an.status in ('bestaetigt', 'durchgefuehrt')
left join tagesaufgabe_erledigt e on e.tag = x.datum - 1 and e.schluessel = 'lager|' || x.service_id || '|' || x.produkt_id
where x.beutel > 0 and x.datum between t.tag + 1 and t.bis + 1
  and not exists (select 1 from auftauen a where a.service_id = x.service_id and a.komponente_id = x.komponente_id)
union all
-- Läuft bald ab (nicht für einen Service vorgesehen) oder abgelaufen
select case when x.abgelaufen then 'entsorgen|' else 'ablauf|' end || coalesce(x.produkt_id::text, x.produkt) || '|' || x.einheit || '|' || x.verbrauchen_bis,
       'lager', 2,
       case when x.abgelaufen then 'Entsorgen: ' else 'Läuft ab: ' end || coalesce(x.produkt, '[Produkt]'),
       concat_ws(' · ', x.beutel || ' Beutel, ' || trim_scale(round(x.menge, 2)) || ' ' || x.einheit || ' (' || x.nummern || ')',
                 'verbrauchen bis ' || to_char(x.verbrauchen_bis, 'DD.MM.YYYY'),
                 case when not x.abgelaufen then 'für keinen Service vorgesehen' end),
       null, null, null, t.tag,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, case when x.abgelaufen then null else 'tagesaufgabe' end, null, null, null, null,
       '/lager/',
       case when x.abgelaufen then 'Im Lager mit Datum «verbrauchen bis» vor heute; erledigt, wenn im Lager entsorgt'
            else 'Datum «verbrauchen bis» in höchstens 2 Tagen (Standard, Angabe Dominik offen) und in keiner Lagerentnahme der nächsten Services: verbrauchen, umplanen oder entsorgen' end
from ablauf x
cross join t
left join tagesaufgabe_erledigt e on e.tag = t.tag and not x.abgelaufen
                                 and e.schluessel = 'ablauf|' || coalesce(x.produkt_id::text, x.produkt) || '|' || x.einheit || '|' || x.verbrauchen_bis
union all
-- Routinen
select 'routine|' || r.id,
       'routine', 6,
       r.name,
       concat_ws(' · ', r.zeitpunkt, case when r.haccp then 'HACCP' end,
                 case when r.anlaesse_naechste_woche then coalesce(
                   (select count(*) || case when count(*) = 1 then ' Anlass: ' else ' Anlässe: ' end
                           || string_agg(n.name || ' (' || ('{Mo,Di,Mi,Do,Fr,Sa,So}'::text[])[extract(isodow from n.erster)::int] || ' ' || to_char(n.erster, 'DD.MM.') || ')', ', ' order by n.erster, n.name)
                      from (select a.name, min(sv.datum) as erster
                              from service sv join anlass a on a.id = sv.anlass_id
                             where a.status in ('bestaetigt', 'durchgefuehrt')
                               and sv.datum between r.tag + (8 - extract(isodow from r.tag)::int) and r.tag + (14 - extract(isodow from r.tag)::int)
                             group by a.id, a.name) n
                    having count(*) > 0),
                   'keine bestätigten Anlässe nächste Woche') end),
       r.zustaendig, r.rolle, r.dauer_min::numeric, r.tag,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, 'tagesaufgabe', null, null, null, null,
       null,
       concat_ws('; ', 'Routine an ' || (select string_agg(('{Mo,Di,Mi,Do,Fr,Sa,So}'::text[])[w], ', ' order by w) from unnest(r.wochentage) w),
                 case when r.anlaesse_naechste_woche then 'Anlässe: bestätigte Anlässe mit Service von Montag bis Sonntag der Folgewoche' end, r.bemerkung)
from routinen r
left join tagesaufgabe_erledigt e on e.tag = r.tag and e.schluessel = 'routine|' || r.id
union all
-- Temperaturkontrolle
select 'temperatur',
       'kontrolle', 0,
       'Temperaturkontrolle Kühl- und TK-Räume',
       case when m.stellen = 0 then '[Kühlstellen erfassen] · HACCP'
            else m.gemessen || ' von ' || m.soll || ' Messungen · HACCP' || case when m.abweichung then ' · Abweichung' else '' end end,
       null, null, null, t.tag,
       case when m.abweichung then 'abweichung'
            when m.stellen > 0 and m.gemessen >= m.soll then 'erledigt'
            else 'offen' end,
       case when m.stellen > 0 and m.gemessen >= m.soll then m.letzte_am end,
       null, null, null, null, null,
       '/temperatur/',
       case when m.stellen = 0 then 'HACCP: tägliche Kontrolle; noch keine aktive Kühlstelle erfasst (Seite Temperatur)'
            else 'HACCP: Messungen pro Tag laut Kühlstelle; erledigt, wenn alle erfasst sind' end
from temperatur_summe m cross join t
union all
-- Etiketten
select e.schluessel,
       'etiketten', 3,
       'Etiketten: ' || coalesce(e.produkt, '[Produkt]'),
       e.beutel_rest || ' von ' || e.beutel || ' Beuteln ohne Etikett · ' || e.bezug,
       null, null, null, e.produziert_am,
       'offen', null, null, e.saison_id, e.anlass_id, e.komponente_id, e.welle_nr,
       case when e.anlass_id is not null then '/kueche/?ansicht=anlaesse' else '/kueche/' end,
       'Beutel laut Etiketten-Vorschlag minus schon erstellte Etiketten'
from etiketten e
union all
-- Packen
select 'packen|' || p.service_id,
       'packen', 4,
       'Packen: ' || p.anlass || ', ' || p.service,
       p.erledigt || ' von ' || p.positionen || ' Positionen · Service ' || to_char(p.datum, 'DD.MM.YYYY'),
       null, null, null, p.datum,
       case when p.positionen > 0 and p.erledigt >= p.positionen then 'erledigt' else 'offen' end,
       null, null, null, p.anlass_id, null, null,
       '/packliste/?service=' || p.service_id,
       p.herleitung
from packliste_fortschritt p
join services s on s.id = p.service_id
union all
-- Transporttemperatur
select 'transport|' || s.id,
       'packen', 5,
       'Transporttemperatur: ' || s.anlass || ', ' || s.name,
       sum(ts.kisten_gemessen) || ' Stichproben gemessen',
       null, null, null, s.datum,
       case when bool_or(ts.status = 'abweichung') then 'abweichung'
            when bool_or(ts.status = 'offen') then 'offen' else 'erledigt' end,
       null, null, null, s.anlass_id, null, null,
       '/scannen/',
       'Eine Stichprobe pro Stufe und Transportart, sobald eine Kiste gescannt ist (F 5.4)'
from services s
join transport_stichprobe ts on ts.service_id = s.id
cross join t
where s.datum between t.tag and t.bis
group by s.id, s.anlass, s.name, s.datum, s.anlass_id
)
-- Einheit der Zeile für «Einplanen» (Menge in derselben Einheit wie die Zeile)
select a.*, null::uuid,
       case a.abhaken
         when 'produktion' then (select min(v.einheit_total) from wellen_vorschlag v
                                  where v.saison_id = a.saison_id and v.komponente_id = a.komponente_id and v.nr = a.welle_nr)
         when 'produktion_anlass' then (select min(c.einheit_total) from produktion_checkliste_anlass c
                                         where c.anlass_id = a.anlass_id and c.komponente_id = a.komponente_id)
       end
from alles a
union all
-- Eingeplant
select 'termin|' || x.id,
       'produktion', 1,
       x.komponente,
       concat_ws(' · ', coalesce(trim_scale(x.menge) || ' ' || x.einheit, 'ganze Menge'), x.bezug, 'eingeplant', x.bemerkung),
       null, hr.rolle, null::numeric, x.tag,
       case when x.erledigt_am is not null then 'erledigt' when x.tag < t.tag then 'ueberfaellig' else 'offen' end,
       x.erledigt_am, 'termin', x.saison_id, x.anlass_id, x.komponente_id, x.welle_nr,
       case when x.anlass_id is not null then '/kueche/?ansicht=anlaesse' else '/kueche/' end,
       'Eingeplant auf ' || to_char(x.tag, 'DD.MM.YYYY') || case when x.menge is not null then '; abhaken erfasst die Menge als Teilmenge' else '; abhaken hakt die ganze Zeile ab' end,
       x.id,
       x.einheit
from termine x cross join t
left join rezept_hauptrolle hr on hr.rezept_id = x.rezept_id
$$;
comment on function public.tagesliste(date) is 'Tagesliste «Heute» (Entscheid Dominik 04.12.2026; am Freitag bis Sonntag, weil nur Mo–Fr produziert wird; dazu eingeplante Termine aus produktion_termin): Produktion, Auftauen und Lagerentnahme für morgen, ablaufende Ware, Temperaturkontrolle (HACCP, immer), Etiketten, Packen, Transporttemperatur und Routinen eines Tages (Standard heute, Europe/Zurich). abhaken: produktion (produktion_aufgabe), produktion_anlass (produktion_aufgabe_anlass), tagesaufgabe (tagesaufgabe_erledigt), termin (termin_erledigen), leer = erledigt sich über die verlinkte Seite.';
revoke execute on function public.tagesliste(date) from public, anon;
grant execute on function public.tagesliste(date) to authenticated;
