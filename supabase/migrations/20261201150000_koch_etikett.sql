-- Koch auf dem Beutel-Etikett (Wunsch Dominik, 01.12.2026).
--
--  1. Tabelle koch: Köchinnen und Köche, die Beutel etikettieren (Stammdaten). Kein Login nötig, auch Freelancer.
--  2. lagereinheit.koch_id: wer den Beutel produziert hat; pro Beutel, weil an einem Tag zwei Köche Beutel derselben Charge
--     anlegen können.
--  3. etikett_beutel: Spalte koch am Ende angehängt.
--  4. etiketten_erstellen_koch und etiketten_erstellen_anlass_koch: rufen die bestehenden Funktionen auf (unverändert) und
--     setzen danach den Koch auf die neuen Beutel. Ein Koch ist Pflicht, sobald mindestens ein aktiver Koch erfasst ist.

-- 1. Köche ---------------------------------------------------------------------------------------------------------
create table public.koch (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (trim(name) <> '' and length(name) <= 40),
  kuerzel     text check (kuerzel is null or (trim(kuerzel) <> '' and length(kuerzel) <= 6)),
  aktiv       boolean not null default true,
  bemerkung   text,
  erstellt_am timestamptz not null default now()
);
comment on table public.koch is 'Köchinnen und Köche, die in der Küche Beutel etikettieren (auch Freelancer, ohne Login). Der Name steht auf dem Beutel-Etikett.';
comment on column public.koch.name is 'So, wie er auf dem Etikett stehen soll (höchstens 40 Zeichen), z.B. «M. Muster».';

alter table public.koch enable row level security;
-- Lesen alle Stufen (der Name steht auf dem Etikett, etikett_beutel liest ihn); schreiben nur Admin und Benutzer.
create policy lesen on public.koch for select to authenticated using (true);
create policy anlegen on public.koch for insert to authenticated with check ((select public.ist_planer()));
create policy aendern on public.koch for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()));
create policy loeschen on public.koch for delete to authenticated using ((select public.ist_planer()));
revoke all on public.koch from anon;

-- 2. Koch am Beutel ------------------------------------------------------------------------------------------------
alter table public.lagereinheit add column koch_id uuid references public.koch(id) on delete restrict;
create index on public.lagereinheit (koch_id);
comment on column public.lagereinheit.koch_id is 'Wer den Beutel produziert hat (beim Anlegen der Etiketten gewählt). Leer bei Beuteln vor dem 01.12.2026 oder ohne erfasste Köche.';

-- 3. Etikett -------------------------------------------------------------------------------------------------------
create or replace view public.etikett_beutel with (security_invoker = true) as
select e.id as lagereinheit_id, e.seriennummer, e.laufnummer, e.menge, e.einheit, e.zustand,
       (select count(*)::int from lagereinheit x where x.charge_id = c.id) as beutel_in_charge,
       c.id as charge_id, c.produziert_am, c.verbrauchen_bis, c.datum_annahme,
       p.id as produkt_id, p.nr as produkt_nr, 'P' || lpad(p.nr::text, 4, '0') as produkt_code, p.name as produkt, p.kategorie,
       k.lager_tk as tk,
       case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end as lagerung,
       (select string_agg(ra.name, ', ' order by ra.reihenfolge)
        from regenerationsart ra where ra.code = any (k.regeneration)) as regeneration,
       'siehe Rezept'::text as allergene,
       'https://gamma.atoll-os.com/e/?p=' || p.nr || '&s=' || e.seriennummer as qr_text,
       ko.name as koch
from lagereinheit e
join charge c on c.id = e.charge_id
join produkt p on p.id = c.produkt_id
join komponente k on k.id = c.komponente_id
left join koch ko on ko.id = e.koch_id;
comment on view public.etikett_beutel is 'Alle Felder des Beutel-Etiketts pro Lagereinheit, mit Koch. Web-Vorschau und (ab Etappe 3) ZPL lesen daraus. Ohne Anlass und Menülinie.';

-- 4. Anlegen mit Koch ----------------------------------------------------------------------------------------------
-- Einzige Prüfung des Kochs; beide Wrapper rufen sie.
create function public.koch_pruefen(p_koch uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_koch is null then
    if exists (select 1 from koch where aktiv) then
      raise exception 'Bitte den Koch wählen.' using errcode = '23514';
    end if;
    return;
  end if;
  if not exists (select 1 from koch where id = p_koch and aktiv) then
    raise exception 'Diesen Koch gibt es nicht oder er ist nicht aktiv.' using errcode = '23514';
  end if;
end
$$;
revoke execute on function public.koch_pruefen(uuid) from public, anon, authenticated;

create function public.etiketten_erstellen_koch(p_saison uuid, p_komponente uuid, p_welle integer, p_anzahl integer, p_menge numeric,
                                                p_einheit text, p_koch uuid default null,
                                                p_produziert_am date default null, p_verbrauchen_bis date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  perform koch_pruefen(p_koch);
  v := etiketten_erstellen(p_saison, p_komponente, p_welle, p_anzahl, p_menge, p_einheit, p_produziert_am, p_verbrauchen_bis);
  update lagereinheit set koch_id = p_koch
  where seriennummer in (select jsonb_array_elements_text(v -> 'seriennummern'));
  return v || jsonb_build_object('koch', (select name from koch where id = p_koch));
end
$$;
comment on function public.etiketten_erstellen_koch(uuid, uuid, integer, integer, numeric, text, uuid, date, date) is 'Wie etiketten_erstellen (Wellen), dazu der Koch auf jedem neuen Beutel.';
revoke execute on function public.etiketten_erstellen_koch(uuid, uuid, integer, integer, numeric, text, uuid, date, date) from public, anon;
grant execute on function public.etiketten_erstellen_koch(uuid, uuid, integer, integer, numeric, text, uuid, date, date) to authenticated;

create function public.etiketten_erstellen_anlass_koch(p_anlass uuid, p_komponente uuid, p_anzahl integer, p_menge numeric, p_einheit text,
                                                       p_koch uuid default null,
                                                       p_produziert_am date default null, p_verbrauchen_bis date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  perform koch_pruefen(p_koch);
  v := etiketten_erstellen_anlass(p_anlass, p_komponente, p_anzahl, p_menge, p_einheit, p_produziert_am, p_verbrauchen_bis);
  update lagereinheit set koch_id = p_koch
  where seriennummer in (select jsonb_array_elements_text(v -> 'seriennummern'));
  return v || jsonb_build_object('koch', (select name from koch where id = p_koch));
end
$$;
comment on function public.etiketten_erstellen_anlass_koch(uuid, uuid, integer, numeric, text, uuid, date, date) is 'Wie etiketten_erstellen_anlass (Kleinanlass), dazu der Koch auf jedem neuen Beutel.';
revoke execute on function public.etiketten_erstellen_anlass_koch(uuid, uuid, integer, numeric, text, uuid, date, date) from public, anon;
grant execute on function public.etiketten_erstellen_anlass_koch(uuid, uuid, integer, numeric, text, uuid, date, date) to authenticated;
