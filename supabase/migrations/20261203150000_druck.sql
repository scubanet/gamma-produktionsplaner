-- Druck (Etappe 3): ZPL für den Zebra ZD421 (Spezifikation: ZD621T, gleiches ZPL) und Funktionen für den Druckdienst auf dem Küchen-PC.
-- Entscheid Dominik (03.12.2026): Der Druckdienst läuft auf einem Küchen-PC, der ohnehin läuft. Drucker per LAN,
-- feste IP 172.20.140.93 (Einstellung im Druckdienst, nicht in der Datenbank).
--
--  1. Hilfen: zpl_feld (Text für ZPL bereinigen und kürzen), zpl_datum
--  2. zpl_beutel(lagereinheit), zpl_kiste(kiste): ZPL-Text 100 × 50 mm bei 203 dpi, Felder aus etikett_beutel und
--     etikett_kiste (wie die Web-Vorschau)
--  3. druckauftrag.in_arbeit_seit, druckdienst_status (Lebenszeichen), View druck_zustand für die App
--  4. Schema druckdienst mit drei Funktionen für die Rolle druckdienst: auftrag_holen, ergebnis_melden, lebenszeichen
--  5. druckauftrag_nochmals(auftrag): dasselbe Etikett nochmals drucken (gleiche Seriennummer, kein neuer Beutel)
--
-- Der ZPL-Text entsteht erst beim Abholen durch den Druckdienst und wird dann am Auftrag gespeichert. So müssen die
-- Funktionen, die Aufträge anlegen, nicht angefasst werden, und das Kisten-Etikett zeigt den Inhalt beim Druck.
-- Die Rolle druckdienst hat kein Passwort im Repo. Login und Passwort setzt Dominik im SQL-Editor
-- (siehe druckdienst/README.md).

-- 1. Hilfen ---------------------------------------------------------------------------------------------------------
-- ^ und ~ sind Steuerzeichen in ZPL und werden ersetzt. Zeichen, die die Druckerschrift 0 nicht kennt (Gedankenstrich,
-- Minus, Auslassungspunkte), werden durch einfache ersetzt. Zu lange Texte werden mit «...» gekürzt, nie umbrochen.
create function public.zpl_feld(p_text text, p_max int default null)
returns text
language sql
immutable
set search_path = public
as $$
  with t as (
    select btrim(regexp_replace(
             replace(replace(replace(replace(replace(replace(coalesce(p_text, ''), '^', ' '), '~', ' '), '–', '-'), '−', '-'), '…', '...'), '—', '-'),
             '[[:cntrl:]]+', ' ', 'g')) as s
  )
  select case when p_max is not null and length(s) > p_max then rtrim(left(s, p_max - 3)) || '...' else s end from t;
$$;
comment on function public.zpl_feld(text, int) is 'Text für ein ZPL-Feld: ohne ^ und ~, Gedankenstrich und Minus als -, bei Überlänge mit ... gekürzt (nie umbrochen).';

create function public.zpl_datum(p_datum date)
returns text
language sql
immutable
as $$ select to_char(p_datum, 'DD.MM.YYYY') $$;

-- 2. ZPL ------------------------------------------------------------------------------------------------------------
-- Raster 203 dpi = 8 Punkte pro mm: 100 × 50 mm = 800 × 400 Punkte. Rand links 24 Punkte (3 mm).
-- Der Druckkopf des ZD421 ist 104 mm (832 Punkte) breit, die 100-mm-Etiketten laufen mittig: Ursprung darum um
-- 16 Punkte (2 mm) nach rechts (^LH16,0, ^PW832). Ermittelt mit dem Probedruck vom 03.12.2026.
-- Schrift 0 (skalierbar), UTF-8 (^CI28). Aufbau wie die Beispiel-Etiketten: Kopfzeile mit Zähler, Titel gross,
-- Linie, Felder links, Datum im schwarzen Feld, QR-Code rechts mit lesbarem Code darunter.
-- Die Längen (Zeichen pro Feld) sind am Probedruck vom 03.12.2026 geprüft: 16 Zeichen in Schrift 26 brauchen etwa 200 Punkte.
create function public.zpl_beutel(p_lagereinheit uuid)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  b etikett_beutel%rowtype;
  v_titel text;
  v_titel_h int;
  v_menge text;
  v_felder text := '';
  v_y int := 150;
  r record;
