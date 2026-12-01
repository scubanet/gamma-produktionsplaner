-- Kleinanlässe: Produktion pro Anlass statt in Wellen (Spezifikation docs/spezifikation-kleinanlaesse.md, 01.12.2026).
-- Entscheide Dominik (01.12.2026): Kleinanlässe fliessen nicht in die Wellenplanung ein; sie bekommen einen eigenen Platz
-- im Küchenpass («Produktion pro Anlass»), keine eigene Welle und keine eigene Saison. Einkauf, Packliste, Scannen und
-- Aufwand pro Anlass sind vorerst nicht im Umfang.
--
--  1. anlass.produktion: «wellen» (Saison) oder «anlass» (Kleinanlass). Ein Kleinanlass hat keine Saison.
--     Abweichung von der Spezifikation (Abschnitt 1): statt jede Saison-View einzeln zu filtern, darf ein Kleinanlass keine
--     Saison haben (Check). Damit bleibt er in allen Wellen-, Einkaufs-, Pack- und Lager-Views der Saison aussen vor, die alle
--     über anlass.saison_id laufen. Geprüft vor der Migration: Saison Winter 2026/27 ohne «Leidessen Roffi» = 11 Services,
--     82 Komponenten mit Welle, 2 Wellen im Vorschlag (die Kontrollwerte der Spezifikation).
--  2. produktion_aufgabe_anlass: Abhaken pro Anlass und Komponente, Stempel und Rechte wie produktion_aufgabe.
--  3. produktion_checkliste_anlass: Küchenpass «Kleinanlässe».
--  4. Etiketten: charge.anlass_id, etikett_vorschlag_anlass, etiketten_erstellen_anlass, etikett_beutel um den Anlass ergänzt.

-- 1. Kennzeichen am Anlass -----------------------------------------------------------------------------------------
alter table public.anlass add column produktion text not null default 'wellen'
  constraint anlass_produktion_check check (produktion in ('wellen', 'anlass'));
alter table public.anlass add constraint anlass_kleinanlass_ohne_saison check (produktion = 'wellen' or saison_id is null);
comment on column public.anlass.produktion is 'wellen = Produktion in den Wellen der Saison; anlass = Kleinanlass, produziert für sich kurz vor dem Anlass (Küchenpass «Kleinanlässe»). Ein Kleinanlass hat keine Saison.';

-- 2. Checkliste pro Anlass -------------------------------------------------------------------------------------------
create table public.produktion_aufgabe_anlass (
  anlass_id     uuid not null references public.anlass(id) on delete cascade,
  komponente_id uuid not null references public.komponente(id) on delete cascade,
  zustaendig    text check (zustaendig is null or (trim(zustaendig) <> '' and length(zustaendig) <= 80)),
  erledigt_am   timestamptz,
  erledigt_von  uuid references auth.users(id) on delete set null,
  produziert_am date,
  geaendert_am  timestamptz not null default now(),
  geaendert_von uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (anlass_id, komponente_id)
);
comment on table public.produktion_aufgabe_anlass is 'Checkliste der Kleinanlässe: zuständige Person und Erledigt-Status pro Anlass und Komponente (wie produktion_aufgabe für die Wellen).';
create index on public.produktion_aufgabe_anlass (komponente_id);
create index on public.produktion_aufgabe_anlass (erledigt_von);
create index on public.produktion_aufgabe_anlass (geaendert_von);

-- «Zuständig» gehört zur Planung; Anlass und Komponente einer Zeile lassen sich für «Küche» nicht ändern (wie Migration 43).
create function public.produktion_aufgabe_anlass_kueche()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if ist_kueche() then
    if tg_op = 'INSERT' then
      new.zustaendig := null;
    else
      if (new.anlass_id, new.komponente_id) is distinct from (old.anlass_id, old.komponente_id) then
        raise exception 'Anlass und Komponente einer Aufgabe lassen sich nicht ändern.' using errcode = '42501';
      end if;
      new.zustaendig := old.zustaendig;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.produktion_aufgabe_anlass_kueche() from public, anon, authenticated;

