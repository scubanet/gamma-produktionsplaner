-- Empfang ohne Anmeldung (Entscheid Dominik 30.12.2026: vor Ort nehmen auch Leute ohne Zugang zum Planer entgegen).
-- Der QR-Code auf Palette und Rollwagen trägt einen langen Zufallsschlüssel. Er öffnet nur diesen einen Ladungsträger:
-- Kisten, Inhalt und Gewicht, keine Preise und keine anderen Anlässe. Gültig bis 14 Tage nach der Lieferung.
create table public.empfang_meldung (
  id uuid primary key default gen_random_uuid(),
  traeger_id uuid not null references public.kiste (id) on delete cascade,
  -- Fehlende Kiste oder, bei loser Ware auf dem Rollwagen, fehlende Position; beide leer = alles da.
  kiste_id uuid references public.kiste (id) on delete cascade,
  position text,
  was text not null,
  gemeldet_am timestamptz not null default now(),
  gemeldet_von text check (length(gemeldet_von) <= 60),
  erledigt_am timestamptz,
  erledigt_von uuid references auth.users (id) on delete set null
);
comment on table public.empfang_meldung is 'Beim Empfang als fehlend gemeldet (ohne Anmeldung). Offen, bis die Küche sie auf «Heute» erledigt oder der Empfang sie zurücknimmt.';
create index on public.empfang_meldung (traeger_id);
create index on public.empfang_meldung (kiste_id);
create index on public.empfang_meldung (erledigt_von);
create unique index empfang_meldung_offen on public.empfang_meldung (traeger_id, coalesce(kiste_id::text, position)) where erledigt_am is null;
alter table public.empfang_meldung enable row level security;
create policy lesen on public.empfang_meldung for select to authenticated using (true);
revoke all on public.empfang_meldung from anon, authenticated;
grant select on public.empfang_meldung to authenticated;

alter table public.kiste add column empfangen_am timestamptz;
alter table public.kiste add column empfangen_von text check (length(empfangen_von) <= 60);
comment on column public.kiste.empfangen_am is 'Ladungsträger beim Empfang bestätigt (ohne Anmeldung, per QR-Code).';

create function public.empfang_traeger_intern(p_token text)
returns uuid
language sql stable security definer
set search_path = public
as $$
  select k.id from kiste k join lieferung l on l.id = k.lieferung_id
  where length(p_token) >= 32 and k.empfang_token = p_token and k.traeger and k.eingerollt_am is not null and k.zustand <> 'aufgeloest'
    and (now() at time zone 'Europe/Zurich')::date <= l.datum + 14;
$$;

create function public.empfang_lesen(p_token text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'titel', t.titel, 'ort', l.ort, 'datum', l.datum, 'gesamt_kg', t.gesamt_kg, 'tara_fehlt', t.tara_fehlt, 'tk_kg', t.tk_kg, 'gekuehlt_kg', t.gekuehlt_kg,
    'empfangen_am', ki.empfangen_am, 'empfangen_von', ki.empfangen_von,
    'kisten', (select coalesce(jsonb_agg(jsonb_build_object('nummer', k.nummer, 'code', k.code, 'titel', k.titel, 'lagerung', k.lagerung, 'gewicht_kg', k.gesamt_kg,
                        'fehlt', exists (select 1 from empfang_meldung m where m.kiste_id = k.kiste_id and m.erledigt_am is null),
                        'inhalt', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'menge', i.menge, 'einheit', i.einheit, 'beutel', i.beutel) order by i.name), '[]') from lieferung_inhalt i where i.kiste_id = k.kiste_id))
                      order by k.lagerung desc nulls last, k.nummer), '[]')
               from lieferung_kiste k where k.auf_traeger_id = t.kiste_id),
    'lose', (select coalesce(jsonb_agg(jsonb_build_object('position', i.position, 'name', i.name, 'menge', i.menge, 'einheit', i.einheit, 'beutel', i.beutel, 'tk', i.tk, 'gewicht_kg', i.gewicht_kg,
                        'fehlt', exists (select 1 from empfang_meldung m where m.traeger_id = t.kiste_id and m.position = i.position and m.erledigt_am is null)) order by i.tk desc, i.name), '[]')
             from lieferung_inhalt i where i.kiste_id = t.kiste_id))
  from lieferung_kiste t join kiste ki on ki.id = t.kiste_id join lieferung l on l.id = t.lieferung_id
  where t.kiste_id = empfang_traeger_intern(p_token);
