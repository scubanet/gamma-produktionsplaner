-- Mep-Liste pro Anlass (Vorschlag 11.12.2026, von Dominik freigegeben): das MEP-Sheet aus Bp Event im Planer.
-- Aufbau wie das Bp-Blatt (Kopf, Gänge, pro Gericht Geschirr, Sauce, Garnitur), ergänzt um Komponenten, Menge total,
-- Stand der Produktion, Anrichtefoto und Notizen. Produktion wird weiterhin nur im Küchenpass abgehakt; in der Mep-Liste
-- gibt es nur ein freiwilliges Häkchen «Mep» pro Komponente für vor Ort, ohne Warnungen.
--
--  1. anlass: Kopf-Felder wie im MEP-Sheet (bisher nur im Bemerkungstext). Ändern wie der übrige Anlass (Planer).
--  2. mep_gericht: Geschirr, Sauce, Garnitur und Notiz pro Gericht im Anlass (menuelinie_gericht). Alle ausser «Scannen»
--     dürfen schreiben (auch der Küchen-Account vor Ort), darum eigene Tabelle statt Spalten an menuelinie_gericht.
--  3. mep_anlass: Notiz zum Anlass (eine pro Anlass).
--  4. mep_haken: freiwilliges Häkchen «Mep bereit» pro Service und Komponente des Gerichts, mit Kürzel.
--  5. View mep_liste: eine Zeile pro Service × Gericht × Komponente mit Menge, Herleitung, System, Regeneration, Posten,
--     Stand (aus anlass_produktionsstand) und Häkchen.
--  6. anlass_importieren: PDF-Import aus Bp füllt Kopf-Felder und Geschirr.

-- 1. Kopf-Felder -------------------------------------------------------------------------------------------------------
alter table public.anlass
  add column abfahrt        text check (abfahrt is null or length(abfahrt) <= 80),
  add column eintreffen     text check (eintreffen is null or length(eintreffen) <= 80),
  add column ablauf         text check (ablauf is null or length(ablauf) <= 300),
  add column koeche         text check (koeche is null or length(koeche) <= 120),
  add column kuechenleitung text check (kuechenleitung is null or length(kuechenleitung) <= 120),
  add column allergien      text check (allergien is null or length(allergien) <= 500),
  add column personalessen  text check (personalessen is null or length(personalessen) <= 300),
  add column wichtig        text check (wichtig is null or length(wichtig) <= 1000);
comment on column public.anlass.abfahrt is 'Mep-Liste: Abfahrt in Hünenberg, Text wie im MEP-Sheet (z. B. «ca. 12:00»).';
comment on column public.anlass.eintreffen is 'Mep-Liste: Eintreffen vor Ort.';
comment on column public.anlass.ablauf is 'Mep-Liste: Service-Zeiten, z. B. «Apéro 18:00 · Dinner 19:00 · Schluss ca. 24:00».';
comment on column public.anlass.koeche is 'Mep-Liste: Anzahl oder Namen der Köche vor Ort.';
comment on column public.anlass.kuechenleitung is 'Mep-Liste: Küchenleitung vor Ort.';
comment on column public.anlass.allergien is 'Mep-Liste: Allergien und Unverträglichkeiten der Gäste.';
comment on column public.anlass.personalessen is 'Mep-Liste: Personalessen (Text). Die Mengen stehen als eigenes Gericht im Menü.';
comment on column public.anlass.wichtig is 'Mep-Liste: wichtige Hinweise («WICHTIG» im MEP-Sheet).';

-- Stempel für Notizen: Zeitpunkt und Person, Leeres zu NULL, Kürzel gross.
create function public.mep_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.geaendert_am := now();
  new.geaendert_von := auth.uid();
  new.notiz := nullif(btrim(new.notiz), '');
  new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  if tg_table_name = 'mep_gericht' then
    new.geschirr := nullif(btrim(new.geschirr), '');
    new.sauce := nullif(btrim(new.sauce), '');
    new.garnitur := nullif(btrim(new.garnitur), '');
  end if;
  return new;
