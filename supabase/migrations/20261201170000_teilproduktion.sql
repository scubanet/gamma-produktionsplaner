-- Teilproduktion pro Komponente (Wunsch Dominik, 01.12.2026): «Wir haben jetzt 40 kg Kartoffelgratin, brauchen aber 99.»
-- Bisher war eine Zeile im Küchenpass nur ganz erledigt oder offen. Neu lassen sich pro Zeile (Saison + Welle + Komponente
-- oder Kleinanlass + Komponente) mehrere Teilmengen erfassen. Der Rest bleibt offen, der Fortschritt steht im Küchenpass,
-- in der Produktionsliste und im Leitstand. Jede Teilmenge bekommt ihre eigenen Beutel-Etiketten.
--
--  1. Tabelle teilproduktion: eine produzierte Teilmenge mit Menge, Einheit und Produktionstag.
--  2. lagereinheit.teilproduktion_id: aus welcher Teilmenge ein Beutel stammt (zählt die etikettierten Beutel pro Teilmenge).
--  3. teilproduktion_erfassen: Teilmenge speichern, auf Wunsch die Zeile gleich abhaken («damit fertig»).
--  4. Stempel beim Abhaken: Produktionstag = Tag der ersten Teilmenge, wenn es eine gibt (MHD nie zu lang).
--  5. teilproduktion_stand (pro Zeile) und teilproduktion_komponente (pro Komponente, für die Produktionsliste).
--  6. Etiketten pro Teilmenge: etikett_vorschlag_teil und etiketten_erstellen_teil (mit Koch).
--
-- Entscheide und Annahmen:
--  - Die Charge bleibt «Komponente + Herkunft + Produktionstag» (wie bisher). Teilmengen an verschiedenen Tagen sind damit
--    verschiedene Chargen; zwei Teilmengen am selben Tag landen in derselben Charge. Jeder Beutel kennt seine Teilmenge.
--  - Abgehakt wird weiterhin von Hand (oder beim Erfassen mit «damit fertig»). Es gibt kein automatisches Abhaken, wenn die
--    Summe den Bedarf erreicht: 97 von 99 kg kann fertig sein, 99 kg können noch nicht fertig sein.
--  - Liter gelten wie überall als Kilogramm (Annahme 1 l = 1 kg) nur für die Beutel; Bedarf und Teilmengen werden in der
--    Einheit der Zeile verglichen. Eine Teilmenge hat immer die Einheit ihrer Zeile.
--  - Rechte wie das Abhaken: alle Stufen ausser «Scannen» erfassen und löschen. Löschen geht nur, solange es für die
--    Teilmenge keine Beutel gibt (Fremdschlüssel restrict).

-- 1. Teilmengen -----------------------------------------------------------------------------------------------------
create table public.teilproduktion (
  id            uuid primary key default gen_random_uuid(),
  komponente_id uuid not null references public.komponente(id) on delete restrict,
  -- Herkunft wie in der Checkliste: Saison und Welle (welle_nr wie produktion_aufgabe, kein Fremdschlüssel) oder Kleinanlass.
  saison_id     uuid references public.saison(id) on delete restrict,
  welle_nr      integer,
  anlass_id     uuid references public.anlass(id) on delete restrict,
  menge         numeric(12,3) not null check (menge > 0),
  einheit       text not null check (einheit in ('kg', 'l', 'Stk')),
  produziert_am date not null,
  bemerkung     text check (bemerkung is null or length(bemerkung) <= 200),
  erstellt_am   timestamptz not null default now(),
  erstellt_von  uuid references auth.users(id) on delete set null default auth.uid(),
  constraint teilproduktion_herkunft check (
    (anlass_id is null and saison_id is not null and welle_nr is not null and welle_nr > 0)
    or (anlass_id is not null and saison_id is null and welle_nr is null)
  )
);
comment on table public.teilproduktion is 'Teilmenge einer Zeile der Checkliste (Saison + Welle + Komponente oder Kleinanlass + Komponente): was an welchem Tag schon produziert ist. Der Rest bleibt offen.';
comment on column public.teilproduktion.produziert_am is 'Produktionstag der Teilmenge (Ortszeit Europe/Zurich). Grundlage für Charge und MHD der Beutel aus dieser Teilmenge.';
create index on public.teilproduktion (komponente_id);
create index on public.teilproduktion (saison_id, welle_nr, komponente_id);
create index on public.teilproduktion (anlass_id);
create index on public.teilproduktion (erstellt_von);

