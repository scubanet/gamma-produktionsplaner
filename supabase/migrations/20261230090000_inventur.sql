-- Inventur in der Scan-App (Entscheid Dominik 29.12.2026: Beutel, Zukauf und Rohware zusammen, mit Warenwert).
-- Gezählt wird pro Lagerort und Produkt; gescannt nur, wo die Zahl nicht stimmt. Der Bestand ändert sich erst mit
-- inventur_buchen. Was nicht gezählt wurde, bleibt unverändert,
-- auch wenn ein Teil an einem anderen Ort gezählt ist und der übliche Lagerort noch fehlt.
--   * inventur: eine Inventur; höchstens eine ist offen.
--   * inventur_zaehlung: Zählungen. Beutel: eine Zeile pro Ort, Produkt und Beutelgrösse. Zukauf: beliebig viele Zeilen.
--   * inventur_beutel: gescannte Beutel. Im Bestand = «sicher da» (wird nicht ausgebucht), sonst = wieder gefunden.
--   * inventur_position: Ergebnis beim Buchen, mit Preis und Wert (nur für Planer lesbar).
-- Annahmen: fehlen Beutel, sind es die ältesten; 1 l = 1 kg beim Wert; über 25 kg oder l pro Beutel gilt als Tippfehler.

create table public.inventur (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  stichtag date not null,
  gestartet_am timestamptz not null default now(),
  gestartet_von uuid default auth.uid(),
  gebucht_am timestamptz,
  gebucht_von uuid,
  verworfen_am timestamptz,
  verworfen_von uuid,
  check (gebucht_am is null or verworfen_am is null)
);
create unique index inventur_eine_offen on public.inventur ((true)) where gebucht_am is null and verworfen_am is null;

create table public.inventur_zaehlung (
  id uuid primary key default gen_random_uuid(),
  inventur_id uuid not null references public.inventur (id) on delete restrict,
  lagerort_id uuid not null references public.kuehlstelle (id) on delete restrict,
  produkt_id uuid references public.produkt (id) on delete restrict,
  artikel_id uuid references public.artikel (id) on delete restrict,
  bezeichnung text not null,
  einheit text not null check (btrim(einheit) <> ''),
  anzahl numeric not null check (anzahl >= 0),
  inhalt numeric not null default 1 check (inhalt > 0),
  menge numeric generated always as (anzahl * inhalt) stored,
  soll integer,
  koch_id uuid references public.koch (id) on delete set null,
  gezaehlt_am timestamptz not null default now(),
  gezaehlt_von uuid default auth.uid(),
  check (produkt_id is null or artikel_id is null),
  check (produkt_id is null or (soll is not null and anzahl = trunc(anzahl)))
);
create unique index inventur_zaehlung_beutel on public.inventur_zaehlung (inventur_id, lagerort_id, produkt_id, einheit, inhalt) where produkt_id is not null;
create index inventur_zaehlung_inventur_idx on public.inventur_zaehlung (inventur_id);
create index inventur_zaehlung_lagerort_idx on public.inventur_zaehlung (lagerort_id);
create index inventur_zaehlung_produkt_idx on public.inventur_zaehlung (produkt_id);
create index inventur_zaehlung_artikel_idx on public.inventur_zaehlung (artikel_id);
create index inventur_zaehlung_koch_idx on public.inventur_zaehlung (koch_id);
comment on column public.inventur_zaehlung.soll is 'Beutel im Bestand (alle Orte zusammen), als gezählt wurde. Was danach gepackt oder produziert wird, verändert die Differenz so nicht.';

create table public.inventur_beutel (
  inventur_id uuid not null references public.inventur (id) on delete restrict,
  lagereinheit_id uuid not null references public.lagereinheit (id) on delete restrict,
  gescannt_am timestamptz not null default now(),
  gescannt_von uuid default auth.uid(),
  primary key (inventur_id, lagereinheit_id)
);
create index inventur_beutel_einheit_idx on public.inventur_beutel (lagereinheit_id);