-- Trigger feuern in der Reihenfolge ihrer Namen: zuerst «kueche», dann der Stempel (dieselbe Funktion wie bei den Wellen).
create trigger produktion_aufgabe_anlass_kueche
  before insert or update on public.produktion_aufgabe_anlass
  for each row execute function public.produktion_aufgabe_anlass_kueche();
create trigger produktion_aufgabe_anlass_stempel
  before insert or update on public.produktion_aufgabe_anlass
  for each row execute function public.produktion_aufgabe_stempel();

-- Rechte wie produktion_aufgabe heute: lesen, anlegen und ändern alle ausser «Scannen», löschen nur die Planung.
alter table public.produktion_aufgabe_anlass enable row level security;
create policy lesen on public.produktion_aufgabe_anlass for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.produktion_aufgabe_anlass for insert to authenticated with check (not (select public.ist_scannen()));
create policy aendern on public.produktion_aufgabe_anlass for update to authenticated using (not (select public.ist_scannen())) with check (not (select public.ist_scannen()));
create policy loeschen on public.produktion_aufgabe_anlass for delete to authenticated using ((select public.ist_planer()));
revoke all on public.produktion_aufgabe_anlass from anon;

-- 3. View für den Küchenpass ----------------------------------------------------------------------------------------
-- Eine Zeile pro Kleinanlass, Komponente und Einheit (bestätigt oder durchgeführt). Produktionstag = frühestes
-- Service-Datum minus Vorlauf; ohne Service-Datum leer. Haltbar bis = Produktionstag (abgehakt: Tag des Abhakens) plus
-- Haltbarkeit aus der Systemzuteilung.
create view public.produktion_checkliste_anlass
with (security_invoker = true) as
with anl as (
  select a.id, a.nummer, a.name, a.ort, a.gaeste, a.bemerkung, a.vorlauf_tage,
         (select min(s.datum) from service s where s.anlass_id = a.id) as erster_service,
         (select count(*) from service s where s.anlass_id = a.id and s.datum is null)::integer as services_ohne_datum
  from anlass a
  where a.produktion = 'anlass' and a.status in ('bestaetigt', 'durchgefuehrt')
)
select
  n.id as anlass_id,
  n.nummer as anlass_nummer,
  n.name as anlass,
  n.erster_service as anlass_datum,
  n.services_ohne_datum,
  n.erster_service - n.vorlauf_tage as produktion_am,
  p.kategorie,
  p.komponente_id,
  p.komponente,
  round(p.menge_total, 3) as menge,
  p.einheit_total,
  p.zeilen_ohne_menge::integer as zeilen_ohne_menge,
  case
    when p.status = 'Zukauf' then 'zukauf'
    when z.nur_vor_ort then 'vor_ort'
    when p.status = 'offen' then 'offen'
    else 'ok'
  end as art,
  z.haltbarkeit_tage,
  z.rezept_id,
  t.zustaendig,
  t.erledigt_am,
  t.erledigt_von,
  case when t.erledigt_am is not null then coalesce(t.produziert_am, (t.erledigt_am at time zone 'Europe/Zurich')::date) end as produziert_am,
  coalesce(case when t.erledigt_am is not null then coalesce(t.produziert_am, (t.erledigt_am at time zone 'Europe/Zurich')::date) end,
           n.erster_service - n.vorlauf_tage) + z.haltbarkeit_tage as haltbar_bis,
  case
    when t.erledigt_am is not null then 'produziert'
    when n.erster_service is null then null
    else 'geplant'
  end as haltbar_grundlage
from anl n
join produktionsliste_anlass p on p.anlass_id = n.id
join komponente_zuteilung z on z.id = p.komponente_id
left join produktion_aufgabe_anlass t on t.anlass_id = n.id and t.komponente_id = p.komponente_id;
comment on view public.produktion_checkliste_anlass is 'Küchenpass «Kleinanlässe»: pro Kleinanlass (bestätigt oder durchgeführt) jede Komponente mit Menge, Produktionstag (erster Service minus Vorlauf), Haltbarkeit und Erledigt-Status. art: offen, ok, zukauf, vor_ort.';

