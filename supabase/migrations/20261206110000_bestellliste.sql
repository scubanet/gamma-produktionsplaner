-- Bestellen im Planer (Entscheid Dominik 06.12.2026: «Im Planer (Web, auch iPhone)», statt die BestellApp umzubauen).
--
-- Ablauf: Jeder in der Küche setzt Produkte auf die Bestellliste (auch der gemeinsame Küchen-Account, mit Kürzel).
-- Am Ende des Tages bestellt Dominik oder der Souschef pro Lieferant (meist im Webshop: Saviva, Keller, Bianchi,
-- Chefstore) und markiert «bestellt». Verfolgt wird nur bis «bestellt»; die Warenannahme macht nicht die Küche.
-- Bestellen dürfen Admins (Dominik, Philip) und freigeschaltete Personen (Tabelle app_besteller, z. B. Souschef Finn,
-- gepflegt von Admins auf der Seite Benutzer). Bewusst nicht die Stufe «Planer»: der gemeinsame Küchen-Account hat
-- diese Stufe und soll nur auflisten, nicht bestellen (Dominik 06.12.2026).
-- Rein additiv.

-- 1. Lieferant: Bestellweg und Link zum Shop -----------------------------------------------------------------------
alter table public.lieferant
  add column bestellweg text check (bestellweg in ('webshop', 'app', 'mail', 'telefon', 'andere')),
  add column shop_url text check (shop_url is null or shop_url ~ '^https://[^\s]+$');
comment on column public.lieferant.bestellweg is 'Wie GAMMA bei diesem Lieferanten bestellt: webshop, app, mail, telefon, andere. Leer = noch nicht erfasst.';
comment on column public.lieferant.shop_url is 'Link zum Webshop (nur https). Die Seite Bestellen zeigt «Shop öffnen».';

-- 2. Wer bestellen darf ---------------------------------------------------------------------------------------------
create table public.app_besteller (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  erstellt_am timestamptz not null default now()
);
comment on table public.app_besteller is 'Zugänge ohne Admin-Stufe, die Bestellungen auslösen dürfen (bestellt markieren). Admins dürfen immer. Pflege nur durch Admins.';
alter table public.app_besteller enable row level security;
create policy lesen on public.app_besteller for select to authenticated
  using (user_id = (select auth.uid()) or (select ist_admin()));
create policy anlegen on public.app_besteller for insert to authenticated with check ((select ist_admin()));
create policy loeschen on public.app_besteller for delete to authenticated using ((select ist_admin()));
revoke all on public.app_besteller from anon;

create function public.darf_bestellen()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select ist_admin() or exists (select 1 from app_besteller where user_id = (select auth.uid()));
$$;
comment on function public.darf_bestellen() is 'Darf der angemeldete Zugang bestellen (Bestellung auslösen)? Auflisten dürfen alle ausser «Scannen».';
revoke execute on function public.darf_bestellen() from public, anon;
grant execute on function public.darf_bestellen() to authenticated;

-- 3. Bestellung (ein Lieferant, ein Zeitpunkt) ------------------------------------------------------------------------
create table public.bestellung (
  id           uuid primary key default gen_random_uuid(),
  lieferant_id uuid references public.lieferant(id) on delete set null,
  lieferant    text not null,            -- Name beim Bestellen festgehalten
  bestellweg   text,
  bestellt_am  timestamptz not null default now(),
  bestellt_von uuid default auth.uid() references auth.users(id) on delete set null,
  bemerkung    text check (bemerkung is null or length(bemerkung) <= 500),
  zurueckgenommen_am timestamptz          -- verklickt: zurückgenommen, Positionen wieder offen
);
comment on table public.bestellung is 'Ausgelöste Bestellung bei einem Lieferanten. Entsteht nur über bestellen(); Status endet bei «bestellt».';
create index bestellung_lieferant_idx on public.bestellung (lieferant_id);
create index bestellung_bestellt_von_idx on public.bestellung (bestellt_von);
create index bestellung_bestellt_am_idx on public.bestellung (bestellt_am desc);
alter table public.bestellung enable row level security;
create policy lesen on public.bestellung for select to authenticated using (not (select ist_scannen()));
revoke all on public.bestellung from anon;
revoke insert, update, delete on public.bestellung from authenticated;

