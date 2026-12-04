-- Tagesliste «Heute»: alles, was an einem Tag in der Küche zu tun ist, auf einer Liste (Entscheid Dominik, 04.12.2026).
-- Online abhaken (iPad) und auf A4 drucken. Die Aufgaben entstehen aus dem, was es schon gibt:
--
--  produktion     Komponenten mit Produktionstag an diesem Tag (Saison: Welle; Kleinanlass: erster Service − Vorlauf),
--                 dazu überfällige der letzten 14 Tage. Abhaken schreibt in produktion_aufgabe bzw.
--                 produktion_aufgabe_anlass, also dasselbe Häkchen wie im Küchenpass.
--  vorbereiten    Auftauen für die Services des Folgetags. Annahme: Komponente mit Regeneration «Auftauen» oder
--                 Lagerung TK. Abhaken in tagesaufgabe_erledigt (neu).
--  temperatur     Morgenkontrolle der Kühl- und TK-Räume (temperaturmessung). Erledigt, wenn alle Messungen da sind.
--  etiketten      Produziert (in den letzten 7 Tagen), aber noch Beutel ohne Etikett (etikett_vorschlag, _anlass).
--  packen         Packliste der Services an diesem und am Folgetag (packliste_fortschritt).
--  transport      Stichprobe Transporttemperatur der Services an diesem Tag (transport_stichprobe).
--
-- Temperatur, Etiketten, Packen und Transport werden nicht hier abgehakt: sie sind erledigt, sobald die Messung,
-- das Etikett oder die Packliste erfasst ist (Link auf die Seite). Routinen (Reinigung usw.) folgen, sobald Dominik
-- die Liste festlegt; sie nutzen dann ebenfalls tagesaufgabe_erledigt.

-- 1. Häkchen für Aufgaben ohne eigene Tabelle -------------------------------------------------------------------------
create table public.tagesaufgabe_erledigt (
  tag           date not null,
  schluessel    text not null check (trim(schluessel) <> '' and length(schluessel) <= 200),
  erledigt_am   timestamptz not null default now(),
  erledigt_von  uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (tag, schluessel)
);
comment on table public.tagesaufgabe_erledigt is 'Tagesliste: abgehakte Aufgaben ohne eigene Tabelle (Auftauen, später Routinen). schluessel wie in tagesliste(), z. B. auftauen|<service>|<komponente>.';
create index on public.tagesaufgabe_erledigt (erledigt_von);

-- Wer und wann setzt die Datenbank.
create function public.tagesaufgabe_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.erledigt_am := now();
  new.erledigt_von := auth.uid();
  return new;
end;
$$;
revoke execute on function public.tagesaufgabe_stempel() from public, anon, authenticated;
create trigger tagesaufgabe_stempel before insert or update on public.tagesaufgabe_erledigt
  for each row execute function public.tagesaufgabe_stempel();

-- Abhaken dürfen alle ausser «Scannen» (wie produktion_aufgabe), zurücknehmen = Zeile löschen.
alter table public.tagesaufgabe_erledigt enable row level security;
create policy lesen on public.tagesaufgabe_erledigt for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.tagesaufgabe_erledigt for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.tagesaufgabe_erledigt for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.tagesaufgabe_erledigt for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.tagesaufgabe_erledigt from anon;

-- 2. Hauptrolle pro Rezept --------------------------------------------------------------------------------------------
-- Rolle mit der meisten Zeit (Rüstzeit + aktive Zeit) in den Schritten der Zentralküche. Für die Gruppierung, wenn
-- niemand zuständig ist.
create view public.rezept_hauptrolle with (security_invoker = true) as
select distinct on (g.rezept_id) g.rezept_id, s.rolle
from schritt s
join zutatengruppe g on g.id = s.gruppe_id
where coalesce(s.ort, 'zentralkueche') = 'zentralkueche' and s.rolle is not null and trim(s.rolle) <> ''
group by g.rezept_id, s.rolle
order by g.rezept_id, sum(coalesce(s.ruest_min, 0) + coalesce(s.aktiv_min, 0)) desc, s.rolle;
comment on view public.rezept_hauptrolle is 'Pro Rezept die Rolle mit der meisten Zeit (Rüstzeit + aktive Zeit) in der Zentralküche. Für die Tagesliste.';