-- 4. Etiketten ----------------------------------------------------------------------------------------------------
alter table public.charge add column anlass_id uuid references public.anlass(id) on delete restrict;
create index on public.charge (anlass_id);
alter table public.charge add constraint charge_anlass_ohne_welle check (anlass_id is null or (saison_id is null and welle_nr is null));
alter table public.charge drop constraint charge_komponente_id_saison_id_welle_nr_produziert_am_key;
alter table public.charge add constraint charge_herkunft_key unique nulls not distinct (komponente_id, saison_id, welle_nr, anlass_id, produziert_am);
comment on column public.charge.anlass_id is 'Herkunft Kleinanlass (Küchenpass «Kleinanlässe»); sonst Saison und Welle.';

-- Vorschlag Anzahl Beutel pro Kleinanlass: Menge des Anlasses ÷ Füllmenge pro Beutel des Rezepts, aufgerundet.
-- Gleiche Spalten wie etikett_vorschlag, damit der Dialog beide gleich liest.
create view public.etikett_vorschlag_anlass
with (security_invoker = true) as
with g as (
  select p.anlass_id, p.komponente_id, p.einheit_total, p.menge_total, p.zeilen_ohne_menge, r.beutel_g,
         case when p.einheit_total in ('kg', 'l') and p.menge_total is not null and r.beutel_g is not null
              then ceil(p.menge_total * 1000 / r.beutel_g)::integer end as beutel
  from produktionsliste_anlass p
  join anlass a on a.id = p.anlass_id and a.produktion = 'anlass'
  join komponente k on k.id = p.komponente_id
  left join rezept r on r.id = k.rezept_id
), da as (
  select c.anlass_id, c.komponente_id, e.einheit, count(*)::integer as beutel, sum(e.menge) as menge
  from charge c join lagereinheit e on e.charge_id = c.id
  where c.anlass_id is not null and e.zustand <> 'entsorgt'
  group by c.anlass_id, c.komponente_id, e.einheit
)
select
  g.anlass_id,
  g.komponente_id,
  g.einheit_total as einheit,
  round(g.menge_total, 3) as menge_anlass,
  g.beutel_g,
  case when g.einheit_total in ('kg', 'l') then round(g.beutel_g / 1000, 3) end as menge_pro_beutel,
  g.beutel,
  g.einheit_total = 'l' as liter_annahme,
  case
    when k.produkt_id is null then 'kein Produkt'
    when k.rezept_id is null then 'kein Rezept'
    when g.zeilen_ohne_menge > 0 then 'Menge fehlt'
    when g.einheit_total = 'Stk' then 'Stück: Anzahl von Hand'
    when g.beutel_g is null then 'Füllmenge pro Beutel fehlt'
    else 'gerechnet'
  end as status,
  coalesce(da.beutel, 0) as beutel_vorhanden,
  case when g.beutel is not null then greatest(g.beutel - coalesce(da.beutel, 0), 0) end as beutel_rest,
  coalesce(da.menge, 0) as menge_vorhanden,
  concat_ws('; ',
    case when g.beutel is not null then 'Bedarf des Anlasses ' || trim_scale(round(g.menge_total, 3))::text || ' ' || g.einheit_total
         || ' ÷ ' || trim_scale(round(g.beutel_g / 1000, 3))::text || ' kg = ' || g.beutel || ' Beutel (aufgerundet)' end,
    case when g.einheit_total = 'l' and g.beutel is not null then 'Annahme: 1 l = 1 kg' end,
    case when g.einheit_total = 'Stk' then 'Stück lassen sich nicht in Beutel umrechnen' end,
    case when g.beutel_g is null and g.einheit_total <> 'Stk' and k.rezept_id is not null then 'Füllmenge pro Beutel am Rezept erfassen' end
  ) as herleitung,
  'P' || lpad(p.nr::text, 4, '0') as produkt_code,
  p.name as produkt,
  p.kategorie,
  k.lager_tk as tk,
  case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end as lagerung,
  (select string_agg(ra.name, ', ' order by ra.reihenfolge) from regenerationsart ra where ra.code = any (k.regeneration)) as regeneration,
  'siehe Rezept'::text as allergene