end;
$$;
revoke execute on function public.mep_stempel() from public, anon, authenticated;

-- 2. Pro Gericht --------------------------------------------------------------------------------------------------------
create table public.mep_gericht (
  linie_gericht_id uuid primary key references public.menuelinie_gericht(id) on delete cascade,
  geschirr      text check (geschirr is null or length(geschirr) <= 200),
  sauce         text check (sauce is null or length(sauce) <= 200),
  garnitur      text check (garnitur is null or length(garnitur) <= 200),
  notiz         text check (notiz is null or length(notiz) <= 1000),
  kuerzel       text check (kuerzel is null or char_length(kuerzel) between 1 and 6),
  geaendert_am  timestamptz not null default now(),
  geaendert_von uuid references auth.users(id) on delete set null default auth.uid()
);
comment on table public.mep_gericht is 'Mep-Liste: Geschirr, Sauce, Garnitur und Notiz pro Gericht im Anlass. Kürzel = wer die Notiz zuletzt geändert hat.';
create index on public.mep_gericht (geaendert_von);
create trigger mep_stempel before insert or update on public.mep_gericht for each row execute function public.mep_stempel();
alter table public.mep_gericht enable row level security;
create policy lesen on public.mep_gericht for select to authenticated using (true);
create policy anlegen on public.mep_gericht for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.mep_gericht for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.mep_gericht for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.mep_gericht from anon;

-- 3. Notiz zum Anlass ---------------------------------------------------------------------------------------------------
create table public.mep_anlass (
  anlass_id     uuid primary key references public.anlass(id) on delete cascade,
  notiz         text check (notiz is null or length(notiz) <= 2000),
  kuerzel       text check (kuerzel is null or char_length(kuerzel) between 1 and 6),
  geaendert_am  timestamptz not null default now(),
  geaendert_von uuid references auth.users(id) on delete set null default auth.uid()
);
comment on table public.mep_anlass is 'Mep-Liste: Notiz zum Anlass (eine pro Anlass), wird mitgedruckt.';
create index on public.mep_anlass (geaendert_von);
create trigger mep_stempel before insert or update on public.mep_anlass for each row execute function public.mep_stempel();
alter table public.mep_anlass enable row level security;
create policy lesen on public.mep_anlass for select to authenticated using (true);
create policy anlegen on public.mep_anlass for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.mep_anlass for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.mep_anlass for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.mep_anlass from anon;

-- 4. Häkchen «Mep» ------------------------------------------------------------------------------------------------------
-- Zeile da = bereit; zurücknehmen = Zeile löschen. Freiwillig: leere Häkchen lösen nichts aus.
create table public.mep_haken (
  service_id          uuid not null references public.service(id) on delete cascade,
  linie_komponente_id uuid not null references public.menuelinie_komponente(id) on delete cascade,
  kuerzel             text check (kuerzel is null or char_length(kuerzel) between 1 and 6),
  erledigt_am         timestamptz not null default now(),
  erledigt_von        uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (service_id, linie_komponente_id)
);
comment on table public.mep_haken is 'Mep-Liste: freiwilliges Häkchen «Mep bereit» pro Service und Komponente eines Gerichts (vor Ort). Keine Warnung, wenn leer.';
create index on public.mep_haken (linie_komponente_id);
create index on public.mep_haken (erledigt_von);
create function public.mep_haken_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.erledigt_am := now();
  new.erledigt_von := auth.uid();
  new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  return new;
end;
$$;
revoke execute on function public.mep_haken_stempel() from public, anon, authenticated;
create trigger mep_haken_stempel before insert or update on public.mep_haken for each row execute function public.mep_haken_stempel();
alter table public.mep_haken enable row level security;
create policy lesen on public.mep_haken for select to authenticated using (true);
create policy anlegen on public.mep_haken for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.mep_haken for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.mep_haken for delete to authenticated using (not (select public.ist_scannen()));
revoke all on public.mep_haken from anon;