create table public.inventur_position (
  id uuid primary key default gen_random_uuid(),
  inventur_id uuid not null references public.inventur (id) on delete restrict,
  art text not null check (art in ('beutel', 'zukauf')),
  produkt_id uuid references public.produkt (id) on delete restrict,
  artikel_id uuid references public.artikel (id) on delete restrict,
  code text,
  bezeichnung text not null,
  gruppe text,
  orte text,
  einheit text not null,
  inhalt numeric,
  soll integer,
  gezaehlt numeric,
  gefunden integer,
  fehlt integer,
  ohne_etikett integer,
  abgelaufen integer,
  status text not null,
  menge numeric,
  preis numeric,
  wert numeric,
  herleitung text
);
create index inventur_position_inventur_idx on public.inventur_position (inventur_id);
create index inventur_position_produkt_idx on public.inventur_position (produkt_id);
create index inventur_position_artikel_idx on public.inventur_position (artikel_id);

alter table public.artikel add column lagerort_id uuid references public.kuehlstelle (id) on delete set null;
create index artikel_lagerort_idx on public.artikel (lagerort_id);
comment on column public.artikel.lagerort_id is 'Üblicher Lagerort des Zukaufs; setzt die erste Zählung in der Inventur, wenn noch keiner steht.';

alter table public.inventur enable row level security;
alter table public.inventur_zaehlung enable row level security;
alter table public.inventur_beutel enable row level security;
alter table public.inventur_position enable row level security;
-- Schreiben nur über die Funktionen unten.
create policy "inventur lesen" on public.inventur for select to authenticated using (true);
create policy "inventur_zaehlung lesen" on public.inventur_zaehlung for select to authenticated using (true);
create policy "inventur_beutel lesen" on public.inventur_beutel for select to authenticated using (true);
create policy "inventur_position lesen" on public.inventur_position for select to authenticated using ((select ist_planer()));
revoke all on public.inventur, public.inventur_zaehlung, public.inventur_beutel, public.inventur_position from anon, authenticated;
grant select on public.inventur, public.inventur_zaehlung, public.inventur_beutel, public.inventur_position to authenticated;

-- Beutel der offenen Inventur: Bestand gegen Zählung, eine Zeile pro Produkt und Beutelgrösse, alle Orte zusammen.
create view public.inventur_beutel_stand with (security_invoker = true) as
with offen as (
  select i.id from inventur i where i.gebucht_am is null and i.verworfen_am is null
), bestand as (
  select o.id as inventur_id, c.produkt_id, e.einheit, e.menge as inhalt, count(*)::int as beutel,
         (count(*) filter (where coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) < (now() at time zone 'Europe/Zurich')::date))::int as abgelaufen,
         min(coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis)) as fruehestes_datum
  from offen o cross join lagereinheit e join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' group by 1, 2, 3, 4
), zaehlung as (
  select z.inventur_id, z.produkt_id, z.einheit, z.inhalt, sum(z.anzahl)::int as gezaehlt, min(z.gezaehlt_am) as seit,
         (array_agg(z.soll order by z.gezaehlt_am desc, z.id))[1] as soll,
         string_agg(k.name || ': ' || trim_scale(z.anzahl), ', ' order by k.reihenfolge, k.name) as orte, array_agg(z.lagerort_id) as ort_ids
  from offen o join inventur_zaehlung z on z.inventur_id = o.id join kuehlstelle k on k.id = z.lagerort_id
  where z.produkt_id is not null group by 1, 2, 3, 4
), scan as (
  select b.inventur_id, c.produkt_id, e.einheit, e.menge as inhalt,
         (count(*) filter (where e.zustand = 'im_lager'))::int as sicher, (count(*) filter (where e.zustand <> 'im_lager'))::int as gefunden
  from offen o join inventur_beutel b on b.inventur_id = o.id join lagereinheit e on e.id = b.lagereinheit_id join charge c on c.id = e.charge_id
  group by 1, 2, 3, 4
), schluessel as (
  select inventur_id, produkt_id, einheit, inhalt from bestand
  union select inventur_id, produkt_id, einheit, inhalt from zaehlung
  union select inventur_id, produkt_id, einheit, inhalt from scan
), rechnung as (
  select s.*, p.nr, p.name, p.kategorie, p.lagerort_id, coalesce(z.soll, b.beutel, 0) as soll, z.gezaehlt, coalesce(x.sicher, 0) as sicher,
         coalesce(x.gefunden, 0) as gefunden, coalesce(b.abgelaufen, 0) as abgelaufen, b.fruehestes_datum, z.orte, z.seit,
         coalesce(z.soll, 0) + coalesce(x.gefunden, 0) as erwartet,
         coalesce(p.lagerort_id <> all (z.ort_ids) and z.gezaehlt < z.soll + coalesce(x.gefunden, 0), false) as unvollstaendig
  from schluessel s
  join produkt p on p.id = s.produkt_id
  left join bestand b using (inventur_id, produkt_id, einheit, inhalt)
  left join zaehlung z using (inventur_id, produkt_id, einheit, inhalt)
  left join scan x using (inventur_id, produkt_id, einheit, inhalt)
), differenz as (
  select r.*, case when r.gezaehlt is not null and not r.unvollstaendig then greatest(r.erwartet - r.gezaehlt, 0) end as fehlt,
         case when r.gezaehlt is not null then greatest(r.gezaehlt - r.erwartet, 0) end as ohne_etikett
  from rechnung r
)
select r.inventur_id, r.produkt_id, 'P' || lpad(r.nr::text, 4, '0') as produkt_code, r.name as produkt, r.kategorie, r.einheit, r.inhalt,
       r.lagerort_id, r.soll, r.gezaehlt, r.sicher, r.gefunden, r.fehlt, r.ohne_etikett, r.abgelaufen, r.fruehestes_datum, r.orte,
       case when r.gezaehlt is null then 'nicht_gezaehlt' when r.unvollstaendig then 'unvollstaendig' when r.fehlt > 0 then 'weniger' when r.ohne_etikett > 0 then 'mehr' else 'stimmt' end as status,
       (r.einheit in ('kg', 'l') and r.inhalt > 25) as groesse_pruefen,
       coalesce(exists (select 1 from lagerbewegung l join lagereinheit e on e.id = l.lagereinheit_id join charge c on c.id = e.charge_id
                        where c.produkt_id = r.produkt_id and e.einheit = r.einheit and e.menge = r.inhalt and l.zeitpunkt > r.seit), false) as bewegt