from g
join komponente k on k.id = g.komponente_id
left join produkt p on p.id = k.produkt_id
left join da on da.anlass_id = g.anlass_id and da.komponente_id = g.komponente_id and da.einheit = g.einheit_total;
comment on view public.etikett_vorschlag_anlass is 'Vorschlag Beutel-Etiketten pro Kleinanlass und Komponente: Menge ÷ Füllmenge pro Beutel, abzüglich schon etikettierter Beutel.';

-- Etiketten für eine abgehakte Zeile eines Kleinanlasses. Gleiche Prüfungen und Rechte wie etiketten_erstellen.
create function public.etiketten_erstellen_anlass(p_anlass uuid, p_komponente uuid, p_anzahl integer, p_menge numeric, p_einheit text,
                                                  p_produziert_am date default null, p_verbrauchen_bis date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_benutzer uuid := auth.uid();
  v_aufgabe produktion_aufgabe_anlass%rowtype;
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
  if p_anzahl is null or p_anzahl < 1 or p_anzahl > 500 then
    raise exception 'Anzahl Beutel: eine ganze Zahl von 1 bis 500.' using errcode = '22023';
  end if;
  if p_menge is null or p_menge <= 0 then
    raise exception 'Menge pro Beutel: eine Zahl über 0.' using errcode = '22023';
  end if;
  if p_einheit is null or p_einheit not in ('kg', 'l', 'Stk') then
    raise exception 'Einheit: kg, l oder Stk.' using errcode = '22023';
  end if;

  select * into v_aufgabe from produktion_aufgabe_anlass a
  where a.anlass_id = p_anlass and a.komponente_id = p_komponente
  for update;
  if not found or v_aufgabe.erledigt_am is null then
    raise exception 'Etiketten gibt es erst, wenn die Zeile im Küchenpass abgehakt ist.' using errcode = '23514';
  end if;

  select k.produkt_id, z.haltbarkeit_tage into v_produkt, v_tage
  from komponente k join komponente_zuteilung z on z.id = k.id
  where k.id = p_komponente;
  if v_produkt is null then
    raise exception 'Diese Komponente ist noch keinem Produkt zugeordnet.' using errcode = '23514';
  end if;

  v_produziert := coalesce(v_aufgabe.produziert_am, (v_aufgabe.erledigt_am at time zone 'Europe/Zurich')::date);
  if p_produziert_am is not null and p_produziert_am <> v_produziert then
    if p_produziert_am > v_produziert then
      raise exception 'Das Produktionsdatum lässt sich nur auf einen früheren Tag korrigieren.' using errcode = '23514';
    end if;
    v_produziert := p_produziert_am;
    v_annahme := true;
  end if;

  select c.id, c.verbrauchen_bis into v_charge, v_charge_bis from charge c
  where c.komponente_id = p_komponente and c.anlass_id = p_anlass and c.produziert_am = v_produziert;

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
    insert into charge (produkt_id, komponente_id, anlass_id, produziert_am, haltbarkeit_tage, verbrauchen_bis, datum_annahme, erstellt_von)
    values (v_produkt, p_komponente, p_anlass, v_produziert, v_tage, v_bis, v_annahme, v_benutzer)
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
    insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit)
    values (v_charge, v_serie, v_start + i, p_menge, p_einheit)
    returning id into v_einheit;
    insert into lagerbewegung (lagereinheit_id, art, benutzer) values (v_einheit, 'eingang', v_benutzer);
    insert into druckauftrag (lagereinheit_id, erstellt_von) values (v_einheit, v_benutzer);
    v_serien := v_serien || v_serie;
  end loop;

  return jsonb_build_object('charge_id', v_charge, 'anzahl', p_anzahl, 'produziert_am', v_produziert,
                            'verbrauchen_bis', v_bis, 'seriennummern', to_jsonb(v_serien));
end
$$;
comment on function public.etiketten_erstellen_anlass(uuid, uuid, integer, numeric, text, date, date) is 'Charge und Beutel für eine abgehakte Zeile eines Kleinanlasses anlegen (wie etiketten_erstellen für die Wellen).';
revoke execute on function public.etiketten_erstellen_anlass(uuid, uuid, integer, numeric, text, date, date) from public, anon;
grant execute on function public.etiketten_erstellen_anlass(uuid, uuid, integer, numeric, text, date, date) to authenticated;