-- 5. View ---------------------------------------------------------------------------------------------------------------
-- Menge wie service_komponente_bedarf: Gäste des Services × Anteil des Gerichts × Menge pro Gast (g und ml in kg und l).
-- Stand pro Anlass und Komponente aus anlass_produktionsstand (nur bestätigte und durchgeführte Anlässe, sonst leer).
create view public.mep_liste
with (security_invoker = true)
as
with st as materialized (
  select ps.anlass_id, ps.komponente_id, ps.einheit, ps.stand, ps.produziert_am
  from public.anlass_produktionsstand ps
)
select s.anlass_id,
       s.id as service_id,
       s.name as service,
       s.datum as service_datum,
       s.gaeste,
       s.reihenfolge as service_reihenfolge,
       mg.id as linie_gericht_id,
       mg.gang,
       mg.bezeichnung as gericht,
       mg.reihenfolge as gericht_reihenfolge,
       mg.anteil,
       mg.gericht_id,
       g.geschirr,
       g.sauce,
       g.garnitur,
       g.notiz,
       g.kuerzel as notiz_kuerzel,
       g.geaendert_am as notiz_am,
       mk.id as linie_komponente_id,
       mk.komponente_id,
       coalesce(mk.bezeichnung, k.name) as komponente,
       mk.reihenfolge as komponente_reihenfolge,
       mk.menge_pro_gast,
       mk.einheit,
       case when mk.menge_pro_gast is not null
            then round(s.gaeste::numeric * mg.anteil * mk.menge_pro_gast / case when mk.einheit = 'Stk' then 1 else 1000 end, 3) end as menge,
       case mk.einheit when 'g' then 'kg' when 'ml' then 'l' else 'Stk' end as einheit_total,
       case when mk.id is null then null
            when mk.menge_pro_gast is null then 'Menge pro Gast fehlt'
            else trim_scale(mk.menge_pro_gast) || ' ' || mk.einheit || '/Gast × ' || s.gaeste || ' Gäste'
                 || case when mg.anteil <> 1 then ' × Anteil ' || trim_scale(mg.anteil) else '' end end as herleitung,
       k.produktion as system,
       (select string_agg(ra.name, ', ' order by ra.reihenfolge) from public.regenerationsart ra where ra.code = any (k.regeneration)) as regeneration,
       k.posten,
       k.ab_lager,
       st.stand,
       st.produziert_am,
       h.erledigt_am as mep_am,
       h.kuerzel as mep_kuerzel
from public.service s
join public.menuelinie_gericht mg on mg.menuelinie_id = s.menuelinie_id
left join public.mep_gericht g on g.linie_gericht_id = mg.id
left join public.menuelinie_komponente mk on mk.linie_gericht_id = mg.id
left join public.komponente k on k.id = mk.komponente_id
left join st on st.anlass_id = s.anlass_id and st.komponente_id = mk.komponente_id
               and st.einheit = case mk.einheit when 'g' then 'kg' when 'ml' then 'l' else 'Stk' end
left join public.mep_haken h on h.service_id = s.id and h.linie_komponente_id = mk.id;
comment on view public.mep_liste is 'Mep-Liste: pro Service × Gericht × Komponente Menge mit Herleitung, System, Regeneration, Posten, Stand der Produktion und Häkchen «Mep».';
grant select on public.mep_liste to authenticated;

-- 6. PDF-Import: Kopf-Felder und Geschirr --------------------------------------------------------------------------------
-- p_kopf neu auch: abfahrt, eintreffen, ablauf, koeche, kuechenleitung, allergien, personalessen, wichtig.
-- p_gerichte neu auch: geschirr (Text links im MEP-Sheet).
create or replace function public.anlass_importieren(p_kopf jsonb, p_gerichte jsonb default '[]'::jsonb)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_anlass uuid;
  v_linie uuid;
  v_g jsonb;
  v_mg uuid;
