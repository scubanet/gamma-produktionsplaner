-- Lagerproduktion ohne Anlass (Wunsch Dominik 11.12.2026): «Produkte einfach produzieren und ans Lager nehmen, ohne
-- Zuteilung zu einem Anlass». Bisher ging das nur über einen Behelf (Kleinanlass mit 1 Gast, z. B. «Lagerproduktion
-- Gemüsefond 600 l»), der auf Heute, im Einkauf und beim Packen auftauchte. Neu:
--
--  1. Tabelle lagerproduktion: Produkt (Komponente), Menge, Produktionstag, Bemerkung; abhaken mit Kürzel wie im Küchenpass.
--     Kein Anlass, keine Gäste, kein Einkauf, keine Packen-Zeile.
--  2. lagereinheit.lagerproduktion_id: welche Beutel aus welcher Lagerproduktion stammen.
--  3. View lagerproduktion_liste: Küchenpass «Lager» (Stand, Beutel im Lager, haltbar bis, Herleitung).
--  4. View etikett_vorschlag_lager und Funktion etiketten_erstellen_lager: Beutel-Etiketten wie bei den Kleinanlässen.
--     Die Beutel entstehen über produkt_einlagern (Charge ohne Saison, Welle und Anlass), dazu Koch und Herkunft.
--  5. tagesliste: Zeilen «Lagerproduktion» unter Produktion. Toleranz statt Warnung (Dominik 05.12.2026): eine offene
--     Lagerproduktion bleibt auf der Liste, bis sie abgehakt ist, und wird nie «überfällig».

-- 1. Tabelle ----------------------------------------------------------------------------------------------------------
create table public.lagerproduktion (
  id            uuid primary key default gen_random_uuid(),
  komponente_id uuid not null references public.komponente(id) on delete restrict,
  tag           date not null,
  menge         numeric(12,3) not null check (menge > 0),
  einheit       text not null check (einheit in ('kg', 'l', 'Stk')),
  bemerkung     text check (bemerkung is null or length(bemerkung) <= 200),
  zustaendig    text check (zustaendig is null or (trim(zustaendig) <> '' and length(zustaendig) <= 80)),
  erledigt_am   timestamptz,
  erledigt_von  uuid references auth.users(id) on delete set null,
  produziert_am date,
  kuerzel       text check (kuerzel is null or char_length(kuerzel) between 1 and 6),
  erstellt_am   timestamptz not null default now(),
  erstellt_von  uuid references auth.users(id) on delete set null default auth.uid(),
  geaendert_am  timestamptz not null default now(),
  geaendert_von uuid references auth.users(id) on delete set null default auth.uid()
);
comment on table public.lagerproduktion is 'Produktion ans Lager ohne Anlass: Produkt, Menge und Produktionstag. Erscheint auf Heute und im Küchenpass «Lager»; Beutel-Etiketten über etiketten_erstellen_lager.';
comment on column public.lagerproduktion.tag is 'Geplanter Produktionstag. Offen bleibt die Zeile auf Heute, bis sie abgehakt ist (nie überfällig).';
comment on column public.lagerproduktion.produziert_am is 'Tag des Abhakens (Zürich); Grundlage für «verbrauchen bis» der Beutel.';
create index on public.lagerproduktion (komponente_id);
create index on public.lagerproduktion (tag);
create index on public.lagerproduktion (erledigt_von);
create index on public.lagerproduktion (erstellt_von);
create index on public.lagerproduktion (geaendert_von);

-- Stempel: abhaken setzt Zeitpunkt, Person und Produktionstag; zurücknehmen leert sie. Beim Anlegen darf ein früherer
-- Zeitpunkt mitkommen (Übernahme schon produzierter Ware), aber keiner in der Zukunft.
create function public.lagerproduktion_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  heute date := (now() at time zone 'Europe/Zurich')::date;
begin
  new.geaendert_am := now();
  new.geaendert_von := auth.uid();
  new.zustaendig := nullif(trim(new.zustaendig), '');
  if tg_op = 'UPDATE' and new.komponente_id is distinct from old.komponente_id
     and exists (select 1 from lagereinheit e where e.lagerproduktion_id = old.id) then
    raise exception 'Für diese Lagerproduktion gibt es schon Beutel: das Produkt lässt sich nicht mehr ändern.' using errcode = '23514';
  end if;
  if new.erledigt_am is null then
    new.erledigt_von := null;
    new.produziert_am := null;
  elsif tg_op = 'INSERT' then
    new.erledigt_am := least(new.erledigt_am, now());
    new.erledigt_von := coalesce(new.erledigt_von, auth.uid());
    new.produziert_am := least(coalesce(new.produziert_am, (new.erledigt_am at time zone 'Europe/Zurich')::date), heute);
  elsif old.erledigt_am is null then
    new.erledigt_am := now();
    new.erledigt_von := auth.uid();
    new.produziert_am := heute;
  else
    new.erledigt_am := old.erledigt_am;
    new.erledigt_von := old.erledigt_von;
    -- Produktionstag nur auf einen früheren Tag korrigierbar.
    new.produziert_am := least(coalesce(new.produziert_am, old.produziert_am), old.produziert_am);
  end if;
  return new;