from differenz r;
comment on view public.inventur_beutel_stand is 'Offene Inventur, Beutel: Soll (Bestand beim Zählen), gezählt, gescannt, Differenz. fehlt = Soll + wieder gefundene − gezählt; ohne_etikett = gezählt − Soll − gefunden. unvollstaendig = weniger als erwartet, aber am üblichen Lagerort nicht gezählt: wird beim Buchen nicht ausgebucht.';

-- Inventarliste der offenen Inventur mit Warenwert. Preise liest nur, wer Preise sehen darf (RLS der Preistabellen).
create view public.inventur_liste with (security_invoker = true) as
select b.inventur_id, 'beutel'::text as art, b.produkt_id, null::uuid as artikel_id, b.produkt_code as code, b.produkt as bezeichnung, b.kategorie as gruppe,
       b.orte, b.einheit, b.inhalt, b.soll, b.gezaehlt::numeric as gezaehlt, b.gefunden, b.fehlt, b.ohne_etikett, a.rest as abgelaufen, b.status,
       m.menge, w.preis, round(m.menge * w.preis, 2) as wert,
       case when b.gezaehlt is null then 'nicht gezählt'
            else concat_ws(' ', b.gezaehlt || case when a.rest > 0 then ' − ' || a.rest || ' abgelaufen' else '' end || ' Beutel ×', trim_scale(b.inhalt), b.einheit,
                 '=', trim_scale(m.menge), b.einheit) || coalesce(' × CHF ' || round(w.preis, 2) || ' (Warenkosten Rezept)', '; [Preis]') || case when b.status = 'unvollstaendig' then '; üblicher Lagerort nicht gezählt' else '' end end as herleitung
from inventur_beutel_stand b
cross join lateral (select case when b.status = 'unvollstaendig' then 0 else greatest(b.abgelaufen - coalesce(b.fehlt, 0), 0) end as rest) a
cross join lateral (select case when b.gezaehlt is not null then greatest(b.gezaehlt - a.rest, 0) * b.inhalt end as menge) m
left join lateral (
  select r.chf_pro_kg as preis from komponente k join rezept_warenkosten r on r.rezept_id = k.rezept_id
  where k.produkt_id = b.produkt_id and b.einheit in ('kg', 'l') and r.chf_pro_kg is not null
  order by (r.status = 'freigegeben') desc, k.id limit 1) w on true
union all
select z.inventur_id, 'zukauf', null, z.artikel_id, a.artikelnummer, z.bezeichnung, l.name,
       z.orte, z.einheit, null, null, z.menge, null, null, null, null, 'gezaehlt',
       z.menge, a.preis_pro_einheit, round(z.menge * a.preis_pro_einheit, 2),
       trim_scale(z.menge) || ' ' || z.einheit || coalesce(' × CHF ' || round(a.preis_pro_einheit, 2) || ' (Preisliste)', '; [Preis]')