begin
  if jsonb_typeof(coalesce(p_gerichte, '[]'::jsonb)) <> 'array' then
    raise exception 'Gerichte als Liste übergeben' using errcode = '22023';
  end if;

  v_anlass := anlass_anlegen(
    p_kopf->>'name',
    nullif(p_kopf->>'datum', '')::date,
    nullif(p_kopf->>'gaeste', '')::integer,
    coalesce(nullif(p_kopf->>'produktion', ''), 'anlass'),
    nullif(p_kopf->>'saison_id', '')::uuid,
    p_kopf->>'kunde',
    p_kopf->>'ort',
    coalesce(nullif(p_kopf->>'status', ''), 'bestaetigt')
  );

  update anlass
  set bemerkung = nullif(btrim(p_kopf->>'bemerkung'), ''),
      abfahrt = nullif(btrim(p_kopf->>'abfahrt'), ''),
      eintreffen = nullif(btrim(p_kopf->>'eintreffen'), ''),
      ablauf = nullif(btrim(p_kopf->>'ablauf'), ''),
      koeche = nullif(btrim(p_kopf->>'koeche'), ''),
      kuechenleitung = nullif(btrim(p_kopf->>'kuechenleitung'), ''),
      allergien = nullif(btrim(p_kopf->>'allergien'), ''),
      personalessen = nullif(btrim(p_kopf->>'personalessen'), ''),
      wichtig = nullif(btrim(p_kopf->>'wichtig'), '')
  where id = v_anlass;
  select id into v_linie from menuelinie where anlass_id = v_anlass;

  for v_g in select value from jsonb_array_elements(coalesce(p_gerichte, '[]'::jsonb)) loop
    if nullif(v_g->>'gericht_id', '') is not null then
      v_mg := menuelinie_gericht_hinzufuegen(v_linie, (v_g->>'gericht_id')::uuid, coalesce((v_g->>'anteil')::numeric, 1));
      -- Bezeichnung aus dem PDF behalten, wenn sie abweicht (Beschreibung); Gang wie gewählt.
      update menuelinie_gericht
      set bezeichnung = coalesce(nullif(btrim(v_g->>'bezeichnung'), ''), bezeichnung),
          gang = coalesce(nullif(btrim(v_g->>'gang'), ''), gang)
      where id = v_mg;
    else
      v_mg := menuelinie_gericht_eigen(v_linie, v_g->>'bezeichnung', v_g->>'gang', coalesce((v_g->>'anteil')::numeric, 1));
    end if;
    if nullif(btrim(v_g->>'geschirr'), '') is not null and v_mg is not null then
      insert into mep_gericht (linie_gericht_id, geschirr) values (v_mg, left(btrim(v_g->>'geschirr'), 200))
      on conflict (linie_gericht_id) do update set geschirr = excluded.geschirr;
    end if;
  end loop;

  return v_anlass;
end
$$;
comment on function public.anlass_importieren(jsonb, jsonb) is
  'Anlass aus PDF (Bp Event) in einem Schritt: anlass_anlegen, Bemerkung und Kopf-Felder der Mep-Liste, Gerichte aus Katalog oder eigene, Geschirr pro Gericht. Nur Planer/Admin (über anlass_anlegen).';
revoke execute on function public.anlass_importieren(jsonb, jsonb) from public, anon;
grant execute on function public.anlass_importieren(jsonb, jsonb) to authenticated;

-- 7. Anlass kopieren: Kopf-Felder und Geschirr, Sauce, Garnitur gehen mit (Notizen und Häkchen nicht).
create or replace function public.anlass_kopieren(p_quelle uuid, p_name text, p_datum date, p_gaeste integer default null::integer, p_status text default 'bestaetigt'::text)
returns uuid
language plpgsql
set search_path to 'public'
as $function$
declare
  q anlass%rowtype;
  v_anlass uuid;
  v_tage integer;
  v_services integer;
  l record;
  g record;
  v_linie uuid;
  v_gericht uuid;