-- 4. Position auf der Bestellliste --------------------------------------------------------------------------------------
create table public.bestell_position (
  id            uuid primary key default gen_random_uuid(),
  artikel_id    uuid references public.artikel(id) on delete set null,
  bezeichnung   text not null check (length(btrim(bezeichnung)) between 1 and 200),
  artikelnummer text check (artikelnummer is null or length(artikelnummer) <= 40),
  menge         numeric(12, 3) check (menge is null or menge > 0),
  einheit       text check (einheit is null or length(einheit) <= 20),
  lieferant_id  uuid references public.lieferant(id) on delete set null,
  bemerkung     text check (bemerkung is null or length(bemerkung) <= 300),
  kuerzel       text check (kuerzel is null or length(kuerzel) <= 6),
  erfasst_von   uuid default auth.uid() references auth.users(id) on delete set null,
  erfasst_am    timestamptz not null default now(),
  bestellung_id uuid references public.bestellung(id) on delete set null
);
comment on table public.bestell_position is 'Produkt auf der Bestellliste. Offen, solange bestellung_id leer ist. Aus dem Katalog (artikel_id) oder frei eingetippt.';
comment on column public.bestell_position.menge is 'Leer = Menge noch offen ([Menge]); wird beim Bestellen geklärt.';
comment on column public.bestell_position.kuerzel is 'Kürzel der Person am gemeinsamen Küchen-Account.';
create index bestell_position_artikel_idx on public.bestell_position (artikel_id);
create index bestell_position_lieferant_idx on public.bestell_position (lieferant_id);
create index bestell_position_erfasst_von_idx on public.bestell_position (erfasst_von);
create index bestell_position_bestellung_idx on public.bestell_position (bestellung_id);
create index bestell_position_offen_idx on public.bestell_position (erfasst_am) where bestellung_id is null;

-- Text bereinigen; bestellung_id und erfasst_von nur über bestellen() / bestellung_zuruecknehmen() ändern.
create function public.bestell_position_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.bezeichnung := btrim(new.bezeichnung);
  new.artikelnummer := nullif(btrim(coalesce(new.artikelnummer, '')), '');
  new.einheit := nullif(btrim(coalesce(new.einheit, '')), '');
  new.bemerkung := nullif(btrim(coalesce(new.bemerkung, '')), '');
  new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  if tg_op = 'INSERT' then
    if new.bestellung_id is not null and current_setting('gamma.bestellen', true) is distinct from 'ja' then
      raise exception 'Neue Positionen sind immer offen.';
    end if;
  else
    new.erfasst_von := old.erfasst_von;
    new.erfasst_am := old.erfasst_am;
    if new.bestellung_id is distinct from old.bestellung_id and current_setting('gamma.bestellen', true) is distinct from 'ja' then
      raise exception 'Bestellt markieren nur über «Bestellt».';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.bestell_position_stempel() from public, anon, authenticated;
create trigger stempel before insert or update on public.bestell_position
  for each row execute function public.bestell_position_stempel();

alter table public.bestell_position enable row level security;
create policy lesen on public.bestell_position for select to authenticated using (not (select ist_scannen()));
create policy anlegen on public.bestell_position for insert to authenticated
  with check (not (select ist_scannen()) and erfasst_von = (select auth.uid()) and bestellung_id is null);
-- Offene Positionen: ändern und löschen darf, wer sie erfasst hat, und wer bestellen darf.
create policy aendern on public.bestell_position for update to authenticated
  using (bestellung_id is null and (erfasst_von = (select auth.uid()) or (select darf_bestellen())))
  with check (not (select ist_scannen()));
create policy loeschen on public.bestell_position for delete to authenticated
  using (bestellung_id is null and (erfasst_von = (select auth.uid()) or (select darf_bestellen())));
revoke all on public.bestell_position from anon;