begin
  select * into b from etikett_beutel e where e.lagereinheit_id = p_lagereinheit;
  if not found then
    raise exception 'Beutel % nicht gefunden', p_lagereinheit;
  end if;
  if b.verbrauchen_bis is null then
    raise exception 'Beutel % hat kein Verbrauchsdatum; ohne Datum wird kein Etikett gedruckt', b.seriennummer;
  end if;

  v_titel_h := case when length(b.produkt) <= 22 then 64 when length(b.produkt) <= 30 then 48 else 40 end;
  v_titel := zpl_feld(b.produkt, 36);
  v_menge := case when b.einheit = 'Stk' then to_char(b.menge, 'FM999990') else to_char(b.menge, 'FM999990.00') end
             || ' ' || b.einheit;

  for r in
    select * from (values
      (1, 'Menge', v_menge),
      (2, 'Produziert', zpl_datum(b.produziert_am)),
      (3, 'Koch', coalesce(b.koch, '-')),
      (4, 'Lagerung', coalesce(b.lagerung, '-')),
      (5, 'Regeneration', coalesce(b.regeneration, '-')),
      (6, 'Allergene', coalesce(b.allergene, 'siehe Rezept'))
    ) f(nr, label, wert) order by nr
  loop
    v_felder := v_felder
      || '^FO24,' || v_y || '^A0N,24,24^FD' || r.label || '^FS'
      -- Zeilen 1–3 liegen über dem Datumsfeld (bis zum QR-Code Platz), Zeilen 4–6 daneben (Probedruck 03.12.2026).
      || '^FO180,' || v_y || '^A0N,26,26^FD' || zpl_feld(r.wert, case when r.nr <= 3 then 24 else 15 end) || '^FS' || E'\n';
    v_y := v_y + 38;
  end loop;

  return '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || '^FO24,18^A0N,24,24^FD' || zpl_feld(upper(coalesce(b.kategorie, '')), 30) || '^FS' || E'\n'
    || '^FO400,18^FB376,1,0,R^A0N,24,24^FDBEUTEL ' || b.laufnummer || ' VON ' || b.beutel_in_charge || '^FS' || E'\n'
    || '^FO24,' || (48 + (64 - v_titel_h) / 2) || '^A0N,' || v_titel_h || ',' || v_titel_h || '^FD' || v_titel || '^FS' || E'\n'
    || '^FO24,122^GB752,3,3^FS' || E'\n'
    || v_felder
    || '^FO395,262^GB240,104,104^FS' || E'\n'
    || '^FO409,272^A0N,22,22^FR^FDVERBRAUCHEN BIS^FS' || E'\n'
    || '^FO409,300^A0N,46,46^FR^FD' || zpl_datum(b.verbrauchen_bis) || '^FS' || E'\n'
    || '^FO650,196^BQN,2,4^FDQA,' || b.qr_text || '^FS' || E'\n'
    || '^FO600,360^FB190,1,0,C^A0N,20,20^FD' || b.produkt_code || ' · ' || b.seriennummer || '^FS' || E'\n'
    || '^PQ1^XZ';
end;
$$;
comment on function public.zpl_beutel(uuid) is 'ZPL-Text des Beutel-Etiketts (100 × 50 mm, 203 dpi, Zebra ZD421) aus etikett_beutel. Ohne Verbrauchsdatum: Fehler.';

create function public.zpl_kiste(p_kiste uuid)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  k etikett_kiste%rowtype;
  v_titel text;
  v_titel_h int;
  v_unter text;
  v_inhalt text;
  v_datum text := '';