end;
$$;
revoke execute on function public.lagerproduktion_stempel() from public, anon, authenticated;

create trigger lagerproduktion_stempel before insert or update on public.lagerproduktion
  for each row execute function public.lagerproduktion_stempel();
-- Kürzel gross, leer beim Zurücknehmen (dieselbe Funktion wie im Küchenpass); «zz» läuft nach dem Stempel.
create trigger zz_kuerzel before insert or update on public.lagerproduktion
  for each row execute function public.haekchen_kuerzel();

-- Rechte: alle ausser «Scannen» erfassen und haken ab (jeder in der Küche darf ans Lager produzieren). Löschen nur,
-- solange keine Beutel daran hängen (Fremdschlüssel restrict) und nicht abgehakt.
alter table public.lagerproduktion enable row level security;
create policy lesen on public.lagerproduktion for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.lagerproduktion for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.lagerproduktion for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.lagerproduktion for delete to authenticated using (not (select public.ist_scannen()) and erledigt_am is null);
revoke all on public.lagerproduktion from anon;

-- 2. Herkunft der Beutel ------------------------------------------------------------------------------------------------
alter table public.lagereinheit add column lagerproduktion_id uuid references public.lagerproduktion(id) on delete restrict;
create index on public.lagereinheit (lagerproduktion_id);
comment on column public.lagereinheit.lagerproduktion_id is 'Lagerproduktion ohne Anlass, aus der der Beutel stammt (etiketten_erstellen_lager).';

-- 3. Liste für den Küchenpass «Lager» -----------------------------------------------------------------------------------
create view public.lagerproduktion_liste
with (security_invoker = true)
as
select lp.id, lp.komponente_id, lp.tag, lp.menge, lp.einheit, lp.bemerkung, lp.zustaendig, lp.erledigt_am, lp.produziert_am,
       lp.kuerzel, lp.erstellt_am,
       z.name as komponente,
       z.kategorie,
       z.status as zuteilung_status,
       z.haltbarkeit_tage,
       k.produkt_id,
       'P' || lpad(p.nr::text, 4, '0') as produkt_code,
       r.slug as rezept_slug,
       case when z.haltbarkeit_tage is not null then coalesce(lp.produziert_am, lp.tag) + z.haltbarkeit_tage end as haltbar_bis,
       coalesce(b.beutel, 0) as beutel,
       coalesce(b.beutel_im_lager, 0) as beutel_im_lager,
       coalesce(b.menge, 0) as menge_beutel,
       concat_ws('; ',
         'Lagerproduktion ohne Anlass, geplant auf ' || to_char(lp.tag, 'DD.MM.YYYY'),
         case when lp.produziert_am is not null then 'produziert am ' || to_char(lp.produziert_am, 'DD.MM.YYYY') end,
         case when z.haltbarkeit_tage is not null
              then 'haltbar bis = ' || case when lp.produziert_am is not null then 'Produktionstag' else 'geplanter Tag' end
                   || ' + ' || z.haltbarkeit_tage || ' Tage (Systemzuteilung)'
              else 'Haltbarkeit fehlt in der Systemzuteilung' end,
         case when k.produkt_id is null then 'kein Produkt: keine Etiketten möglich' end) as herleitung
