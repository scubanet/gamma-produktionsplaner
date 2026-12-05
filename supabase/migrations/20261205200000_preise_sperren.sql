-- Durchsicht 04.12.2026, Punkt S2: Preise für die Stufe Küche auch in der Datenbank sperren.
--
-- Bisher standen Einkaufspreise, Mietpreise, Umsatz und Verkaufsfaktor in Tabellen, die jede angemeldete
-- Person lesen darf (artikel, anlass, betrieb, geraet, kategorie, service_artikel). Die App blendete sie
-- für die Küche nur aus. Jetzt liegen diese Spalten in eigenen Tabellen preis_* mit RLS «nur Planer»,
-- nach dem Muster von artikel_preis, lohnsatz, energiepreis und fixkosten.
--
-- Für die Rechnung gibt es pro Tabelle eine View <tabelle>_mit_preis (security_invoker), die dieselben
-- Spalten wie vorher liefert. Planer sehen dort die Preise, die Küche sieht null. Die bestehenden Views
-- lesen ab jetzt aus diesen Views; ihre Spalten und Ergebnisse bleiben gleich (vorher/nachher geprüft).
-- karte_position.preis_chf bleibt, die Tabelle ist schon heute nur für Planer lesbar.

-- 1. Preistabellen ---------------------------------------------------------------------------------------

create table public.preis_artikel (
  artikel_id        uuid primary key references public.artikel (id) on delete cascade,
  preis_chf         numeric(12,2),
  preis_pro_einheit numeric(12,2)
);
comment on table public.preis_artikel is 'Aktueller Einkaufspreis pro Artikel (nur Planer). Verlauf in artikel_preis.';

create table public.preis_anlass (
  anlass_id        uuid primary key references public.anlass (id) on delete cascade,
  umsatz_netto_chf numeric(12,2) check (umsatz_netto_chf is null or umsatz_netto_chf >= 0)
);
comment on table public.preis_anlass is 'Umsatz netto pro Anlass (nur Planer).';

create table public.preis_betrieb (
  betrieb_code text primary key references public.betrieb (code) on update cascade on delete cascade,
  faktor_vk    numeric(5,2) not null
);
comment on table public.preis_betrieb is 'Verkaufsfaktor pro Betrieb: Verkaufspreis = Warenkosten × Faktor (nur Planer).';

create table public.preis_geraet (
  geraet_id         uuid primary key references public.geraet (id) on delete cascade,
  mietpreis_chf_tag numeric(10,2) check (mietpreis_chf_tag is null or mietpreis_chf_tag >= 0)
);
comment on table public.preis_geraet is 'Mietpreis pro Gerät und Tag (nur Planer).';

create table public.preis_kategorie (
  kategorie_code           text primary key references public.kategorie (code) on update cascade on delete cascade,
  wk_chf_pro_kg_schaetzung numeric(10,2)
);
comment on table public.preis_kategorie is 'Geschätzte Warenkosten CHF/kg pro Kategorie, Annahme Verkaufstool (nur Planer).';

create table public.preis_service_artikel (
  service_artikel_id uuid primary key references public.service_artikel (id) on delete cascade,
  mietpreis_chf      numeric(10,2) check (mietpreis_chf is null or mietpreis_chf >= 0)
);
comment on table public.preis_service_artikel is 'Mietpreis pro Stück und Anlass für Geschirr und Besteck (nur Planer).';