begin
  select * into k from etikett_kiste e where e.kiste_id = p_kiste;
  if not found then
    raise exception 'Kiste % nicht gefunden', p_kiste;
  end if;

  -- Ohne Inhalt (beim Anlegen) steht das Spiel als Titel; mit Inhalt das Produkt.
  v_titel := coalesce(k.produkt, k.service);
  v_titel_h := case when length(v_titel) <= 22 then 64 when length(v_titel) <= 30 then 48 else 40 end;
  v_unter := concat_ws(' · ', 'Menülinie ' || k.menuelinie, case when k.produkt is not null then k.service end, zpl_datum(k.datum));
  v_inhalt := case when k.beutel > 0 then k.beutel || ' Beutel, ' || k.menge_text else 'leer, Inhalt folgt' end;
  if k.fruehestes_datum is not null then
    v_datum := '^FO395,262^GB240,104,104^FS' || E'\n'
      || '^FO409,272^A0N,22,22^FR^FDFRÜHESTES DATUM^FS' || E'\n'
      || '^FO409,300^A0N,46,46^FR^FD' || zpl_datum(k.fruehestes_datum) || '^FS' || E'\n';
  end if;

  return '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || '^FO24,18^A0N,24,24^FD' || zpl_feld(upper(k.anlass), 30) || '^FS' || E'\n'
    || '^FO400,18^FB376,1,0,R^A0N,24,24^FD' || case when k.gebinde_art = 'kuehlbox' then 'KÜHLBOX ' else 'KISTE ' end
       || k.laufnummer || ' VON ' || k.kisten_im_spiel || '^FS' || E'\n'
    || '^FO24,' || (48 + (64 - v_titel_h) / 2) || '^A0N,' || v_titel_h || ',' || v_titel_h || '^FD' || zpl_feld(v_titel, 36) || '^FS' || E'\n'
    || '^FO24,116^A0N,24,24^FD' || zpl_feld(v_unter, 56) || '^FS' || E'\n'
    || '^FO24,148^GB752,3,3^FS' || E'\n'
    || '^FO24,262^A0N,24,24^FDInhalt^FS^FO150,262^A0N,26,26^FD' || zpl_feld(v_inhalt, 17) || '^FS' || E'\n'
    || '^FO24,300^A0N,24,24^FDLagerung^FS^FO150,300^A0N,26,26^FD' || zpl_feld(coalesce(k.lagerung, '-'), 17) || '^FS' || E'\n'
    || '^FO24,338^A0N,24,24^FDGebinde^FS^FO150,338^A0N,26,26^FD' || zpl_feld(coalesce(k.gebinde, '-'), 17) || '^FS' || E'\n'
    || v_datum
    || '^FO650,196^BQN,2,4^FDQA,' || k.qr_text || '^FS' || E'\n'
    || '^FO600,360^FB190,1,0,C^A0N,20,20^FD' || k.code || '^FS' || E'\n'
    || '^PQ1^XZ';
end;
$$;
comment on function public.zpl_kiste(uuid) is 'ZPL-Text des Kisten- oder Kühlbox-Etiketts (100 × 50 mm, 203 dpi) aus etikett_kiste. Ohne Inhalt steht das Spiel als Titel.';

grant execute on function public.zpl_feld(text, int), public.zpl_datum(date), public.zpl_beutel(uuid), public.zpl_kiste(uuid) to authenticated;
revoke execute on function public.zpl_feld(text, int), public.zpl_datum(date), public.zpl_beutel(uuid), public.zpl_kiste(uuid) from anon, public;

-- 3. Stand des Drucks -----------------------------------------------------------------------------------------------
alter table public.druckauftrag add column in_arbeit_seit timestamptz;
comment on column public.druckauftrag.in_arbeit_seit is 'Wann der Druckdienst den Auftrag geholt hat. Hängt er länger als 2 Minuten, wird er zum Fehler (nicht wiederholt, sonst doppelte Etiketten).';