-- 3. Tagesliste -------------------------------------------------------------------------------------------------------
create function public.tagesliste(p_tag date default null)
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
  herleitung   text
)
language sql
stable
security invoker
set search_path = public
as $$
with t as (
  select coalesce(p_tag, (now() at time zone 'Europe/Zurich')::date) as tag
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
    and (c.produktion_am = t.tag
         or (c.erledigt_am is null and c.produktion_am < t.tag and c.produktion_am >= t.tag - 14)
         or (c.erledigt_am at time zone 'Europe/Zurich')::date = t.tag)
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
    and (c.produktion_am = t.tag
         or (c.erledigt_am is null and c.produktion_am < t.tag and c.produktion_am >= t.tag - 14)
         or (c.erledigt_am at time zone 'Europe/Zurich')::date = t.tag)
),
-- Services am Tag und am Folgetag (nur bestätigte oder durchgeführte Anlässe)
services as (
  select sv.id, sv.name, sv.datum, sv.reihenfolge, a.id as anlass_id, a.name as anlass
  from service sv
  join anlass a on a.id = sv.anlass_id
  cross join t
  where sv.datum in (t.tag, t.tag + 1) and a.status in ('bestaetigt', 'durchgefuehrt')
),
auftauen as (
  select sk.service_id, sk.komponente_id, sk.komponente, sk.menge, sk.einheit, s.name as service, s.anlass, s.datum,
         'Auftauen' = any(z.regeneration) as regeneration_auftauen, z.lager_tk
  from planung_service_komponente sk
  join services s on s.id = sk.service_id
  join komponente_zuteilung z on z.id = sk.komponente_id
  cross join t
  where s.datum = t.tag + 1 and ('Auftauen' = any(z.regeneration) or z.lager_tk)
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
)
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
       concat_ws(' · ', coalesce(trim_scale(round(a.menge, 2)) || ' ' || a.einheit, '[Menge]'), a.anlass || ', ' || a.service || ' am ' || to_char(a.datum, 'DD.MM.YYYY')),
       null, null, null, t.tag,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, 'tagesaufgabe', null, null, a.komponente_id, null,
       null,
       'Annahme: auftauen am Vortag des Services, weil '
         || case when a.regeneration_auftauen then 'Regeneration «Auftauen»' else 'Lagerung TK' end || ' in der Systemzuteilung'
from auftauen a cross join t
left join tagesaufgabe_erledigt e on e.tag = t.tag and e.schluessel = 'auftauen|' || a.service_id || '|' || a.komponente_id
union all
-- Temperaturkontrolle
select 'temperatur',
       'kontrolle', 0,
       'Temperaturkontrolle Kühl- und TK-Räume',
       sum(least(m.messungen, m.messungen_pro_tag)) || ' von ' || sum(m.messungen_pro_tag) || ' Messungen'
         || case when bool_or(m.abweichung) then ' · Abweichung' else '' end,
       null, null, null, t.tag,
       case when bool_or(m.abweichung) then 'abweichung'
            when sum(least(m.messungen, m.messungen_pro_tag)) >= sum(m.messungen_pro_tag) then 'erledigt'
            else 'offen' end,
       case when sum(least(m.messungen, m.messungen_pro_tag)) >= sum(m.messungen_pro_tag) then max(m.letzte_am) end,
       null, null, null, null, null,
       '/temperatur/',
       'Messungen pro Tag laut Kühlstelle; erledigt, wenn alle erfasst sind'
from temperatur m cross join t
group by t.tag
having count(*) > 0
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
where s.datum = t.tag
group by s.id, s.anlass, s.name, s.datum, s.anlass_id
$$;
comment on function public.tagesliste(date) is 'Tagesliste «Heute» (Entscheid Dominik 04.12.2026): Produktion, Auftauen für morgen, Temperaturkontrolle, Etiketten, Packen und Transporttemperatur eines Tages (Standard heute, Europe/Zurich). abhaken: produktion (produktion_aufgabe), produktion_anlass (produktion_aufgabe_anlass), tagesaufgabe (tagesaufgabe_erledigt), leer = erledigt sich über die verlinkte Seite.';
revoke execute on function public.tagesliste(date) from public, anon;
grant execute on function public.tagesliste(date) to authenticated;