from (
  select g.inventur_id, g.artikel_id, g.bezeichnung, g.einheit, sum(g.menge) as menge,
         string_agg(g.ort || ': ' || trim_scale(g.menge), ', ' order by g.reihenfolge, g.ort) as orte
  from (select x.inventur_id, x.artikel_id, x.bezeichnung, x.einheit, k.name as ort, k.reihenfolge, sum(x.menge) as menge
        from inventur i join inventur_zaehlung x on x.inventur_id = i.id join kuehlstelle k on k.id = x.lagerort_id
        where i.gebucht_am is null and i.verworfen_am is null and x.produkt_id is null group by 1, 2, 3, 4, 5, 6) g
  group by 1, 2, 3, 4) z
left join artikel_mit_preis a on a.id = z.artikel_id
left join lieferant l on l.id = a.lieferant_id;
comment on view public.inventur_liste is 'Inventarliste der offenen Inventur: Beutel (Warenkosten aus dem Rezept) und Zukauf (Preisliste). Fehlt ein Preis, bleiben Preis und Wert leer. Nach dem Buchen steht dasselbe in inventur_position.';

-- Summen der Inventarliste pro Inventur und Art, offen oder gebucht; ohne_preis sagt, wie vollständig der Warenwert ist.
create view public.inventur_summe with (security_invoker = true) as
select x.inventur_id, x.art, count(*)::int as positionen, (count(*) filter (where x.menge is not null))::int as gezaehlt,
       (count(*) filter (where x.menge > 0 and x.preis is null))::int as ohne_preis, sum(x.wert) as wert
from (select inventur_id, art, menge, preis, wert from inventur_liste union all select inventur_id, art, menge, preis, wert from inventur_position) x
group by 1, 2;
comment on view public.inventur_summe is 'Warenwert der Inventur pro Art: Summe der Positionen mit Preis, dazu die Zahl der gezählten Positionen ohne Preis.';

grant select on public.inventur_beutel_stand, public.inventur_liste, public.inventur_summe to authenticated;
revoke all on public.inventur_beutel_stand, public.inventur_liste, public.inventur_summe from anon;