-- 5. Bestellen und zurücknehmen ------------------------------------------------------------------------------------------
-- Offene Positionen eines Lieferanten (p_lieferant null = Positionen ohne Lieferant) als bestellt markieren.
-- p_positionen: genau diese Positionen (müssen offen sein und zum Lieferanten passen). Gibt die Bestellung zurück.
create function public.bestellen(p_lieferant uuid, p_positionen uuid[], p_bemerkung text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_name text;
  v_weg text;
  v_anzahl int;
begin
  if not darf_bestellen() then
    raise exception 'Bestellen dürfen nur Admins und freigeschaltete Personen (Seite Benutzer).' using errcode = '42501';
  end if;
  if p_positionen is null or cardinality(p_positionen) = 0 then
    raise exception 'Keine Positionen gewählt.';
  end if;
  select count(*) into v_anzahl
  from bestell_position
  where id = any (p_positionen) and bestellung_id is null and lieferant_id is not distinct from p_lieferant;
  if v_anzahl <> cardinality(p_positionen) then
    raise exception 'Die Liste hat sich inzwischen geändert. Seite neu laden.';
  end if;
  if p_lieferant is null then
    v_name := '[Lieferant]';
  else
    select name, bestellweg into v_name, v_weg from lieferant where id = p_lieferant;
  end if;
  insert into bestellung (lieferant_id, lieferant, bestellweg, bemerkung, bestellt_von)
  values (p_lieferant, coalesce(v_name, '[Lieferant]'), v_weg, nullif(btrim(coalesce(p_bemerkung, '')), ''), auth.uid())
  returning id into v_id;
  perform set_config('gamma.bestellen', 'ja', true);
  update bestell_position set bestellung_id = v_id where id = any (p_positionen);
  perform set_config('gamma.bestellen', '', true);
  return v_id;
end;
$$;
comment on function public.bestellen(uuid, uuid[], text) is 'Markiert offene Positionen eines Lieferanten als bestellt (neue Zeile in bestellung). Nur für app_besteller.';
revoke execute on function public.bestellen(uuid, uuid[], text) from public, anon;
grant execute on function public.bestellen(uuid, uuid[], text) to authenticated;

-- Verklickt: Bestellung vom selben Tag zurücknehmen, die Positionen stehen wieder offen auf der Liste.
-- Die Bestellung bleibt mit zurueckgenommen_am stehen (nachvollziehbar, kein Löschen).
create function public.bestellung_zuruecknehmen(p_bestellung uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not darf_bestellen() then
    raise exception 'Zurücknehmen dürfen nur Admins und freigeschaltete Personen (Seite Benutzer).' using errcode = '42501';
  end if;
  if not exists (
    select 1 from bestellung
    where id = p_bestellung and zurueckgenommen_am is null and (bestellt_am at time zone 'Europe/Zurich')::date = (now() at time zone 'Europe/Zurich')::date
  ) then
    raise exception 'Nur Bestellungen von heute lassen sich zurücknehmen.';
  end if;
  perform set_config('gamma.bestellen', 'ja', true);
  update bestell_position set bestellung_id = null where bestellung_id = p_bestellung;
  perform set_config('gamma.bestellen', '', true);
  update bestellung set zurueckgenommen_am = now() where id = p_bestellung;
end;
$$;
comment on function public.bestellung_zuruecknehmen(uuid) is 'Nimmt eine Bestellung von heute zurück; ihre Positionen stehen wieder offen auf der Bestellliste.';
revoke execute on function public.bestellung_zuruecknehmen(uuid) from public, anon;
grant execute on function public.bestellung_zuruecknehmen(uuid) to authenticated;

-- Namen für «erfasst von» und «bestellt von», ohne E-Mail-Adressen (wie aufgabe_personen).
create function public.bestell_personen()
returns table (id uuid, name text, darf_bestellen boolean)
language sql
stable
security definer
set search_path = public
as $$
  select u.id,
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'name'), ''), split_part(u.email, '@', 1)) as name,
         exists (select 1 from app_besteller b where b.user_id = u.id) or exists (select 1 from app_admin a where a.user_id = u.id)
  from auth.users u
  where (select auth.uid()) is not null and not (select ist_scannen())
  order by 2;
$$;
comment on function public.bestell_personen() is 'Zugänge mit Namen und ob sie bestellen dürfen; ohne E-Mail. Für die Seite Bestellen.';
revoke execute on function public.bestell_personen() from public, anon;
grant execute on function public.bestell_personen() to authenticated;
