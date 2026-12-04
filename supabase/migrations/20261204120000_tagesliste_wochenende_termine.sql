-- Tagesliste: am Freitag auch das Wochenende (Wunsch Dominik, 04.12.2026: produziert wird nur Montag bis Freitag).
-- Am Freitag reicht der Zeitraum bis Sonntag: Produktion mit Produktionstag Fr–So, Auftauen für die Services Sa–Mo
-- (am Vortag, also bis Sonntag), Packen für die Services Fr–Mo, Transporttemperatur Fr–So. Andere Tage wie bisher.
-- Feiertage sind nicht berücksichtigt (Annahme). Temperaturkontrolle und Etiketten bleiben beim gewählten Tag.
-- Auftauen hakt neu auf den Tag des Auftauens ab (Service − 1), nicht auf den Tag der Liste, damit das Häkchen in der
-- Freitagsliste und in der Liste des Sonntags dasselbe ist.

-- 1. Termine -------------------------------------------------------------------------------------------------------
create table public.produktion_termin (
  id                uuid primary key default gen_random_uuid(),
  komponente_id     uuid not null references public.komponente(id) on delete cascade,
  saison_id         uuid references public.saison(id) on delete cascade,
  welle_nr          integer,
  anlass_id         uuid references public.anlass(id) on delete cascade,
  tag               date not null,
  menge             numeric(12,3) check (menge is null or menge > 0),
  einheit           text check (einheit is null or einheit in ('kg', 'l', 'Stk')),
  bemerkung         text check (bemerkung is null or length(bemerkung) <= 200),
  erledigt_am       timestamptz,
  erledigt_von      uuid references auth.users(id) on delete set null,
  teilproduktion_id uuid references public.teilproduktion(id) on delete set null,
  zeile_abgehakt    boolean not null default false,
  erstellt_am       timestamptz not null default now(),
  erstellt_von      uuid references auth.users(id) on delete set null default auth.uid(),
  constraint produktion_termin_herkunft check (
    (anlass_id is null and saison_id is not null and welle_nr is not null and welle_nr > 0)
    or (anlass_id is not null and saison_id is null and welle_nr is null)
  ),
  constraint produktion_termin_menge check ((menge is null) = (einheit is null))
);
comment on table public.produktion_termin is 'Eingeplante Produktion: eine Zeile der Checkliste an einem bestimmten Tag (z. B. nachproduzieren), optional mit Menge. Erscheint in tagesliste(); abhaken über termin_erledigen.';
comment on column public.produktion_termin.zeile_abgehakt is 'termin_erledigen hat die ganze Zeile der Checkliste abgehakt (Termin ohne Menge); termin_zuruecknehmen nimmt das Häkchen dann wieder weg.';
create index on public.produktion_termin (komponente_id);
create index on public.produktion_termin (saison_id, welle_nr, komponente_id);
create index on public.produktion_termin (anlass_id);
create index on public.produktion_termin (tag);
create index on public.produktion_termin (erledigt_von);
create index on public.produktion_termin (teilproduktion_id);
create index on public.produktion_termin (erstellt_von);

alter table public.produktion_termin enable row level security;
create policy lesen on public.produktion_termin for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.produktion_termin for insert to authenticated with check ((select public.ist_planer()));
create policy aendern on public.produktion_termin for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()));
create policy loeschen on public.produktion_termin for delete to authenticated using ((select public.ist_planer()));
revoke all on public.produktion_termin from anon;

-- Termin muss zu einer Zeile der Checkliste passen, Menge in der Einheit der Zeile.
create function public.produktion_termin_pruefen()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.anlass_id is not null then
    if not exists (select 1 from produktion_checkliste_anlass c where c.anlass_id = new.anlass_id and c.komponente_id = new.komponente_id
                   and (new.einheit is null or c.einheit_total = new.einheit)) then
      raise exception 'Diese Komponente steht (mit dieser Einheit) nicht in der Produktion des Anlasses.' using errcode = '23514';
    end if;
  elsif not exists (select 1 from wellen_vorschlag v where v.saison_id = new.saison_id and v.komponente_id = new.komponente_id
                    and v.nr = new.welle_nr and (new.einheit is null or v.einheit_total = new.einheit)) then
    raise exception 'Diese Komponente steht (mit dieser Einheit) nicht in Welle %.', new.welle_nr using errcode = '23514';
  end if;
  new.bemerkung := nullif(btrim(new.bemerkung), '');
  return new;
end;
$$;
revoke execute on function public.produktion_termin_pruefen() from public, anon, authenticated;
create trigger produktion_termin_pruefen before insert or update of komponente_id, saison_id, welle_nr, anlass_id, menge, einheit, bemerkung
  on public.produktion_termin for each row execute function public.produktion_termin_pruefen();