-- Sperrt die offene Inventur gegen gleichzeitiges Buchen und prüft die Anmeldung.
create function public.inventur_offen(p_inventur uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte zuerst anmelden.' using errcode = '42501'; end if;
  perform 1 from inventur i where i.id = p_inventur and i.gebucht_am is null and i.verworfen_am is null for share;
  if not found then raise exception 'Diese Inventur ist schon abgeschlossen.' using errcode = '23514'; end if;
end $$;

create function public.inventur_starten(p_stichtag date) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Bitte zuerst anmelden.' using errcode = '42501'; end if;
  if p_stichtag is null then raise exception 'Stichtag fehlt.' using errcode = '22023'; end if;
  -- Läuft schon eine, zählen alle dort weiter.
  select i.id into v_id from inventur i where i.gebucht_am is null and i.verworfen_am is null;
  if v_id is not null then return v_id; end if;
  insert into inventur (name, stichtag) values ('Inventur ' || to_char(p_stichtag, 'DD.MM.YYYY'), p_stichtag) returning id into v_id;
  return v_id;
end $$;

-- Beutel zählen; eine spätere Zählung am selben Ort ersetzt die frühere, eine verspätet gesendete ältere nicht.
create function public.inventur_zaehlen(p_inventur uuid, p_lagerort uuid, p_produkt uuid, p_einheit text, p_inhalt numeric, p_anzahl integer,
  p_koch uuid default null, p_zeitpunkt timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
declare v_soll integer;
begin
  perform inventur_offen(p_inventur);
  if p_einheit is null or p_einheit not in ('kg', 'l', 'Stk') then raise exception 'Einheit: kg, l oder Stk.' using errcode = '22023'; end if;
  if p_inhalt is null or p_inhalt <= 0 then raise exception 'Menge pro Beutel: eine Zahl über 0.' using errcode = '22023'; end if;
  if p_anzahl is null or p_anzahl < 0 or p_anzahl > 5000 then raise exception 'Anzahl Beutel: eine ganze Zahl von 0 bis 5000.' using errcode = '22023'; end if;
  select count(*) into v_soll from lagereinheit e join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and c.produkt_id = p_produkt and e.einheit = p_einheit and e.menge = p_inhalt;
  insert into inventur_zaehlung as z (inventur_id, lagerort_id, produkt_id, bezeichnung, einheit, inhalt, anzahl, soll, koch_id, gezaehlt_am)
  select p_inventur, p_lagerort, p.id, p.name, p_einheit, p_inhalt, p_anzahl, v_soll, p_koch, least(coalesce(p_zeitpunkt, now()), now())
  from produkt p where p.id = p_produkt
  on conflict (inventur_id, lagerort_id, produkt_id, einheit, inhalt) where produkt_id is not null
  do update set anzahl = excluded.anzahl, soll = excluded.soll, koch_id = excluded.koch_id, gezaehlt_am = excluded.gezaehlt_am, gezaehlt_von = auth.uid()
  where excluded.gezaehlt_am >= z.gezaehlt_am;
  update produkt set lagerort_id = p_lagerort where id = p_produkt and lagerort_id is null;
end $$;

-- Zukauf zählen: Anzahl × Inhalt in der Einheit des Artikels. p_id vergibt das Gerät: doppelt gesendet zählt einmal.
create function public.inventur_zukauf_zaehlen(p_id uuid, p_inventur uuid, p_lagerort uuid, p_artikel uuid, p_bezeichnung text, p_einheit text,
  p_anzahl numeric, p_inhalt numeric default 1, p_koch uuid default null, p_zeitpunkt timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text := btrim(p_bezeichnung); v_einheit text := btrim(p_einheit);
begin
  perform inventur_offen(p_inventur);
  if p_artikel is not null then
    select a.name, a.einheit into v_name, v_einheit from artikel a where a.id = p_artikel;
    if not found then raise exception 'Artikel nicht gefunden.' using errcode = 'P0002'; end if;
  end if;
  if coalesce(v_name, '') = '' then raise exception 'Bezeichnung fehlt.' using errcode = '22023'; end if;
  if coalesce(v_einheit, '') = '' then raise exception 'Einheit fehlt.' using errcode = '22023'; end if;
  if p_anzahl is null or p_anzahl < 0 or p_inhalt is null or p_inhalt <= 0 then
    raise exception 'Anzahl: 0 oder mehr. Inhalt: eine Zahl über 0.' using errcode = '22023';
  end if;
  insert into inventur_zaehlung (id, inventur_id, lagerort_id, artikel_id, bezeichnung, einheit, anzahl, inhalt, koch_id, gezaehlt_am)
  values (p_id, p_inventur, p_lagerort, p_artikel, v_name, v_einheit, p_anzahl, p_inhalt, p_koch, least(coalesce(p_zeitpunkt, now()), now()))
  on conflict (id) do nothing;
  update artikel set lagerort_id = p_lagerort where id = p_artikel and lagerort_id is null;
end $$;

create function public.inventur_zaehlung_loeschen(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_inventur uuid;
begin
  select z.inventur_id into v_inventur from inventur_zaehlung z where z.id = p_id;
  if v_inventur is null then return; end if;
  perform inventur_offen(v_inventur);
  delete from inventur_zaehlung where id = p_id;
end $$;

-- Beutel scannen: im Bestand = sicher da; verbraucht oder entsorgt gemeldet = wieder gefunden, kommt beim Buchen zurück.
create function public.inventur_beutel_scannen(p_inventur uuid, p_seriennummer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_e lagereinheit%rowtype; v_produkt uuid; v_name text; v_kiste text; v_neu boolean;
begin
  perform inventur_offen(p_inventur);
  select e.* into v_e from lagereinheit e where e.seriennummer = upper(btrim(p_seriennummer));
  if not found then return jsonb_build_object('farbe', 'rot', 'ergebnis', 'unbekannt', 'meldung', 'Unbekannter Code.'); end if;
  select p.id, p.name into v_produkt, v_name from charge c join produkt p on p.id = c.produkt_id where c.id = v_e.charge_id;
  if v_e.zustand = 'in_kiste' then
    select k.code into v_kiste from kiste k where k.id = v_e.kiste_id;
    return jsonb_build_object('farbe', 'rot', 'ergebnis', 'in_kiste', 'produkt_id', v_produkt,
      'meldung', v_name || ' ist in Kiste ' || coalesce(v_kiste, '?') || ' gepackt und zählt nicht zum Lager.');
  end if;
  insert into inventur_beutel (inventur_id, lagereinheit_id) values (p_inventur, v_e.id) on conflict do nothing;
  v_neu := found;
  return jsonb_build_object('produkt_id', v_produkt, 'einheit', v_e.einheit, 'inhalt', v_e.menge,
    'farbe', case when v_neu then 'gruen' else 'gelb' end,
    'ergebnis', case when not v_neu then 'schon_gescannt' when v_e.zustand = 'im_lager' then 'sicher' else 'gefunden' end,
    'meldung', v_name || case when not v_neu then ': schon gescannt.' when v_e.zustand = 'im_lager' then ': ist da.'
      else ': war ausgebucht, kommt beim Buchen zurück ins Lager.' end);
end $$;

-- Falsches Beutelgewicht richtigstellen (z. B. 300 kg statt 0.3 kg): alle Beutel dieser Grösse im Lager und ihre Zählungen.
create function public.inventur_groesse_korrigieren(p_inventur uuid, p_produkt uuid, p_einheit text, p_alt numeric, p_neu numeric) returns integer
language plpgsql security definer set search_path = public as $$
declare v_anzahl integer;
begin
  if not ist_admin() then raise exception 'Das Beutelgewicht korrigieren darf nur ein Admin.' using errcode = '42501'; end if;
  perform inventur_offen(p_inventur);
  if p_neu is null or p_neu <= 0 or p_neu = p_alt then raise exception 'Neue Menge pro Beutel: eine andere Zahl über 0.' using errcode = '22023'; end if;
  with neu as (
    update lagereinheit e set menge = p_neu from charge c
    where c.id = e.charge_id and c.produkt_id = p_produkt and e.einheit = p_einheit and e.menge = p_alt and e.zustand = 'im_lager' returning e.id
  ), spur as (
    insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, vorgang)
    select n.id, 'korrektur', 'Inventur: Beutel ' || trim_scale(p_alt) || ' → ' || trim_scale(p_neu) || ' ' || p_einheit, auth.uid(), p_inventur from neu n returning 1
  ) select count(*) into v_anzahl from spur;
  -- Zählungen der alten und der neuen Grösse zusammenlegen; das Soll ist danach für beide das neue.
  insert into inventur_zaehlung as z (inventur_id, lagerort_id, produkt_id, bezeichnung, einheit, inhalt, anzahl, soll, koch_id, gezaehlt_am, gezaehlt_von)
  select a.inventur_id, a.lagerort_id, a.produkt_id, a.bezeichnung, a.einheit, p_neu, a.anzahl, a.soll, a.koch_id, now(), a.gezaehlt_von
  from inventur_zaehlung a where a.inventur_id = p_inventur and a.produkt_id = p_produkt and a.einheit = p_einheit and a.inhalt = p_alt
  on conflict (inventur_id, lagerort_id, produkt_id, einheit, inhalt) where produkt_id is not null
  do update set anzahl = z.anzahl + excluded.anzahl;
  delete from inventur_zaehlung a where a.inventur_id = p_inventur and a.produkt_id = p_produkt and a.einheit = p_einheit and a.inhalt = p_alt;
  update inventur_zaehlung a set gezaehlt_am = now(), soll = (
    select count(*) from lagereinheit e join charge c on c.id = e.charge_id
    where e.zustand = 'im_lager' and c.produkt_id = p_produkt and e.einheit = p_einheit and e.menge = p_neu)
  where a.inventur_id = p_inventur and a.produkt_id = p_produkt and a.einheit = p_einheit and a.inhalt = p_neu;
  return v_anzahl;
end $$;

create function public.inventur_verwerfen(p_inventur uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ist_admin() then raise exception 'Eine Inventur verwerfen darf nur ein Admin.' using errcode = '42501'; end if;
  update inventur set verworfen_am = now(), verworfen_von = auth.uid() where id = p_inventur and gebucht_am is null and verworfen_am is null;
  if not found then raise exception 'Diese Inventur ist schon abgeschlossen.' using errcode = '23514'; end if;
end $$;

-- Buchen: Ergebnis festhalten, gefundene Beutel zurück, fehlende (älteste, nicht gescannte zuerst) und abgelaufene ausbuchen.
create function public.inventur_buchen(p_inventur uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_name text; v_zurueck integer; v_fehlt integer := 0; v_abgelaufen integer; v_n integer; r record;
        v_heute date := (now() at time zone 'Europe/Zurich')::date;
begin
  if not ist_admin() then raise exception 'Die Inventur buchen darf nur ein Admin.' using errcode = '42501'; end if;
  select i.name into v_name from inventur i where i.id = p_inventur and i.gebucht_am is null and i.verworfen_am is null for update;
  if not found then raise exception 'Diese Inventur ist schon abgeschlossen.' using errcode = '23514'; end if;
  if not exists (select 1 from inventur_zaehlung z where z.inventur_id = p_inventur) then
    raise exception 'Es ist noch nichts gezählt.' using errcode = '23514';
  end if;

  insert into inventur_position (inventur_id, art, produkt_id, artikel_id, code, bezeichnung, gruppe, orte, einheit, inhalt, soll, gezaehlt, gefunden, fehlt,
                                 ohne_etikett, abgelaufen, status, menge, preis, wert, herleitung)
  select l.inventur_id, l.art, l.produkt_id, l.artikel_id, l.code, l.bezeichnung, l.gruppe, l.orte, l.einheit, l.inhalt, l.soll, l.gezaehlt, l.gefunden, l.fehlt,
         l.ohne_etikett, l.abgelaufen, l.status, l.menge, l.preis, l.wert, l.herleitung
  from inventur_liste l where l.inventur_id = p_inventur;

  with zurueck as (
    update lagereinheit e set zustand = 'im_lager', kiste_id = null, klaeren = null from inventur_beutel b
    where b.inventur_id = p_inventur and b.lagereinheit_id = e.id and e.zustand in ('verbraucht', 'entsorgt') returning e.id
  ), spur as (
    insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, vorgang)
    select z.id, 'korrektur', v_name || ': wieder gefunden', auth.uid(), p_inventur from zurueck z returning 1
  ) select count(*) into v_zurueck from spur;

  for r in select p.produkt_id, p.einheit, p.inhalt, p.fehlt from inventur_position p where p.inventur_id = p_inventur and p.art = 'beutel' and p.fehlt > 0 loop
    with weg as (
      select e.id from lagereinheit e join charge c on c.id = e.charge_id
      where e.zustand = 'im_lager' and c.produkt_id = r.produkt_id and e.einheit = r.einheit and e.menge = r.inhalt
      order by exists (select 1 from inventur_beutel b where b.inventur_id = p_inventur and b.lagereinheit_id = e.id),
               coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), c.produziert_am, e.seriennummer
      limit r.fehlt for update of e
    ), aus as (
      update lagereinheit e set zustand = 'verbraucht' from weg where e.id = weg.id returning e.id
    ), druck as (
      delete from druckauftrag d using aus where d.lagereinheit_id = aus.id and d.status = 'offen'
    ), spur as (
      insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, vorgang)
      select a.id, 'korrektur', v_name || ': fehlt', auth.uid(), p_inventur from aus a returning 1
    ) select count(*) into v_n from spur;
    v_fehlt := v_fehlt + v_n;
  end loop;

  with aus as (
    update lagereinheit e set zustand = 'entsorgt' from charge c
    where c.id = e.charge_id and e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) < v_heute
      and exists (select 1 from inventur_position p where p.inventur_id = p_inventur and p.art = 'beutel' and p.gezaehlt is not null and p.status <> 'unvollstaendig'
                    and p.produkt_id = c.produkt_id and p.einheit = e.einheit and p.inhalt = e.menge)
    returning e.id
  ), druck as (
    delete from druckauftrag d using aus where d.lagereinheit_id = aus.id and d.status = 'offen'
  ), spur as (
    insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, vorgang)
    select a.id, 'entsorgt', 'abgelaufen', auth.uid(), p_inventur from aus a returning 1
  ) select count(*) into v_abgelaufen from spur;

  update inventur set gebucht_am = now(), gebucht_von = auth.uid() where id = p_inventur;
  return jsonb_build_object('zurueck', v_zurueck, 'fehlt', v_fehlt, 'abgelaufen', v_abgelaufen,
    'ohne_etikett', (select coalesce(sum(p.ohne_etikett), 0) from inventur_position p where p.inventur_id = p_inventur));
end $$;

revoke execute on function public.inventur_offen(uuid) from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('inventur_starten', 'inventur_zaehlen', 'inventur_zukauf_zaehlen', 'inventur_zaehlung_loeschen', 'inventur_beutel_scannen', 'inventur_groesse_korrigieren', 'inventur_verwerfen', 'inventur_buchen')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