create table public.druckdienst_status (
  id              int primary key default 1 check (id = 1),
  letzte_meldung  timestamptz not null default now(),
  rechner         text,
  drucker         text,
  version         text,
  meldung         text
);
comment on table public.druckdienst_status is 'Lebenszeichen des Druckdienstes (eine Zeile). Älter als 5 Minuten: die App zeigt «Drucker nicht erreichbar seit …».';
alter table public.druckdienst_status enable row level security;
create policy lesen on public.druckdienst_status for select to authenticated using (true);
revoke all on public.druckdienst_status from anon;
revoke insert, update, delete, truncate on public.druckdienst_status from authenticated;
grant select on public.druckdienst_status to authenticated;

create view public.druck_zustand with (security_invoker = true) as
select s.letzte_meldung, s.rechner, s.drucker, s.version, s.meldung,
       coalesce(s.letzte_meldung > now() - interval '5 minutes', false) as erreichbar,
       (select count(*)::int from druckauftrag d where d.status = 'offen') as offen,
       (select count(*)::int from druckauftrag d where d.status = 'in_arbeit') as in_arbeit,
       (select count(*)::int from druckauftrag d where d.status = 'fehler') as fehler
from (select 1) x
left join druckdienst_status s on s.id = 1;
comment on view public.druck_zustand is 'Zustand des Drucks für die App: letztes Lebenszeichen, erreichbar (jünger als 5 Minuten), Anzahl Aufträge je Status.';
grant select on public.druck_zustand to authenticated;

-- 4. Druckdienst ----------------------------------------------------------------------------------------------------
-- Eigene Rolle ohne Tabellenrechte. Sie darf nur die drei Funktionen im Schema druckdienst ausführen. Das Schema ist
-- nicht über die API erreichbar; der Druckdienst verbindet sich direkt mit der Datenbank.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'druckdienst') then
    create role druckdienst nologin noinherit;
  end if;
end $$;
comment on role druckdienst is 'Druckdienst auf dem Küchen-PC. Darf nur druckdienst.auftrag_holen, ergebnis_melden und lebenszeichen ausführen.';

create schema if not exists druckdienst;
revoke all on schema druckdienst from public;
grant usage on schema druckdienst to druckdienst;

create function druckdienst.lebenszeichen(p_rechner text default null, p_drucker text default null, p_version text default null, p_meldung text default null)
returns void
language sql
security definer
set search_path = public
as $$
  insert into druckdienst_status (id, letzte_meldung, rechner, drucker, version, meldung)
  values (1, now(), left(p_rechner, 80), left(p_drucker, 80), left(p_version, 20), left(p_meldung, 300))
  on conflict (id) do update set letzte_meldung = excluded.letzte_meldung, rechner = excluded.rechner,
    drucker = excluded.drucker, version = excluded.version, meldung = excluded.meldung;
$$;
comment on function druckdienst.lebenszeichen(text, text, text, text) is 'Lebenszeichen des Druckdienstes (jede Minute und bei jedem Abholen).';

-- Holt den ältesten offenen Auftrag, erzeugt bei Bedarf den ZPL-Text und setzt «in Arbeit». Ohne offenen Auftrag: keine
-- Zeile. Aufträge, deren Etikett nicht erzeugt werden kann, werden zum Fehler; dann folgt der nächste.
create function druckdienst.auftrag_holen()
returns table (id uuid, zpl text)
language plpgsql
security definer
set search_path = public
as $$
declare
  a druckauftrag%rowtype;
  v_zpl text;