-- 2. Abhaken und zurücknehmen ---------------------------------------------------------------------------------------
-- security definer, weil «Küche» abhaken darf, Termine aber nicht ändern. Die Rechte prüft die Funktion selbst.
create function public.termin_erledigen(p_termin uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t produktion_termin%rowtype;
  v_teil uuid;
  v_abgehakt boolean := false;
begin
  if auth.uid() is null or ist_scannen() then
    raise exception 'Keine Berechtigung zum Abhaken.' using errcode = '42501';
  end if;
  select * into t from produktion_termin where id = p_termin for update;
  if not found then
    raise exception 'Termin nicht gefunden.' using errcode = 'P0002';
  end if;
  if t.erledigt_am is not null then
    return jsonb_build_object('id', t.id, 'schon_erledigt', true);
  end if;
  if t.menge is not null then
    v_teil := (teilproduktion_erfassen(t.komponente_id, t.menge, t.einheit, t.saison_id, t.welle_nr, t.anlass_id, null, false,
                                       coalesce(t.bemerkung, 'eingeplant für ' || to_char(t.tag, 'DD.MM.YYYY'))) ->> 'id')::uuid;
  elsif t.anlass_id is not null then
    insert into produktion_aufgabe_anlass (anlass_id, komponente_id, erledigt_am) values (t.anlass_id, t.komponente_id, now())
    on conflict (anlass_id, komponente_id) do update set erledigt_am = coalesce(produktion_aufgabe_anlass.erledigt_am, excluded.erledigt_am);
    v_abgehakt := true;
  else
    insert into produktion_aufgabe (saison_id, komponente_id, welle_nr, erledigt_am) values (t.saison_id, t.komponente_id, t.welle_nr, now())
    on conflict (saison_id, komponente_id, welle_nr) do update set erledigt_am = coalesce(produktion_aufgabe.erledigt_am, excluded.erledigt_am);
    v_abgehakt := true;
  end if;
  update produktion_termin set erledigt_am = now(), erledigt_von = auth.uid(), teilproduktion_id = v_teil, zeile_abgehakt = v_abgehakt
  where id = t.id;
  return jsonb_build_object('id', t.id, 'teilproduktion_id', v_teil, 'zeile_abgehakt', v_abgehakt);
end
$$;
comment on function public.termin_erledigen(uuid) is 'Eingeplanten Termin abhaken: mit Menge als Teilmenge (Produktionstag heute), ohne Menge die ganze Zeile der Checkliste.';
revoke execute on function public.termin_erledigen(uuid) from public, anon;
grant execute on function public.termin_erledigen(uuid) to authenticated;

create function public.termin_zuruecknehmen(p_termin uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t produktion_termin%rowtype;
begin
  if auth.uid() is null or ist_scannen() then
    raise exception 'Keine Berechtigung zum Abhaken.' using errcode = '42501';
  end if;
  select * into t from produktion_termin where id = p_termin for update;
  if not found then
    raise exception 'Termin nicht gefunden.' using errcode = 'P0002';
  end if;
  if t.teilproduktion_id is not null then
    if exists (select 1 from lagereinheit l where l.teilproduktion_id = t.teilproduktion_id) then
      raise exception 'Für diese Teilmenge gibt es schon Etiketten. Erst die Etiketten stornieren.' using errcode = '23503';
    end if;
    update produktion_termin set teilproduktion_id = null where id = t.id;
    delete from teilproduktion where id = t.teilproduktion_id;
  end if;
  if t.zeile_abgehakt then
    if t.anlass_id is not null then
      update produktion_aufgabe_anlass set erledigt_am = null where anlass_id = t.anlass_id and komponente_id = t.komponente_id;
    else
      update produktion_aufgabe set erledigt_am = null where saison_id = t.saison_id and komponente_id = t.komponente_id and welle_nr = t.welle_nr;
    end if;
  end if;
  update produktion_termin set erledigt_am = null, erledigt_von = null, zeile_abgehakt = false where id = t.id;
  return jsonb_build_object('id', t.id);
end
$$;
comment on function public.termin_zuruecknehmen(uuid) is 'Häkchen eines Termins zurücknehmen: Teilmenge löschen (nur ohne Beutel) bzw. das Häkchen der Zeile wegnehmen.';
revoke execute on function public.termin_zuruecknehmen(uuid) from public, anon;
grant execute on function public.termin_zuruecknehmen(uuid) to authenticated;

-- 3. Tagesliste -----------------------------------------------------------------------------------------------------
drop function public.tagesliste(date);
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
       concat_ws(' · ', coalesce(trim_scale(round(a.menge, 2)) || ' ' || a.einheit, '[Menge]'), a.anlass || ', ' || a.service || ' am ' || to_char(a.datum, 'DD.MM.YYYY')),
       null, null, null, a.datum - 1,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, 'tagesaufgabe', null, null, a.komponente_id, null,
       null,
       'Annahme: auftauen am Vortag des Services, weil '
         || case when a.regeneration_auftauen then 'Regeneration «Auftauen»' else 'Lagerung TK' end || ' in der Systemzuteilung'
from auftauen a cross join t
left join tagesaufgabe_erledigt e on e.tag = a.datum - 1 and e.schluessel = 'auftauen|' || a.service_id || '|' || a.komponente_id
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
comment on function public.tagesliste(date) is 'Tagesliste «Heute» (Entscheid Dominik 04.12.2026; am Freitag bis Sonntag, weil nur Mo–Fr produziert wird; dazu eingeplante Termine aus produktion_termin): Produktion, Auftauen für morgen, Temperaturkontrolle, Etiketten, Packen und Transporttemperatur eines Tages (Standard heute, Europe/Zurich). abhaken: produktion (produktion_aufgabe), produktion_anlass (produktion_aufgabe_anlass), tagesaufgabe (tagesaufgabe_erledigt), termin (termin_erledigen), leer = erledigt sich über die verlinkte Seite.';
revoke execute on function public.tagesliste(date) from public, anon;
grant execute on function public.tagesliste(date) to authenticated;