$$;
comment on function public.empfang_lesen(text) is 'Empfang ohne Anmeldung: ein Ladungsträger mit Kisten, Inhalt und Gewicht. Falscher oder abgelaufener Schlüssel: leer.';

create function public.empfang_melden(p_token text, p_kisten text[] default '{}', p_positionen text[] default '{}', p_name text default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_t uuid := empfang_traeger_intern(p_token);
  v_name text := nullif(left(btrim(p_name), 60), '');
begin
  if v_t is null then raise exception 'Dieser Code ist nicht gültig oder abgelaufen.' using errcode = 'P0002'; end if;
  perform 1 from kiste k where k.id = v_t for update;
  -- Nur Kisten und Ware, die wirklich auf diesem Ladungsträger sind.
  insert into empfang_meldung (traeger_id, kiste_id, was, gemeldet_von)
  select v_t, k.kiste_id, k.titel, v_name from lieferung_kiste k where k.auf_traeger_id = v_t and k.code = any (p_kisten)
  on conflict do nothing;
  insert into empfang_meldung (traeger_id, position, was, gemeldet_von)
  select v_t, i.position, i.name, v_name from lieferung_inhalt i where i.kiste_id = v_t and i.position = any (p_positionen)
  on conflict do nothing;
  -- Doch noch gefunden.
  update empfang_meldung m set erledigt_am = now()
  where m.traeger_id = v_t and m.erledigt_am is null
    and not coalesce(m.position = any (p_positionen), false)
    and not exists (select 1 from kiste k where k.id = m.kiste_id and k.code = any (p_kisten));
  update kiste k set zustand = case when exists (select 1 from empfang_meldung m where m.kiste_id = k.id and m.erledigt_am is null) then 'verladen' else 'angekommen' end
  where k.auf_traeger_id = v_t and k.zustand in ('offen', 'verladen', 'angekommen');
  update kiste set zustand = case when zustand in ('offen', 'verladen') then 'angekommen' else zustand end, empfangen_am = now(), empfangen_von = v_name where id = v_t;
  return empfang_lesen(p_token);
end $$;
comment on function public.empfang_melden(text, text[], text[], text) is 'Empfang bestätigen: genannte Kistencodes und Positionen fehlen, alles andere ist da. Beliebig oft, die letzte Meldung gilt.';

create view public.empfang_offen with (security_invoker = true) as
select m.id, m.was, m.gemeldet_am, m.gemeldet_von, t.titel as traeger, l.datum, l.ort,
       (select string_agg(i.name || ' ' || trim_scale(i.menge) || ' ' || i.einheit, ', ' order by i.name) from lieferung_inhalt i where i.kiste_id = m.kiste_id or (i.kiste_id = m.traeger_id and i.position = m.position)) as inhalt
from empfang_meldung m join lieferung_kiste t on t.kiste_id = m.traeger_id join lieferung l on l.id = t.lieferung_id
where m.erledigt_am is null;
comment on view public.empfang_offen is 'Beim Empfang fehlend gemeldet und noch nicht erledigt, für «Heute».';
revoke all on public.empfang_offen from anon;

create function public.empfang_erledigt(p_meldung uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung.' using errcode = '42501'; end if;
  update empfang_meldung set erledigt_am = now(), erledigt_von = auth.uid() where id = p_meldung and erledigt_am is null;
end $$;

revoke all on function public.empfang_traeger_intern(text) from public, anon, authenticated;
revoke all on function public.empfang_lesen(text) from public;
revoke all on function public.empfang_melden(text, text[], text[], text) from public;
revoke all on function public.empfang_erledigt(uuid) from public, anon;
grant execute on function public.empfang_lesen(text) to anon, authenticated;
grant execute on function public.empfang_melden(text, text[], text[], text) to anon, authenticated;
grant execute on function public.empfang_erledigt(uuid) to authenticated;