begin
  update druckauftrag d set status = 'fehler', fehler = 'Keine Rückmeldung vom Druckdienst nach 2 Minuten. Prüfen, ob das Etikett gedruckt wurde; sonst «Nochmals drucken».'
  where d.status = 'in_arbeit' and d.in_arbeit_seit < now() - interval '2 minutes';

  loop
    select * into a from druckauftrag d where d.status = 'offen'
    order by d.erstellt_am, d.id limit 1 for update skip locked;
    exit when not found;

    v_zpl := a.zpl;
    if v_zpl is null then
      begin
        v_zpl := case when a.lagereinheit_id is not null then zpl_beutel(a.lagereinheit_id) else zpl_kiste(a.kiste_id) end;
      exception when others then
        update druckauftrag d set status = 'fehler', fehler = 'Etikett nicht erzeugt: ' || sqlerrm where d.id = a.id;
        continue;
      end;
    end if;

    update druckauftrag d set status = 'in_arbeit', in_arbeit_seit = now(), zpl = v_zpl, fehler = null where d.id = a.id;
    id := a.id;
    zpl := v_zpl;
    return next;
    return;
  end loop;
end;
$$;
comment on function druckdienst.auftrag_holen() is 'Ältesten offenen Druckauftrag holen: ZPL erzeugen und speichern, Status «in Arbeit». Hängende Aufträge (über 2 Minuten) werden zum Fehler.';

create function druckdienst.ergebnis_melden(p_auftrag uuid, p_gedruckt boolean, p_fehler text default null)
returns void
language sql
security definer
set search_path = public
as $$
  update druckauftrag d
  set status = case when p_gedruckt then 'gedruckt' else 'fehler' end,
      gedruckt_am = case when p_gedruckt then now() end,
      fehler = case when p_gedruckt then null else coalesce(left(p_fehler, 500), 'Druck fehlgeschlagen') end
  where d.id = p_auftrag and d.status = 'in_arbeit';
$$;
comment on function druckdienst.ergebnis_melden(uuid, boolean, text) is 'Ergebnis eines Auftrags melden: gedruckt oder Fehler mit Text. Wirkt nur auf Aufträge «in Arbeit».';

revoke all on all functions in schema druckdienst from public;
grant execute on function druckdienst.lebenszeichen(text, text, text, text), druckdienst.auftrag_holen(),
  druckdienst.ergebnis_melden(uuid, boolean, text) to druckdienst;

-- 5. Nochmals drucken -----------------------------------------------------------------------------------------------
-- Neuer Auftrag für dasselbe Ziel. Beutel: derselbe ZPL-Text (gleiche Seriennummer, gleiche Daten). Kiste: der Text
-- wird neu erzeugt, damit der Inhalt nach dem Packen draufsteht.
create function public.druckauftrag_nochmals(p_auftrag uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  a druckauftrag%rowtype;
  v_neu uuid;
begin
  select * into a from druckauftrag d where d.id = p_auftrag;
  if not found then
    raise exception 'Druckauftrag nicht gefunden';
  end if;
  if a.lagereinheit_id is not null and not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Beutel-Etiketten zu drucken';
  end if;
  if a.kiste_id is not null and not lager_recht('packen') then
    raise exception 'Keine Berechtigung, Kisten-Etiketten zu drucken';
  end if;
  insert into druckauftrag (lagereinheit_id, kiste_id, zpl, erstellt_von)
  values (a.lagereinheit_id, a.kiste_id, case when a.lagereinheit_id is not null then a.zpl end, (select auth.uid()))
  returning id into v_neu;
  return v_neu;
end;
$$;
comment on function public.druckauftrag_nochmals(uuid) is 'Dasselbe Etikett nochmals drucken: neuer Auftrag, kein neuer Beutel. Beutel mit gleichem ZPL-Text, Kiste mit aktuellem Inhalt.';
revoke execute on function public.druckauftrag_nochmals(uuid) from anon, public;
grant execute on function public.druckauftrag_nochmals(uuid) to authenticated;

comment on table public.druckauftrag is 'Ein Etikett, das gedruckt werden soll. Der Druckdienst auf dem Küchen-PC holt offene Aufträge ab (druckdienst.auftrag_holen); der ZPL-Text entsteht dabei.';