from public.lagerproduktion lp
join public.komponente k on k.id = lp.komponente_id
join public.komponente_zuteilung z on z.id = lp.komponente_id
left join public.produkt p on p.id = k.produkt_id
left join public.rezept r on r.id = z.rezept_id
left join lateral (
  select count(*) filter (where e.zustand <> 'entsorgt')::int as beutel,
         count(*) filter (where e.zustand = 'im_lager')::int as beutel_im_lager,
         sum(e.menge) filter (where e.zustand <> 'entsorgt') as menge
  from public.lagereinheit e
  where e.lagerproduktion_id = lp.id
) b on true;
comment on view public.lagerproduktion_liste is 'Küchenpass «Lager»: Lagerproduktionen ohne Anlass mit Produkt, Haltbarkeit und Beuteln.';
grant select on public.lagerproduktion_liste to authenticated;

-- 4. Etiketten ----------------------------------------------------------------------------------------------------------
-- Gleiche Spalten wie etikett_vorschlag_anlass, damit der Dialog derselbe bleibt. Bedarf = Menge der Lagerproduktion.
create view public.etikett_vorschlag_lager
with (security_invoker = true)
as
with g as (
  select lp.id as lagerproduktion_id, lp.komponente_id, lp.einheit, lp.menge, r.beutel_g,
         case when lp.einheit in ('kg', 'l') and r.beutel_g is not null then ceil(lp.menge * 1000 / r.beutel_g)::int end as beutel
  from public.lagerproduktion lp
  join public.komponente k on k.id = lp.komponente_id
  left join public.rezept r on r.id = k.rezept_id
), da as (
  select e.lagerproduktion_id, e.einheit, count(*)::int as beutel, sum(e.menge) as menge
  from public.lagereinheit e
  where e.lagerproduktion_id is not null and e.zustand <> 'entsorgt'
  group by e.lagerproduktion_id, e.einheit
)
select g.lagerproduktion_id,
       g.komponente_id,
       g.einheit,
       round(g.menge, 3) as menge_lager,
       g.beutel_g,
       case when g.einheit in ('kg', 'l') then round(g.beutel_g / 1000, 3) end as menge_pro_beutel,
       g.beutel,
       g.einheit = 'l' as liter_annahme,
       case when k.produkt_id is null then 'kein Produkt'
            when g.einheit = 'Stk' then 'Stück: Anzahl von Hand'
            when k.rezept_id is null then 'kein Rezept'
            when g.beutel_g is null then 'Füllmenge pro Beutel fehlt'
            else 'gerechnet' end as status,
       coalesce(da.beutel, 0) as beutel_vorhanden,
       case when g.beutel is not null then greatest(g.beutel - coalesce(da.beutel, 0), 0) end as beutel_rest,
       coalesce(da.menge, 0) as menge_vorhanden,
       concat_ws('; ',
         case when g.beutel is not null
              then 'Menge der Lagerproduktion ' || trim_scale(round(g.menge, 3)) || ' ' || g.einheit || ' ÷ '
                   || trim_scale(round(g.beutel_g / 1000, 3)) || ' kg = ' || g.beutel || ' Beutel (aufgerundet)' end,
         case when g.einheit = 'l' and g.beutel is not null then 'Annahme: 1 l = 1 kg' end,
         case when g.einheit = 'Stk' then 'Stück lassen sich nicht in Beutel umrechnen' end,
         case when g.beutel_g is null and g.einheit <> 'Stk' and k.rezept_id is not null then 'Füllmenge pro Beutel am Rezept erfassen' end) as herleitung,
       'P' || lpad(p.nr::text, 4, '0') as produkt_code,
       p.name as produkt,
       p.kategorie,
       k.lager_tk as tk,
       case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end as lagerung,
       (select string_agg(ra.name, ', ' order by ra.reihenfolge) from public.regenerationsart ra where ra.code = any (k.regeneration)) as regeneration,
       'siehe Rezept'::text as allergene
from g
join public.komponente k on k.id = g.komponente_id
left join public.produkt p on p.id = k.produkt_id
left join da on da.lagerproduktion_id = g.lagerproduktion_id and da.einheit = g.einheit;
comment on view public.etikett_vorschlag_lager is 'Etiketten-Vorschlag für eine Lagerproduktion ohne Anlass (wie etikett_vorschlag_anlass).';
grant select on public.etikett_vorschlag_lager to authenticated;