begin
  if not ist_planer() then
    raise exception 'Anlässe kopieren dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  select * into q from anlass where id = p_quelle;
  if not found then
    raise exception 'Anlass nicht gefunden' using errcode = 'P0002';
  end if;
  if q.status = 'offerte' then
    raise exception 'Offerten werden unter Offerten bestätigt, nicht kopiert' using errcode = '23514';
  end if;
  if nullif(btrim(p_name), '') is null then
    raise exception 'Bezeichnung des Anlasses fehlt' using errcode = '23514';
  end if;
  if p_datum is null then
    raise exception 'Datum des neuen Anlasses fehlt' using errcode = '23514';
  end if;
  if p_gaeste is not null and p_gaeste < 1 then
    raise exception 'Gäste: ganze Zahl ab 1' using errcode = '23514';
  end if;
  if p_status not in ('option', 'bestaetigt') then
    raise exception 'Status: Option oder Bestätigt' using errcode = '23514';
  end if;

  v_tage := case when q.datum is null then 0 else p_datum - q.datum end;
  select count(*) into v_services from service where anlass_id = q.id;

  insert into anlass (name, datum, datum_bis, gaeste, produktion, saison_id, kunde, ort, status, vorlauf_tage,
                      betrieb, angebotsform, serviceart, bemerkung, sicherheitskontrolle,
                      abfahrt, eintreffen, ablauf, koeche, kuechenleitung, allergien, personalessen, wichtig)
  values (btrim(p_name), p_datum, q.datum_bis + v_tage, coalesce(p_gaeste, q.gaeste), q.produktion, q.saison_id, q.kunde, q.ort,
          p_status, q.vorlauf_tage, q.betrieb, q.angebotsform, q.serviceart, q.bemerkung, q.sicherheitskontrolle,
          q.abfahrt, q.eintreffen, q.ablauf, q.koeche, q.kuechenleitung, q.allergien, q.personalessen, q.wichtig)
  returning id into v_anlass;

  for l in select * from menuelinie where anlass_id = q.id order by reihenfolge loop
    insert into menuelinie (anlass_id, name, reihenfolge) values (v_anlass, l.name, l.reihenfolge) returning id into v_linie;
    insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
    select v_anlass, v_linie, s.name, s.datum + v_tage,
           case when v_services = 1 and p_gaeste is not null then p_gaeste else s.gaeste end, s.reihenfolge
    from service s where s.anlass_id = q.id and s.menuelinie_id = l.id;
    for g in select * from menuelinie_gericht where menuelinie_id = l.id order by reihenfolge loop
      insert into menuelinie_gericht (menuelinie_id, gang, bezeichnung, gericht_id, anteil, reihenfolge)
      values (v_linie, g.gang, g.bezeichnung, g.gericht_id, g.anteil, g.reihenfolge)
      returning id into v_gericht;
      insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
      select v_gericht, mk.komponente_id, mk.bezeichnung, mk.menge_pro_gast, mk.einheit, mk.reihenfolge
      from menuelinie_komponente mk where mk.linie_gericht_id = g.id;
      insert into mep_gericht (linie_gericht_id, geschirr, sauce, garnitur)
      select v_gericht, m.geschirr, m.sauce, m.garnitur
      from mep_gericht m where m.linie_gericht_id = g.id and (m.geschirr is not null or m.sauce is not null or m.garnitur is not null);
    end loop;
  end loop;

  insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  select v_anlass, null, s.name, s.datum + v_tage,
         case when v_services = 1 and p_gaeste is not null then p_gaeste else s.gaeste end, s.reihenfolge
  from service s where s.anlass_id = q.id and s.menuelinie_id is null;

  insert into anlass_geschirr (anlass_id, artikel_id, gang, stueck_pro_gast, wechselfaktor, reserve_pct, stueck_fix, aus_standard, bemerkung)
  select v_anlass, artikel_id, gang, stueck_pro_gast, wechselfaktor, reserve_pct, stueck_fix, aus_standard, bemerkung
  from anlass_geschirr where anlass_id = q.id;

  return v_anlass;
end
$function$;