do $$
declare t text;
begin
  foreach t in array array['preis_artikel','preis_anlass','preis_betrieb','preis_geraet','preis_kategorie','preis_service_artikel'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy lesen on public.%I for select to authenticated using ((select public.ist_planer()))', t);
    execute format('create policy anlegen on public.%I for insert to authenticated with check ((select public.ist_planer()))', t);
    execute format('create policy aendern on public.%I for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()))', t);
    execute format('create policy loeschen on public.%I for delete to authenticated using ((select public.ist_planer()))', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- 2. Bestehende Werte übernehmen --------------------------------------------------------------------------

insert into public.preis_artikel (artikel_id, preis_chf, preis_pro_einheit)
select id, preis_chf, preis_pro_einheit from public.artikel where preis_chf is not null or preis_pro_einheit is not null;
insert into public.preis_anlass (anlass_id, umsatz_netto_chf)
select id, umsatz_netto_chf from public.anlass where umsatz_netto_chf is not null;
insert into public.preis_betrieb (betrieb_code, faktor_vk)
select code, faktor_vk from public.betrieb;
insert into public.preis_geraet (geraet_id, mietpreis_chf_tag)
select id, mietpreis_chf_tag from public.geraet where mietpreis_chf_tag is not null;
insert into public.preis_kategorie (kategorie_code, wk_chf_pro_kg_schaetzung)
select code, wk_chf_pro_kg_schaetzung from public.kategorie where wk_chf_pro_kg_schaetzung is not null;
insert into public.preis_service_artikel (service_artikel_id, mietpreis_chf)
select id, mietpreis_chf from public.service_artikel where mietpreis_chf is not null;

-- 3. Views mit Preis (Planer: Wert, Küche: null) ------------------------------------------------------------

create view public.artikel_mit_preis with (security_invoker = true) as
select a.id, a.name, a.lieferant_id, a.gebinde_g, p.preis_chf, a.verlust_pct, a.stueck_g, a.aktiv,
       a.artikelnummer, a.einheit, p.preis_pro_einheit, a.preisquelle
from public.artikel a left join public.preis_artikel p on p.artikel_id = a.id;

create view public.anlass_mit_umsatz with (security_invoker = true) as
select a.id, a.nummer, a.name, a.datum, a.gaeste, a.serviceart, a.status, a.saison_id, a.ort, a.datum_bis,
       a.vorlauf_tage, a.betrieb, a.angebotsform, a.bemerkung, a.kunde, p.umsatz_netto_chf, a.produktion,
       a.sicherheitskontrolle
from public.anlass a left join public.preis_anlass p on p.anlass_id = a.id;

create view public.betrieb_mit_faktor with (security_invoker = true) as
select b.code, b.name, p.faktor_vk, b.quelle
from public.betrieb b left join public.preis_betrieb p on p.betrieb_code = b.code;

create view public.geraet_mit_preis with (security_invoker = true) as
select g.id, g.name, g.kapazitaet, g.anzahl_eigen, g.mietbar, g.leistung_kw, p.mietpreis_chf_tag
from public.geraet g left join public.preis_geraet p on p.geraet_id = g.id;

create view public.kategorie_mit_preis with (security_invoker = true) as
select k.code, k.reihenfolge, p.wk_chf_pro_kg_schaetzung
from public.kategorie k left join public.preis_kategorie p on p.kategorie_code = k.code;

create view public.service_artikel_mit_preis with (security_invoker = true) as
select s.id, s.name, s.art, s.anzahl_eigen, p.mietpreis_chf, s.stueck_pro_korb, s.gewicht_g, s.aktiv
from public.service_artikel s left join public.preis_service_artikel p on p.service_artikel_id = s.id;

revoke all on public.artikel_mit_preis, public.anlass_mit_umsatz, public.betrieb_mit_faktor,
              public.geraet_mit_preis, public.kategorie_mit_preis, public.service_artikel_mit_preis from anon;

-- 4. Bestehende Views umhängen ------------------------------------------------------------------------------
-- Nur der Tabellenname im FROM/JOIN wechselt auf die View mit Preis; Alias und Spalten bleiben.
-- Jedes Muster muss genau einmal vorkommen, sonst bricht die Migration ab.

do $$
declare
  r record;
  d text;
  n int;
begin
  for r in
    select * from (values
      ('rezept_kosten_waren',           '\martikel a\M',         'artikel_mit_preis a'),
      ('rezept_warenkosten',            '\martikel a\M',         'artikel_mit_preis a'),
      ('gericht_warenkosten',           '\martikel a\M',         'artikel_mit_preis a'),
      ('anlass_warenkosten_komponente', '\martikel a\M',         'artikel_mit_preis a'),
      ('einkauf_zutat',                 '\martikel a\M',         'artikel_mit_preis a'),
      ('einkauf_position',              '\martikel ar\M',        'artikel_mit_preis ar'),
      ('anlass_kalkulation',            '\manlass a\M',          'anlass_mit_umsatz a'),
      ('offerte_position',              '\mbetrieb b\M',         'betrieb_mit_faktor b'),
      ('offerte_position',              '\mkategorie k_1\M',     'kategorie_mit_preis k_1'),
      ('anlass_geraet_bedarf',          '\mgeraet ge\M',         'geraet_mit_preis ge'),
      ('anlass_geschirr_bedarf',        '\mservice_artikel sa\M', 'service_artikel_mit_preis sa')
    ) v(sicht, muster, ersatz)
  loop
    d := pg_get_viewdef(format('public.%I', r.sicht)::regclass);
    n := regexp_count(d, r.muster);
    if n <> 1 then
      raise exception 'View %: Muster % kommt %-mal vor statt einmal', r.sicht, r.muster, n;
    end if;
    d := regexp_replace(d, r.muster, r.ersatz);
    execute format('create or replace view public.%I with (security_invoker = true) as %s', r.sicht, rtrim(d, E'; \n'));
  end loop;
end $$;

-- 5. Preisspalten aus den allgemein lesbaren Tabellen entfernen ---------------------------------------------

alter table public.artikel drop column preis_chf, drop column preis_pro_einheit;
alter table public.anlass drop column umsatz_netto_chf;
alter table public.betrieb drop column faktor_vk;
alter table public.geraet drop column mietpreis_chf_tag;
alter table public.kategorie drop column wk_chf_pro_kg_schaetzung;
alter table public.service_artikel drop column mietpreis_chf;

-- 6. Funktionen, die Artikelpreise lesen oder schreiben ------------------------------------------------------

create or replace function public.komponente_artikel_vorschlag(p_saison uuid, p_anzahl integer default 3, p_schwelle numeric default 0.5)
returns table(komponente_id uuid, komponente text, kategorie text, status text, rang integer, artikel_id uuid, artikel text, artikelnummer text, artikel_einheit text, preis_pro_einheit numeric, aehnlichkeit numeric)
language sql stable
set search_path to 'public', 'extensions'
as $function$
  with k as (
    select distinct p.komponente_id, p.komponente, p.kategorie, p.status
    from produktionsliste p
    join komponente c on c.id = p.komponente_id
    where p.saison_id = p_saison and c.hauptartikel_id is null
  )
  select k.komponente_id, k.komponente, k.kategorie, k.status,
         t.rang, t.id, t.name, t.artikelnummer, t.einheit, t.preis_pro_einheit, t.s
  from k
  left join lateral (
    select x.*, (row_number() over (order by x.s desc, x.name))::int as rang
    from (
      select a.id, a.name, a.artikelnummer, a.einheit, a.preis_pro_einheit,
             round(greatest(similarity(k.komponente, a.name), word_similarity(k.komponente, a.name))::numeric, 2) as s
      from artikel_mit_preis a
      where a.aktiv
    ) x
    where x.s >= p_schwelle
    order by x.s desc, x.name
    limit greatest(p_anzahl, 1)
  ) t on true;
$function$;

create or replace function public.zutat_artikel_verknuepft(p_saison uuid)
returns table(schluessel text, bezeichnung text, artikel_id uuid, artikel text, artikel_einheit text, preis_pro_einheit numeric, anzahl integer, rezepte_anzahl integer)
language sql stable
set search_path to 'public'
as $function$
  select lower(btrim(z.bezeichnung)), min(z.bezeichnung), a.id, a.name, a.einheit, a.preis_pro_einheit,
         count(*)::int, count(distinct g.rezept_id)::int
  from saison_rezepte(p_saison) s(rezept_id)
  join zutatengruppe g on g.rezept_id = s.rezept_id
  join zutat z on z.gruppe_id = g.id
  join artikel_mit_preis a on a.id = z.artikel_id
  where z.komponente_id is null
  group by lower(btrim(z.bezeichnung)), a.id, a.name, a.einheit, a.preis_pro_einheit;
$function$;

create or replace function public.zutat_artikel_vorschlag(p_saison uuid, p_anzahl integer default 3, p_schwelle numeric default 0.5)
returns table(schluessel text, bezeichnung text, anzahl integer, rezepte_anzahl integer, rezepte text[], weitere integer, rang integer, artikel_id uuid, artikel text, artikelnummer text, artikel_einheit text, preis_pro_einheit numeric, aehnlichkeit numeric)
language sql stable
set search_path to 'public', 'extensions'
as $function$
  with zs as (
    select z.id, lower(btrim(z.bezeichnung)) as schluessel, z.bezeichnung, r.name as rezept
    from saison_rezepte(p_saison) s(rezept_id)
    join rezept r on r.id = s.rezept_id
    join zutatengruppe g on g.rezept_id = r.id
    join zutat z on z.gruppe_id = g.id
    where z.artikel_id is null and z.komponente_id is null and btrim(z.bezeichnung) <> ''
  ),
  offen as (
    select zs.schluessel, min(zs.bezeichnung) as bezeichnung, count(*)::int as anzahl,
           count(distinct zs.rezept)::int as rezepte_anzahl,
           (array_agg(distinct zs.rezept order by zs.rezept))[1:5] as rezepte,
           array_agg(zs.id) as ids
    from zs
    group by zs.schluessel
  )
  select o.schluessel, o.bezeichnung, o.anzahl, o.rezepte_anzahl, o.rezepte,
         (select count(*) from zutat w
          where w.artikel_id is null and w.komponente_id is null
            and lower(btrim(w.bezeichnung)) = o.schluessel and not (w.id = any (o.ids)))::int as weitere,
         t.rang, t.id, t.name, t.artikelnummer, t.einheit, t.preis_pro_einheit, t.s
  from offen o
  left join lateral (
    select x.*, (row_number() over (order by x.s desc, x.name))::int as rang
    from (
      select a.id, a.name, a.artikelnummer, a.einheit, a.preis_pro_einheit,
             round(greatest(similarity(o.bezeichnung, a.name), word_similarity(o.bezeichnung, a.name))::numeric, 2) as s
      from artikel_mit_preis a
      where a.aktiv
    ) x
    where x.s >= p_schwelle
    order by x.s desc, x.name
    limit greatest(p_anzahl, 1)
  ) t on true;
$function$;

-- Import der Artikelliste: Stammdaten nach artikel, Preise nach preis_artikel, Verlauf nach artikel_preis.
create or replace function importer.artikel(d jsonb, p_stand date)
returns integer
language plpgsql
set search_path to 'public'
as $function$
declare n int;
begin
  insert into artikel (name, einheit, artikelnummer, preisquelle, gebinde_g)
  select distinct on (e->>0, coalesce(e->>1, ''))
    e->>0, e->>1, e->>3,
    case e->>4 when 'S' then 'Spezialpreis Fleisch' else 'Durchschnittspreis' end,
    case when e->>1 in ('kg', 'l') then 1000 end
  from jsonb_array_elements(d) e
  on conflict (name, coalesce(einheit, '')) do update
    set artikelnummer = excluded.artikelnummer, preisquelle = excluded.preisquelle, gebinde_g = excluded.gebinde_g;
  get diagnostics n = row_count;

  insert into preis_artikel (artikel_id, preis_pro_einheit, preis_chf)
  select a.id, (x.e->>2)::numeric, case when x.e->>1 in ('kg', 'l') then (x.e->>2)::numeric end
  from (select distinct on (e->>0, coalesce(e->>1, '')) e from jsonb_array_elements(d) e) x
  join artikel a on a.name = x.e->>0 and coalesce(a.einheit, '') = coalesce(x.e->>1, '')
  on conflict (artikel_id) do update
    set preis_pro_einheit = excluded.preis_pro_einheit, preis_chf = excluded.preis_chf;

  insert into artikel_preis (artikel_id, gueltig_ab, preis_pro_einheit, quelle)
  select a.id, p_stand, p.preis_pro_einheit, a.preisquelle
  from artikel a join preis_artikel p on p.artikel_id = a.id
  where p.preis_pro_einheit is not null
  on conflict (artikel_id, gueltig_ab) do update set preis_pro_einheit = excluded.preis_pro_einheit;
  return n;
end $function$;

-- 7. Stammdaten «Geräte» und «Geschirr» schreiben über die View mit Preis -----------------------------------
-- INSTEAD-OF-Trigger verteilen eine Zeile auf Stammtabelle und Preistabelle. Sie laufen mit den Rechten
-- der angemeldeten Person; RLS beider Tabellen gilt (nur Planer dürfen schreiben).

alter view public.geraet_mit_preis alter column id set default gen_random_uuid();
alter view public.service_artikel_mit_preis alter column id set default gen_random_uuid();
alter view public.service_artikel_mit_preis alter column aktiv set default true;

create or replace function public.geraet_mit_preis_schreiben()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if tg_op = 'DELETE' then
    delete from geraet where id = old.id;
    return old;
  elsif tg_op = 'INSERT' then
    insert into geraet (id, name, kapazitaet, anzahl_eigen, mietbar, leistung_kw)
    values (coalesce(new.id, gen_random_uuid()), new.name, new.kapazitaet, new.anzahl_eigen, coalesce(new.mietbar, false), new.leistung_kw)
    returning id into new.id;
  else
    update geraet set name = new.name, kapazitaet = new.kapazitaet, anzahl_eigen = new.anzahl_eigen,
                      mietbar = new.mietbar, leistung_kw = new.leistung_kw
    where id = old.id;
  end if;
  insert into preis_geraet (geraet_id, mietpreis_chf_tag) values (new.id, new.mietpreis_chf_tag)
  on conflict (geraet_id) do update set mietpreis_chf_tag = excluded.mietpreis_chf_tag;
  return new;
end $function$;

create trigger schreiben instead of insert or update or delete on public.geraet_mit_preis
for each row execute function public.geraet_mit_preis_schreiben();

create or replace function public.service_artikel_mit_preis_schreiben()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if tg_op = 'DELETE' then
    delete from service_artikel where id = old.id;
    return old;
  elsif tg_op = 'INSERT' then
    insert into service_artikel (id, name, art, anzahl_eigen, stueck_pro_korb, gewicht_g, aktiv)
    values (coalesce(new.id, gen_random_uuid()), new.name, new.art, new.anzahl_eigen, new.stueck_pro_korb, new.gewicht_g, coalesce(new.aktiv, true))
    returning id into new.id;
  else
    update service_artikel set name = new.name, art = new.art, anzahl_eigen = new.anzahl_eigen,
                               stueck_pro_korb = new.stueck_pro_korb, gewicht_g = new.gewicht_g, aktiv = new.aktiv
    where id = old.id;
  end if;
  insert into preis_service_artikel (service_artikel_id, mietpreis_chf) values (new.id, new.mietpreis_chf)
  on conflict (service_artikel_id) do update set mietpreis_chf = excluded.mietpreis_chf;
  return new;
end $function$;

create trigger schreiben instead of insert or update or delete on public.service_artikel_mit_preis
for each row execute function public.service_artikel_mit_preis_schreiben();

revoke execute on function public.geraet_mit_preis_schreiben(), public.service_artikel_mit_preis_schreiben() from public, anon;

-- 8. Kontrolle -------------------------------------------------------------------------------------------------

do $$
declare n int;
begin
  select count(*) into n
  from information_schema.columns
  where table_schema = 'public'
    and (table_name, column_name) in (('artikel','preis_chf'), ('artikel','preis_pro_einheit'), ('anlass','umsatz_netto_chf'),
                                      ('betrieb','faktor_vk'), ('geraet','mietpreis_chf_tag'), ('kategorie','wk_chf_pro_kg_schaetzung'),
                                      ('service_artikel','mietpreis_chf'));
  if n <> 0 then raise exception 'Noch % Preisspalten in allgemein lesbaren Tabellen', n; end if;
  if (select count(*) from public.preis_betrieb) <> (select count(*) from public.betrieb) then
    raise exception 'preis_betrieb unvollständig';
  end if;
end $$;