-- Beutel anlegen: über produkt_einlagern (gleiche Prüfungen, Charge ohne Saison, Welle und Anlass), dazu Koch und Herkunft.
-- Noch nicht abgehakt: Etiketten anlegen hakt die Lagerproduktion ab (wer Etiketten druckt, hat produziert).
create function public.etiketten_erstellen_lager(
  p_lagerproduktion uuid, p_anzahl integer, p_menge numeric, p_einheit text, p_koch uuid default null,
  p_produziert_am date default null, p_verbrauchen_bis date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  lp lagerproduktion%rowtype;
  v jsonb;
  v_tag date;
begin
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung für Etiketten.' using errcode = '42501';
  end if;
  perform koch_pruefen(p_koch);
  select * into lp from lagerproduktion where id = p_lagerproduktion for update;
  if not found then
    raise exception 'Lagerproduktion nicht gefunden.' using errcode = 'P0002';
  end if;
  if lp.erledigt_am is null then
    update lagerproduktion set erledigt_am = now() where id = lp.id returning * into lp;
  end if;
  if p_produziert_am is not null and p_produziert_am > lp.produziert_am then
    raise exception 'Das Produktionsdatum lässt sich nur auf einen früheren Tag korrigieren (produziert am %).', to_char(lp.produziert_am, 'DD.MM.YYYY') using errcode = '23514';
  end if;
  v_tag := coalesce(p_produziert_am, lp.produziert_am);

  v := produkt_einlagern(lp.komponente_id, p_anzahl, p_menge, p_einheit, v_tag, p_verbrauchen_bis);
  update lagereinheit set koch_id = p_koch, lagerproduktion_id = lp.id
  where seriennummer in (select jsonb_array_elements_text(v -> 'seriennummern'));
  update lagerbewegung b set grund = 'Lagerproduktion ohne Anlass'
  from lagereinheit e
  where b.lagereinheit_id = e.id and b.art = 'eingang' and e.seriennummer in (select jsonb_array_elements_text(v -> 'seriennummern'));
  return v || jsonb_build_object('koch', (select name from koch where id = p_koch), 'lagerproduktion_id', lp.id);
end
$$;
comment on function public.etiketten_erstellen_lager(uuid, integer, numeric, text, uuid, date, date) is 'Beutel und Etiketten für eine Lagerproduktion ohne Anlass; hakt sie ab, falls noch offen.';
revoke execute on function public.etiketten_erstellen_lager(uuid, integer, numeric, text, uuid, date, date) from public, anon;
grant execute on function public.etiketten_erstellen_lager(uuid, integer, numeric, text, uuid, date, date) to authenticated;

-- 5. Heute ------------------------------------------------------------------------------------------------------------
-- Ergänzt die bestehende Funktion an zwei Stellen (wie Migration 20261205210000), Rückgabe bleibt gleich.
do $do$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  neu text;
begin
  neu := replace(d, $a$routinen as (
$a$, $a$lagerprod as (
  select lp.*, z.name as komponente, z.kategorie, z.rezept_id
  from lagerproduktion lp
  cross join t
  join komponente_zuteilung z on z.id = lp.komponente_id
  where lp.tag between t.tag and t.bis
     or (lp.erledigt_am is null and lp.tag < t.tag)
     or (lp.erledigt_am at time zone 'Europe/Zurich')::date between t.tag and t.bis
),
routinen as (
$a$);
  if neu = d then
    raise exception 'tagesliste: Stelle für die Lagerproduktion (CTE) nicht gefunden';
  end if;
  d := neu;
  neu := replace(d, $a$group by s.id, s.anlass, s.name, s.datum, s.anlass_id
)
select a.*$a$, $a$group by s.id, s.anlass, s.name, s.datum, s.anlass_id
union all
select 'lagerproduktion|' || x.id,
       'produktion', 1,
       x.komponente,
       concat_ws(' · ', menge_text(x.menge, x.einheit, null), 'ans Lager', x.bemerkung),
       x.zustaendig, hr.rolle, null::numeric, x.tag,
       case when x.erledigt_am is not null then 'erledigt' else 'offen' end,
       x.erledigt_am, 'lagerproduktion', null, null, x.komponente_id, null,
       '/kueche/?ansicht=lager',
       'Lagerproduktion ohne Anlass, geplant auf ' || to_char(x.tag, 'DD.MM.YYYY') || '; bleibt auf der Liste, bis sie abgehakt ist (nie überfällig); Etiketten im Küchenpass › Lager'
from lagerprod x
left join rezept_hauptrolle hr on hr.rezept_id = x.rezept_id
)
select a.*$a$);
  if neu = d then
    raise exception 'tagesliste: Stelle für die Lagerproduktion (Zeilen) nicht gefunden';
  end if;
  execute neu;
end
$do$;