alter table public.teilproduktion enable row level security;
-- Wie die Checkliste: lesen, anlegen und löschen alle ausser «Scannen»; ändern niemand (falsch erfasst = löschen und neu).
create policy lesen on public.teilproduktion for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.teilproduktion for insert to authenticated with check (not (select public.ist_scannen()));
create policy loeschen on public.teilproduktion for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.teilproduktion from anon;
revoke update, truncate on public.teilproduktion from authenticated;

-- 2. Beutel kennen ihre Teilmenge -----------------------------------------------------------------------------------
alter table public.lagereinheit add column teilproduktion_id uuid references public.teilproduktion(id) on delete restrict;
create index on public.lagereinheit (teilproduktion_id);
comment on column public.lagereinheit.teilproduktion_id is 'Teilmenge, aus der der Beutel stammt (Etiketten pro Teilmenge). Leer bei Beuteln einer ganz abgehakten Zeile.';

-- 3. Erfassen -------------------------------------------------------------------------------------------------------
-- Prüft, dass es die Zeile gibt und die Einheit passt, speichert die Teilmenge und hakt auf Wunsch die Zeile ab.
-- Läuft mit den Rechten des Aufrufers (Zugriffsregeln von teilproduktion und Checkliste gelten).
create function public.teilproduktion_erfassen(
  p_komponente uuid, p_menge numeric, p_einheit text,
  p_saison uuid default null, p_welle integer default null, p_anlass uuid default null,
  p_produziert_am date default null, p_fertig boolean default false, p_bemerkung text default null
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  heute date := (now() at time zone 'Europe/Zurich')::date;
  v_tag date := coalesce(p_produziert_am, heute);
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if p_menge is null or p_menge <= 0 then
    raise exception 'Menge: eine Zahl über 0.' using errcode = '22023';
  end if;
  if p_einheit is null or p_einheit not in ('kg', 'l', 'Stk') then
    raise exception 'Einheit: kg, l oder Stk.' using errcode = '22023';
  end if;
  if v_tag > heute then
    raise exception 'Das Produktionsdatum liegt in der Zukunft.' using errcode = '23514';
  end if;
  if v_tag < heute - 30 then
    raise exception 'Das Produktionsdatum liegt mehr als 30 Tage zurück.' using errcode = '23514';
  end if;

  if p_anlass is not null then
    if p_saison is not null or p_welle is not null then
      raise exception 'Entweder Kleinanlass oder Saison und Welle.' using errcode = '22023';
    end if;
    if not exists (select 1 from produktion_checkliste_anlass c
                   where c.anlass_id = p_anlass and c.komponente_id = p_komponente and c.einheit_total = p_einheit) then
      raise exception 'Diese Komponente steht mit dieser Einheit nicht in der Produktion des Anlasses.' using errcode = '23514';
    end if;
  else
    if p_saison is null or p_welle is null or p_welle < 1 then
      raise exception 'Saison und Welle fehlen.' using errcode = '22023';
    end if;
    if not exists (select 1 from wellen_vorschlag v
                   where v.saison_id = p_saison and v.komponente_id = p_komponente and v.nr = p_welle and v.einheit_total = p_einheit) then
      raise exception 'Diese Komponente steht mit dieser Einheit nicht in Welle %.', p_welle using errcode = '23514';
    end if;
  end if;

  insert into teilproduktion (komponente_id, saison_id, welle_nr, anlass_id, menge, einheit, produziert_am, bemerkung)
  values (p_komponente, p_saison, p_welle, p_anlass, round(p_menge, 3), p_einheit, v_tag, nullif(btrim(p_bemerkung), ''))
  returning id into v_id;

  -- «Damit fertig»: die Zeile abhaken. Der Stempel setzt Zeitpunkt, Person und Produktionstag (Tag der ersten Teilmenge).
  if p_fertig then
    if p_anlass is not null then
      insert into produktion_aufgabe_anlass (anlass_id, komponente_id, erledigt_am) values (p_anlass, p_komponente, now())
      on conflict (anlass_id, komponente_id) do update set erledigt_am = coalesce(produktion_aufgabe_anlass.erledigt_am, excluded.erledigt_am);
    else
      insert into produktion_aufgabe (saison_id, komponente_id, welle_nr, erledigt_am) values (p_saison, p_komponente, p_welle, now())
      on conflict (saison_id, komponente_id, welle_nr) do update set erledigt_am = coalesce(produktion_aufgabe.erledigt_am, excluded.erledigt_am);
    end if;
  end if;

  return jsonb_build_object('id', v_id, 'produziert_am', v_tag, 'fertig', p_fertig);
end
$$;
comment on function public.teilproduktion_erfassen(uuid, numeric, text, uuid, integer, uuid, date, boolean, text) is 'Teilmenge einer Zeile der Checkliste speichern (Welle: p_saison + p_welle, Kleinanlass: p_anlass). p_fertig hakt die Zeile gleich ab.';
revoke execute on function public.teilproduktion_erfassen(uuid, numeric, text, uuid, integer, uuid, date, boolean, text) from public, anon;
grant execute on function public.teilproduktion_erfassen(uuid, numeric, text, uuid, integer, uuid, date, boolean, text) to authenticated;

-- 4. Stempel beim Abhaken -------------------------------------------------------------------------------------------
-- Wie Migration 40; neu: wird eine Zeile abgehakt, für die es Teilmengen gibt, gilt der Tag der ersten Teilmenge als
-- Produktionstag (nie später als heute). So rechnet «haltbar bis» ab der ältesten Ware der Zeile.
-- Dieselbe Funktion läuft für produktion_aufgabe und produktion_aufgabe_anlass; die Schlüssel kommen darum über jsonb.
create or replace function public.produktion_aufgabe_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  heute date := (now() at time zone 'Europe/Zurich')::date;
  j jsonb := to_jsonb(new);
  erster date;
begin
  if tg_table_name = 'produktion_aufgabe_anlass' then
    select min(t.produziert_am) into erster from teilproduktion t
    where t.anlass_id = (j->>'anlass_id')::uuid and t.komponente_id = new.komponente_id;
  else
    select min(t.produziert_am) into erster from teilproduktion t
    where t.saison_id = (j->>'saison_id')::uuid and t.welle_nr = (j->>'welle_nr')::integer and t.komponente_id = new.komponente_id;
  end if;
  erster := least(coalesce(erster, heute), heute);

  new.geaendert_am := now();
  new.geaendert_von := auth.uid();
  if new.erledigt_am is null then
    new.erledigt_von := null;
    if tg_op = 'INSERT' then
      new.produziert_am := null;
    elsif coalesce(old.produziert_am, (old.erledigt_am at time zone 'Europe/Zurich')::date) = heute then
      -- Am selben Tag zurückgenommen: Versehen.
      new.produziert_am := null;
    else
      -- Zeilen, die vor Migration 40 abgehakt wurden, haben noch keinen Produktionstag: aus erledigt_am.
      new.produziert_am := coalesce(old.produziert_am, (old.erledigt_am at time zone 'Europe/Zurich')::date);
    end if;
  elsif tg_op = 'INSERT' then
    new.erledigt_am := now();
    new.erledigt_von := auth.uid();
    new.produziert_am := erster;
  elsif old.erledigt_am is null then
    new.erledigt_am := now();
    new.erledigt_von := auth.uid();
    new.produziert_am := least(coalesce(old.produziert_am, erster), erster);
  else
    new.erledigt_am := old.erledigt_am;
    new.erledigt_von := old.erledigt_von;
    new.produziert_am := coalesce(old.produziert_am, (old.erledigt_am at time zone 'Europe/Zurich')::date);
  end if;
  new.zustaendig := nullif(trim(new.zustaendig), '');
  return new;
end;
$$;
revoke execute on function public.produktion_aufgabe_stempel() from public, anon, authenticated;

-- 5. Stand ------------------------------------------------------------------------------------------------------------
-- Pro Zeile der Checkliste mit mindestens einer Teilmenge: Bedarf, produziert, Rest, Prozent und Herleitung.
-- Bedarf der Welle aus wellen_vorschlag, Bedarf des Kleinanlasses aus produktionsliste_anlass (wie Küchenpass).
create view public.teilproduktion_stand with (security_invoker = true) as
with t as (
  select t.saison_id, t.welle_nr, t.anlass_id, t.komponente_id, t.einheit,
         count(*)::integer as teile,
         sum(t.menge) as produziert,
         min(t.produziert_am) as erster_tag,
         max(t.produziert_am) as letzter_tag,
         string_agg(to_char(t.produziert_am, 'DD.MM.') || ' ' || trim_scale(t.menge)::text || ' ' || t.einheit, ' + '
                    order by t.produziert_am, t.erstellt_am) as je_teil
  from teilproduktion t
  group by t.saison_id, t.welle_nr, t.anlass_id, t.komponente_id, t.einheit
), welle as (
  select v.saison_id, v.nr as welle_nr, v.komponente_id, v.einheit_total as einheit,
         case when count(v.menge) = count(*) then sum(v.menge) end as bedarf
  from wellen_vorschlag v
  where v.nr is not null
  group by v.saison_id, v.nr, v.komponente_id, v.einheit_total
), anl as (
  select p.anlass_id, p.komponente_id, p.einheit_total as einheit, p.menge_total as bedarf
  from produktionsliste_anlass p
  join anlass a on a.id = p.anlass_id and a.produktion = 'anlass'
)
select
  t.saison_id, t.welle_nr, t.anlass_id, t.komponente_id,
  k.name as komponente,
  k.kategorie,
  case when t.anlass_id is not null then a.name else 'Welle ' || t.welle_nr end as herkunft,
  t.einheit,
  round(b.bedarf, 3) as bedarf,
  round(t.produziert, 3) as produziert,
  case when b.bedarf is not null then round(greatest(b.bedarf - t.produziert, 0), 3) end as rest,
  case when b.bedarf > 0 then least(round(100 * t.produziert / b.bedarf)::integer, 999) end as prozent,
  t.teile,
  t.erster_tag,
  t.letzter_tag,
  z.haltbarkeit_tage,
  t.erster_tag + z.haltbarkeit_tage as haltbar_bis,
  coalesce(pa.erledigt_am, paa.erledigt_am) is not null as erledigt,
  trim_scale(round(t.produziert, 3))::text || ' von ' || coalesce(trim_scale(round(b.bedarf, 3))::text, '[Menge]') || ' ' || t.einheit
    || case when b.bedarf is not null then ' produziert, Rest ' || trim_scale(round(greatest(b.bedarf - t.produziert, 0), 3))::text || ' ' || t.einheit else '' end
    as stand_text,
  concat_ws('; ',
    t.teile || ' Teilmenge(n): ' || t.je_teil || ' = ' || trim_scale(round(t.produziert, 3))::text || ' ' || t.einheit,
    case when b.bedarf is not null
         then 'Bedarf ' || case when t.anlass_id is not null then 'des Anlasses ' else 'der Welle ' end
              || trim_scale(round(b.bedarf, 3))::text || ' ' || t.einheit
              || ' − ' || trim_scale(round(t.produziert, 3))::text || ' ' || t.einheit || ' = Rest ' || trim_scale(round(greatest(b.bedarf - t.produziert, 0), 3))::text || ' ' || t.einheit
         else 'Bedarf unbekannt (Menge fehlt oder Zeile nicht mehr im Plan)' end,
    case when b.bedarf is not null and t.produziert > b.bedarf
         then 'Mehr produziert als Bedarf: + ' || trim_scale(round(t.produziert - b.bedarf, 3))::text || ' ' || t.einheit end,
    case when z.haltbarkeit_tage is not null
         then 'haltbar bis ab erster Teilmenge ' || to_char(t.erster_tag, 'DD.MM.YYYY') || ' + ' || z.haltbarkeit_tage || ' Tage' end
  ) as herleitung
from t
join komponente k on k.id = t.komponente_id
left join komponente_zuteilung z on z.id = t.komponente_id
left join anlass a on a.id = t.anlass_id
left join welle b0 on t.anlass_id is null and b0.saison_id = t.saison_id and b0.welle_nr = t.welle_nr and b0.komponente_id = t.komponente_id and b0.einheit = t.einheit
left join anl b1 on t.anlass_id is not null and b1.anlass_id = t.anlass_id and b1.komponente_id = t.komponente_id and b1.einheit = t.einheit
cross join lateral (select coalesce(b0.bedarf, b1.bedarf) as bedarf) b
left join produktion_aufgabe pa on t.anlass_id is null and pa.saison_id = t.saison_id and pa.welle_nr = t.welle_nr and pa.komponente_id = t.komponente_id
left join produktion_aufgabe_anlass paa on t.anlass_id is not null and paa.anlass_id = t.anlass_id and paa.komponente_id = t.komponente_id;
comment on view public.teilproduktion_stand is 'Pro Zeile der Checkliste mit Teilmengen: Bedarf, produziert, Rest, Prozent, Haltbarkeit ab der ersten Teilmenge, abgehakt ja/nein und Herleitung.';

-- Pro Komponente über alle ihre Zeilen einer Saison bzw. eines Kleinanlasses: für die Produktionsliste.
create view public.teilproduktion_komponente with (security_invoker = true) as
select s.saison_id, s.anlass_id, s.komponente_id, s.einheit,
       round(sum(s.produziert), 3) as produziert,
       sum(s.teile)::integer as teile,
       count(*) filter (where not s.erledigt)::integer as zeilen_offen,
       string_agg(case when s.anlass_id is null then s.herkunft || ': ' else '' end || s.stand_text
                  || case when s.erledigt then ' (abgehakt)' else '' end, ' · ' order by s.welle_nr nulls first) as stand_text
from teilproduktion_stand s
group by s.saison_id, s.anlass_id, s.komponente_id, s.einheit;
comment on view public.teilproduktion_komponente is 'Teilproduktion pro Komponente und Einheit, für eine Saison (über die Wellen) oder einen Kleinanlass. stand_text: «Welle 1: 40 von 99 kg produziert, Rest 59 kg».';

grant select on public.teilproduktion_stand, public.teilproduktion_komponente to authenticated;

-- 6. Etiketten pro Teilmenge ----------------------------------------------------------------------------------------
-- Vorschlag: Menge der Teilmenge ÷ Füllmenge pro Beutel, aufgerundet, abzüglich der Beutel dieser Teilmenge.
-- Gleiche Spalten wie etikett_vorschlag, damit der Dialog alle drei gleich liest.
create view public.etikett_vorschlag_teil with (security_invoker = true) as
with da as (
  select e.teilproduktion_id, count(*)::integer as beutel, sum(e.menge) as menge
  from lagereinheit e
  where e.teilproduktion_id is not null and e.zustand <> 'entsorgt'
  group by e.teilproduktion_id
), g as (
  select t.*, r.beutel_g,
         case when t.einheit in ('kg', 'l') and r.beutel_g is not null then ceil(t.menge * 1000 / r.beutel_g)::integer end as beutel
  from teilproduktion t
  join komponente k on k.id = t.komponente_id
  left join rezept r on r.id = k.rezept_id
)
select
  g.id as teilproduktion_id,
  g.komponente_id,
  g.saison_id, g.welle_nr, g.anlass_id,
  g.produziert_am,
  g.einheit,
  g.menge as menge_teil,
  g.beutel_g,
  case when g.einheit in ('kg', 'l') then round(g.beutel_g / 1000, 3) end as menge_pro_beutel,
  g.beutel,
  g.einheit = 'l' as liter_annahme,
  case
    when k.produkt_id is null then 'kein Produkt'
    when k.rezept_id is null then 'kein Rezept'
    when g.einheit = 'Stk' then 'Stück: Anzahl von Hand'
    when g.beutel_g is null then 'Füllmenge pro Beutel fehlt'
    else 'gerechnet'
  end as status,
  coalesce(da.beutel, 0) as beutel_vorhanden,
  case when g.beutel is not null then greatest(g.beutel - coalesce(da.beutel, 0), 0) end as beutel_rest,
  coalesce(da.menge, 0) as menge_vorhanden,
  concat_ws('; ',
    case when g.beutel is not null then 'Teilmenge ' || trim_scale(g.menge)::text || ' ' || g.einheit
         || ' ÷ ' || trim_scale(round(g.beutel_g / 1000, 3))::text || ' kg = ' || g.beutel || ' Beutel (aufgerundet)' end,
    case when g.einheit = 'l' and g.beutel is not null then 'Annahme: 1 l = 1 kg' end,
    case when g.einheit = 'Stk' then 'Stück lassen sich nicht in Beutel umrechnen' end,
    case when g.beutel_g is null and g.einheit <> 'Stk' and k.rezept_id is not null then 'Füllmenge pro Beutel am Rezept erfassen' end
  ) as herleitung,
  'P' || lpad(p.nr::text, 4, '0') as produkt_code,
  p.name as produkt,
  p.kategorie,
  k.lager_tk as tk,
  case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end as lagerung,
  (select string_agg(ra.name, ', ' order by ra.reihenfolge) from regenerationsart ra where ra.code = any (k.regeneration)) as regeneration,
  'siehe Rezept'::text as allergene,
  z.haltbarkeit_tage,
  g.produziert_am + z.haltbarkeit_tage as haltbar_bis
from g
join komponente k on k.id = g.komponente_id
left join komponente_zuteilung z on z.id = g.komponente_id
left join produkt p on p.id = k.produkt_id
left join da on da.teilproduktion_id = g.id;
comment on view public.etikett_vorschlag_teil is 'Vorschlag Beutel-Etiketten pro Teilmenge: Menge ÷ Füllmenge pro Beutel, abzüglich der Beutel dieser Teilmenge.';
grant select on public.etikett_vorschlag_teil to authenticated;

-- Beutel für eine Teilmenge anlegen. Produktionstag = Tag der Teilmenge (nur auf einen früheren Tag korrigierbar).
-- Die Zeile muss nicht abgehakt sein. Charge wie bisher pro Komponente, Herkunft und Produktionstag.
create function public.etiketten_erstellen_teil(
  p_teil uuid, p_anzahl integer, p_menge numeric, p_koch uuid default null,
  p_produziert_am date default null, p_verbrauchen_bis date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_benutzer uuid := auth.uid();
  v_teil teilproduktion%rowtype;
  v_produkt uuid;
  v_tage integer;
  v_produziert date;
  v_bis date;
  v_annahme boolean := false;
  v_charge uuid;
  v_charge_bis date;
  v_start integer;
  v_einheit uuid;
  v_serie text;
  v_serien text[] := '{}';
  i integer;
  versuch integer;
begin
  if v_benutzer is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Etiketten zu erstellen.' using errcode = '42501';
  end if;
  perform koch_pruefen(p_koch);
  if p_anzahl is null or p_anzahl < 1 or p_anzahl > 500 then
    raise exception 'Anzahl Beutel: eine ganze Zahl von 1 bis 500.' using errcode = '22023';
  end if;
  if p_menge is null or p_menge <= 0 then
    raise exception 'Menge pro Beutel: eine Zahl über 0.' using errcode = '22023';
  end if;

  select * into v_teil from teilproduktion t where t.id = p_teil for update;
  if not found then
    raise exception 'Diese Teilmenge gibt es nicht (mehr).' using errcode = '23514';
  end if;

  select k.produkt_id, z.haltbarkeit_tage into v_produkt, v_tage
  from komponente k join komponente_zuteilung z on z.id = k.id
  where k.id = v_teil.komponente_id;
  if v_produkt is null then
    raise exception 'Diese Komponente ist noch keinem Produkt zugeordnet.' using errcode = '23514';
  end if;

  v_produziert := v_teil.produziert_am;
  if p_produziert_am is not null and p_produziert_am <> v_produziert then
    if p_produziert_am > v_produziert then
      raise exception 'Das Produktionsdatum lässt sich nur auf einen früheren Tag korrigieren.' using errcode = '23514';
    end if;
    v_produziert := p_produziert_am;
    v_annahme := true;
  end if;

  select c.id, c.verbrauchen_bis into v_charge, v_charge_bis from charge c
  where c.komponente_id = v_teil.komponente_id
    and c.saison_id is not distinct from v_teil.saison_id
    and c.welle_nr is not distinct from v_teil.welle_nr
    and c.anlass_id is not distinct from v_teil.anlass_id
    and c.produziert_am = v_produziert;

  if v_charge is not null then
    if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_charge_bis then
      raise exception 'Für diesen Produktionstag gibt es schon Beutel, verbrauchen bis %. Weitere Beutel bekommen dasselbe Datum.', to_char(v_charge_bis, 'DD.MM.YYYY') using errcode = '23514';
    end if;
    v_bis := v_charge_bis;
  else
    if v_tage is not null then
      v_bis := v_produziert + v_tage;
      if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_bis then
        if p_verbrauchen_bis > v_bis then
          raise exception 'Das Verbrauchsdatum lässt sich nur kürzen, nicht über die Haltbarkeit hinaus verlängern.' using errcode = '23514';
        end if;
        v_bis := p_verbrauchen_bis;
        v_annahme := true;
      end if;
    elsif p_verbrauchen_bis is not null then
      v_bis := p_verbrauchen_bis;
      v_annahme := true;
    else
      raise exception 'Die Haltbarkeit fehlt: bitte das Verbrauchsdatum von Hand setzen.' using errcode = '23514';
    end if;
    if v_bis < v_produziert then
      raise exception 'Das Verbrauchsdatum liegt vor dem Produktionsdatum.' using errcode = '23514';
    end if;
    insert into charge (produkt_id, komponente_id, saison_id, welle_nr, anlass_id, produziert_am, haltbarkeit_tage, verbrauchen_bis, datum_annahme, erstellt_von)
    values (v_produkt, v_teil.komponente_id, v_teil.saison_id, v_teil.welle_nr, v_teil.anlass_id, v_produziert, v_tage, v_bis, v_annahme, v_benutzer)
    returning id into v_charge;
  end if;

  select coalesce(max(e.laufnummer), 0) into v_start from lagereinheit e where e.charge_id = v_charge;

  for i in 1..p_anzahl loop
    versuch := 0;
    loop
      versuch := versuch + 1;
      select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v_serie from generate_series(1, 8);
      exit when not exists (select 1 from lagereinheit e where e.seriennummer = v_serie);
      if versuch > 20 then
        raise exception 'Keine freie Seriennummer gefunden, bitte nochmals versuchen.' using errcode = '40001';
      end if;
    end loop;
    insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit, koch_id, teilproduktion_id)
    values (v_charge, v_serie, v_start + i, p_menge, v_teil.einheit, p_koch, v_teil.id)
    returning id into v_einheit;
    insert into lagerbewegung (lagereinheit_id, art, benutzer) values (v_einheit, 'eingang', v_benutzer);
    insert into druckauftrag (lagereinheit_id, erstellt_von) values (v_einheit, v_benutzer);
    v_serien := v_serien || v_serie;
  end loop;

  return jsonb_build_object('charge_id', v_charge, 'anzahl', p_anzahl, 'produziert_am', v_produziert,
                            'verbrauchen_bis', v_bis, 'seriennummern', to_jsonb(v_serien),
                            'koch', (select name from koch where id = p_koch));
end
$$;
comment on function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date) is 'Charge und Beutel für eine Teilmenge anlegen (auch wenn die Zeile noch nicht abgehakt ist), mit Koch. Jeder Beutel kennt seine Teilmenge.';
revoke execute on function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date) from public, anon;
grant execute on function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date) to authenticated;
