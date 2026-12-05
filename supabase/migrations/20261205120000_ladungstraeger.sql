-- Ladungsträger beim Verpacken: Rollwagen, Palette, Beipack, Sicherheitskontrolle (05.12.2026).
-- Auftrag Dominik (05.12.2026, Vorschlag «Verpacken mit Rollwagen, Beipack und Palette», freigegeben mit «bau das alles so»):
--   1. Kleinanlass komplett auf einem Rollwagen, ohne oder mit einzelnen IFCO-Kisten darauf.
--   2. IFCO-Kiste als Beipack zu einer Kühlbox (Kleinigkeiten).
--   3. Spengler Cup: IFCO-Kisten auf einer Palette sammeln, mit Folie einrollen.
--   4. WEF Davos (Annahme: «Wiff»/«SWEV» im Diktat = WEF): jede Kiste wird einzeln geröntgt, darum Rollwagen statt Palette.
--   Ergänzung: Im Kühlraum steht alles auf Rollwagen. Die Rollwagen-Etiketten drucken am Freitagnachmittag automatisch,
--   wenn die Wagen für die nächste Woche bereitgestellt werden.
--
-- Grundidee: Ein Ladungsträger (Rollwagen, Palette) ist eine Zeile in kiste mit einem Gebinde der Art rollwagen oder
-- palette. So hat er Code K-XXXXXX, Etikett, Druckauftrag, Zustand und Scan wie jede Kiste. Kisten werden auf ihn
-- geladen (kiste.auf_traeger_id); beim Verladen und bei der Ankunft zählt ein Scan des Ladungsträgers für alle Kisten
-- darauf. Ein Rollwagen darf Ware auch direkt tragen (gemischt wie die Kühlbox), eine Palette nur Kisten.
-- Ein Beipack ist eine IFCO-Kiste, die zu einer anderen Kiste gehört (kiste.beipack_zu_id) und gemischt sein darf.
--
-- Annahmen (bis Dominik etwas anderes sagt, im Vorschlag als Vorschlag genannt):
--   * Rollwagen gehören zu einem Service (pro Service ein Wagen, weitere von Hand). Papier-Etikett pro Service, keine fest
--     nummerierten Wagen.
--   * Eine Palette gehört zu einem Service, trägt aber Kisten aller Services desselben Anlasses (ein Transport, mehrere Spiele).
--   * TK und gekühlt auf demselben Ladungsträger: gelber Hinweis, keine Sperre.
--   * Die Temperatur-Stichprobe beim Palettieren (vor der Folie) gilt als Abfahrtstemperatur F 5.4 (Stufe verladen).
--   * Mass und Tara von Rollwagen sind nicht bekannt ([Tara]); Europalette mit Normmass 1200 × 800 × 144 mm, Tara offen.
--   * Rollwagen-Etiketten: Freitag 14:00 Uhr (Zürich) für die bestätigten Anlässe Mo–So der Folgewoche.
--
--  1. gebinde.art: rollwagen, palette; Gebinde «Rollwagen» und «Europalette»
--  2. kiste: traeger, auf_traeger_id, beipack_zu_id, eingerollt_am/von, bemerkung; Laufnummer pro Kisten und Ladungsträger
--  3. Trigger: Art der Kiste setzen; keine Beutel und Positionen direkt auf eine Palette
--  4. kiste_titel, etikett_kiste, kiste_stand, zpl_kiste
--  5. kiste_anlegen_intern, kiste_erstellen, beipack_erstellen
--  6. kiste_aufladen, kiste_abladen, palette_einrollen, palette_oeffnen
--  7. scan.stufe kontrolle, scan_erfassen (anlass.sicherheitskontrolle steht in Abschnitt 2)
--  8. kiste_aufloesen (Ladungsträger gibt die Kisten frei), transport_stichprobe nur Verladen und Ankunft
--  9. Views ladeliste und rollwagen_liste
-- 10. Rollwagen bereitstellen: Freitag 14:00 (pg_cron), beim Bestätigen eines Anlasses, von Hand
-- 11. «Heute»: Stand der Rollwagen-Etiketten bei der Freitags-Routine

-- 1. Gebinde -------------------------------------------------------------------------------------------------------
alter table public.gebinde drop constraint gebinde_art_check;
alter table public.gebinde add constraint gebinde_art_check check (art in ('ifco', 'kuehlbox', 'rollwagen', 'palette'));
comment on column public.gebinde.art is 'ifco: IFCO-Kiste, sortenrein. kuehlbox: isolierte Kühlbox, gemischt. rollwagen: Ladungsträger, trägt Kisten und Ware direkt (gemischt). palette: Ladungsträger, trägt nur Kisten.';

insert into public.gebinde (name, art, bemerkung) values
  ('Rollwagen', 'rollwagen',
   'Ladungsträger (Auftrag Dominik 05.12.2026): im Kühlraum steht alles auf Rollwagen; Kleinanlässe fahren auf dem Rollwagen zum Kunden. Mass, Tara und Höchstbeladung noch erfassen.')
on conflict (name) do nothing;
insert into public.gebinde (name, art, laenge_mm, breite_mm, hoehe_mm, bemerkung) values
  ('Europalette 1200 × 800 mm', 'palette', 1200, 800, 144,
   'Ladungsträger für den Transport zum Spengler Cup (Auftrag Dominik 05.12.2026): Kisten sammeln, mit Folie einrollen. Normmass EPAL; Tara und Höchstbeladung noch erfassen.')
on conflict (name) do nothing;

-- 2. Kiste ---------------------------------------------------------------------------------------------------------
alter table public.kiste add column traeger boolean not null default false;
alter table public.kiste add column auf_traeger_id uuid references public.kiste(id) on delete restrict;
alter table public.kiste add column beipack_zu_id uuid references public.kiste(id) on delete restrict;
alter table public.kiste add column eingerollt_am timestamptz;
alter table public.kiste add column eingerollt_von uuid references auth.users(id) on delete set null;
alter table public.kiste add column bemerkung text;
alter table public.kiste add constraint kiste_traeger_nicht_auf_traeger check (not (traeger and (auf_traeger_id is not null or beipack_zu_id is not null)));
alter table public.kiste add constraint kiste_nicht_auf_sich check (auf_traeger_id is distinct from id and beipack_zu_id is distinct from id);
alter table public.kiste add constraint kiste_eingerollt_nur_traeger check (eingerollt_am is null or traeger);
create index on public.kiste (auf_traeger_id);
create index on public.kiste (beipack_zu_id);
create index on public.kiste (eingerollt_von);
comment on column public.kiste.traeger is 'Ladungsträger (Rollwagen oder Palette), gesetzt aus der Art des Gebindes. Ladungsträger haben eine eigene Laufnummer im Spiel.';
comment on column public.kiste.auf_traeger_id is 'Rollwagen oder Palette, auf dem die Kiste steht. Verladen und Ankunft des Ladungsträgers gelten für die Kiste mit.';
comment on column public.kiste.beipack_zu_id is 'Beipack: diese Kiste gehört zu einer anderen Kiste (z.B. IFCO mit Kleinigkeiten zur Kühlbox) und darf gemischt sein.';
comment on column public.kiste.eingerollt_am is 'Palette mit Folie eingerollt: danach lässt sich keine Kiste mehr auf- oder abladen, bis die Palette geöffnet wird.';
comment on column public.kiste.bemerkung is 'Verlauf von Hand, z.B. warum eine eingerollte Palette wieder geöffnet wurde.';

-- Sicherheitskontrolle am Anlass (WEF): braucht etikett_kiste weiter unten.
alter table public.anlass add column sicherheitskontrolle boolean not null default false;
comment on column public.anlass.sicherheitskontrolle is 'Jede Kiste wird am Zugang einzeln kontrolliert (geröntgt, z.B. WEF Davos): Rollwagen statt eingerollter Palette, Scan «Kontrolle» pro Kiste, Kistenliste.';

-- Laufnummer: Kisten zählen für sich, Ladungsträger pro Gebinde («Kiste 3 von 8», «Rollwagen 1 von 1», «Palette 1 von 2»).
alter table public.kiste drop constraint kiste_service_id_laufnummer_key;
create unique index kiste_service_laufnummer_kiste on public.kiste (service_id, laufnummer) where not traeger;
create unique index kiste_service_laufnummer_traeger on public.kiste (service_id, gebinde_id, laufnummer) where traeger;

-- 3. Trigger -------------------------------------------------------------------------------------------------------
-- Ersetzt den Trigger der Kühlbox (gleicher Name, damit nichts umgehängt werden muss): Art der Kiste aus dem Gebinde;
-- nur eine IFCO ohne Beipack-Bezug ist sortenrein, alle anderen bekommen kein Produkt.
create or replace function public.kiste_kuehlbox_ohne_produkt()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_art text;
begin
  select g.art into v_art from gebinde g where g.id = new.gebinde_id;
  new.traeger := coalesce(v_art in ('rollwagen', 'palette'), false);
  if new.produkt_id is not null and (coalesce(v_art, 'ifco') <> 'ifco' or new.beipack_zu_id is not null) then
    new.produkt_id := null;
  end if;
  return new;
end
$$;
comment on function public.kiste_kuehlbox_ohne_produkt() is 'Setzt kiste.traeger aus der Art des Gebindes. Kühlbox, Rollwagen, Palette und Beipack sind nicht sortenrein: kiste.produkt_id bleibt leer.';

-- Auf eine Palette kommen nur Kisten, keine Beutel und keine abgehakten Positionen.
create function public.kiste_keine_ware_auf_palette()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kiste_id is not null and exists (select 1 from kiste k join gebinde g on g.id = k.gebinde_id where k.id = new.kiste_id and g.art = 'palette') then
    raise exception 'Auf eine Palette kommen nur Kisten: zuerst in eine Kiste packen und die Kiste aufladen.' using errcode = '23514';
  end if;
  return new;
end
$$;
comment on function public.kiste_keine_ware_auf_palette() is 'Verhindert Beutel und abgehakte Positionen direkt auf einer Palette.';
revoke execute on function public.kiste_keine_ware_auf_palette() from public, anon, authenticated;
create trigger keine_ware_auf_palette before insert or update of kiste_id on public.lagereinheit
for each row execute function public.kiste_keine_ware_auf_palette();
create trigger keine_ware_auf_palette before insert or update of kiste_id on public.packliste_abgehakt
for each row execute function public.kiste_keine_ware_auf_palette();

-- 4. Titel, Etikett, Stand, ZPL ----------------------------------------------------------------------------------------
create function public.kiste_titel(p_art text, p_laufnummer integer)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_art when 'kuehlbox' then 'Kühlbox ' when 'rollwagen' then 'Rollwagen ' when 'palette' then 'Palette ' else 'Kiste ' end || p_laufnummer;
$$;
comment on function public.kiste_titel(text, integer) is 'Anzeigename einer Kiste aus Art des Gebindes und Laufnummer: Kiste 3, Kühlbox 1, Rollwagen 1, Palette 2.';
grant execute on function public.kiste_titel(text, integer) to authenticated;
revoke execute on function public.kiste_titel(text, integer) from public, anon;

-- Spalten wie bisher, neue am Ende. produkt: Produkt der sortenreinen Kiste, sonst alle Produkte im Inhalt.
create or replace view public.etikett_kiste with (security_invoker = true) as
select ki.id as kiste_id, ki.code, ki.laufnummer, ki.zustand, ki.erstellt_am,
       (select count(*)::int from kiste x where x.service_id = ki.service_id and x.traeger = ki.traeger
           and (not ki.traeger or x.gebinde_id = ki.gebinde_id) and x.zustand <> 'aufgeloest') as kisten_im_spiel,
       ki.service_id, sv.name as service, sv.reihenfolge, sv.datum,
       sv.anlass_id, a.name as anlass, ml.name as menuelinie,
       ki.produkt_id,
       case when ki.produkt_id is not null then 'P' || lpad(p.nr::text, 4, '0')
            when pr.produkte = 1 then pr.erster_code end as produkt_code,
       coalesce(p.name, pr.namen) as produkt,
       coalesce(i.beutel, 0) as beutel, i.menge_text, i.fruehestes_datum, i.lagerung, coalesce(i.zu_klaeren, 0) as zu_klaeren,
       'https://gamma.atoll-os.com/e/?k=' || ki.code as qr_text,
       ki.gebinde_id, gb.name as gebinde, coalesce(gb.art, 'ifco') as gebinde_art, coalesce(pr.produkte, 0) as produkte,
       ki.traeger,
       kiste_titel(coalesce(gb.art, 'ifco'), ki.laufnummer) as titel,
       t.code as auf_traeger_code, kiste_titel(tg.art, t.laufnummer) as auf_traeger_titel,
       b.code as beipack_zu_code, kiste_titel(coalesce(bg.art, 'ifco'), b.laufnummer) as beipack_zu_titel,
       (select count(*)::int from kiste x where x.auf_traeger_id = ki.id and x.zustand <> 'aufgeloest') as kisten_auf,
       (select count(*)::int from kiste x where x.beipack_zu_id = ki.id and x.zustand <> 'aufgeloest') as beipacks,
       ki.eingerollt_am, a.ort, a.sicherheitskontrolle
from kiste ki
join service sv on sv.id = ki.service_id
join anlass a on a.id = sv.anlass_id
left join menuelinie ml on ml.id = sv.menuelinie_id
left join produkt p on p.id = ki.produkt_id
left join gebinde gb on gb.id = ki.gebinde_id
left join kiste t on t.id = ki.auf_traeger_id
left join gebinde tg on tg.id = t.gebinde_id
left join kiste b on b.id = ki.beipack_zu_id
left join gebinde bg on bg.id = b.gebinde_id
left join lateral (
  select count(distinct c.produkt_id)::int as produkte,
         string_agg(distinct pp.name, ', ') as namen,
         min('P' || lpad(pp.nr::text, 4, '0')) as erster_code
  from lagereinheit e join charge c on c.id = e.charge_id join produkt pp on pp.id = c.produkt_id
  where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
) pr on true
left join lateral (
  select sum(m.beutel)::int as beutel, string_agg(trim_scale(m.menge)::text || ' ' || m.einheit, ' + ' order by m.einheit) as menge_text,
         min(m.fruehestes) as fruehestes_datum, sum(m.zu_klaeren)::int as zu_klaeren,
         (select string_agg(distinct case when k.lager_tk then 'TK −18 °C' when k.lager_0_2 then '0–2 °C' when k.lager_trocken then 'Economat' end, ', ')
            from lagereinheit e join charge c on c.id = e.charge_id join komponente k on k.id = c.komponente_id
           where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')) as lagerung
  from (select e.einheit, count(*) as beutel, sum(e.menge) as menge,
               min(coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis)) as fruehestes,
               count(*) filter (where e.klaeren is not null) as zu_klaeren
        from lagereinheit e join charge c on c.id = e.charge_id
        where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
        group by e.einheit) m
) i on true;

comment on view public.etikett_kiste is 'Felder des Etiketts und Stand jeder Kiste, Kühlbox, jedes Rollwagens und jeder Palette. kisten_im_spiel zählt Kisten für sich und Ladungsträger pro Gebinde. kisten_auf: Kisten auf dem Ladungsträger; beipacks: Beipacks dieser Kiste.';

create or replace function public.kiste_stand(p_kiste uuid)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object('code', k.code, 'laufnummer', k.laufnummer, 'zustand', k.zustand,
                            'produkt_code', k.produkt_code, 'produkt', k.produkt, 'beutel', k.beutel, 'menge', k.menge_text,
                            'gebinde_art', k.gebinde_art, 'traeger', k.traeger, 'titel', k.titel, 'kisten_auf', k.kisten_auf,
                            'eingerollt', k.eingerollt_am is not null, 'auf_traeger', k.auf_traeger_titel)
  from etikett_kiste k where k.kiste_id = p_kiste;
$$;

-- Etikett 100 × 50 mm wie bisher. Kopf «ROLLWAGEN 1 VON 1»; ein Ladungsträger hat den Service als Titel und zählt im
-- Inhalt Kisten und Beutel; ein Beipack nennt die Kiste, zu der er gehört.
create or replace function public.zpl_kiste(p_kiste uuid)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  k etikett_kiste%rowtype;
  v_kopf text;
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

  v_kopf := case k.gebinde_art when 'kuehlbox' then 'KÜHLBOX ' when 'rollwagen' then 'ROLLWAGEN ' when 'palette' then 'PALETTE ' else 'KISTE ' end
            || k.laufnummer || ' VON ' || k.kisten_im_spiel;
  -- Ohne Inhalt (beim Anlegen) und bei Ladungsträgern steht der Service als Titel; sonst das Produkt.
  v_titel := case when k.traeger then k.service else coalesce(k.produkt, k.service) end;
  v_titel_h := case when length(v_titel) <= 22 then 64 when length(v_titel) <= 30 then 48 else 40 end;
  v_unter := case when k.traeger then concat_ws(' · ', 'Menülinie ' || k.menuelinie, zpl_datum(k.datum), k.ort)
                  else concat_ws(' · ', case when k.beipack_zu_titel is not null then 'Beipack zu ' || k.beipack_zu_titel end,
                                 'Menülinie ' || k.menuelinie, case when k.produkt is not null then k.service end, zpl_datum(k.datum)) end;
  v_inhalt := case when k.traeger then
                coalesce(nullif(concat_ws(', ', case when k.kisten_auf > 0 then k.kisten_auf || ' Kisten' end,
                                          case when k.beutel > 0 then k.beutel || ' Beutel' end), ''), 'leer, Inhalt folgt')
              when k.beutel > 0 then k.beutel || ' Beutel, ' || k.menge_text else 'leer, Inhalt folgt' end;
  if k.fruehestes_datum is not null then
    v_datum := '^FO395,262^GB240,104,104^FS' || E'\n'
      || '^FO409,272^A0N,22,22^FR^FDFRÜHESTES DATUM^FS' || E'\n'
      || '^FO409,300^A0N,46,46^FR^FD' || zpl_datum(k.fruehestes_datum) || '^FS' || E'\n';
  end if;

  return '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || '^FO24,18^A0N,24,24^FD' || zpl_feld(upper(k.anlass), 30) || '^FS' || E'\n'
    || '^FO400,18^FB376,1,0,R^A0N,24,24^FD' || v_kopf || '^FS' || E'\n'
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
comment on function public.zpl_kiste(uuid) is 'ZPL-Text des Etiketts einer Kiste, Kühlbox, eines Rollwagens oder einer Palette (100 × 50 mm, 203 dpi) aus etikett_kiste.';

-- 5. Anlegen -------------------------------------------------------------------------------------------------------
-- Gemeinsamer Kern ohne Rechteprüfung: für kiste_erstellen, beipack_erstellen und das automatische Bereitstellen der
-- Rollwagen (ohne angemeldeten Benutzer). Nicht über die Schnittstelle erreichbar.
create function public.kiste_anlegen_intern(p_service uuid, p_gebinde uuid, p_benutzer uuid)
returns kiste
language plpgsql
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_traeger boolean;
  v_code text;
  v_nr integer;
  v_kiste kiste%rowtype;
  versuch integer := 0;
begin
  select g.art in ('rollwagen', 'palette') into v_traeger from gebinde g where g.id = p_gebinde and g.aktiv;
  if not found then
    raise exception 'Gebinde nicht gefunden oder nicht aktiv.' using errcode = 'P0002';
  end if;
  -- Gleichzeitige Aufrufe für dasselbe Spiel nacheinander, damit die Laufnummern eindeutig bleiben.
  perform 1 from service s where s.id = p_service for update;
  if not found then
    raise exception 'Spiel nicht gefunden.' using errcode = 'P0002';
  end if;
  loop
    versuch := versuch + 1;
    select 'K-' || string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v_code from generate_series(1, 6);
    exit when not exists (select 1 from kiste k where k.code = v_code);
    if versuch > 20 then
      raise exception 'Kein freier Kistencode gefunden, bitte nochmals versuchen.' using errcode = '40001';
    end if;
  end loop;
  select coalesce(max(k.laufnummer), 0) + 1 into v_nr from kiste k where k.service_id = p_service and k.traeger = coalesce(v_traeger, false) and (not k.traeger or k.gebinde_id = p_gebinde);
  insert into kiste (service_id, code, laufnummer, gebinde_id, erstellt_von) values (p_service, v_code, v_nr, p_gebinde, p_benutzer)
  returning * into v_kiste;
  insert into druckauftrag (kiste_id, erstellt_von) values (v_kiste.id, p_benutzer);
  return v_kiste;
end
$$;
comment on function public.kiste_anlegen_intern(uuid, uuid, uuid) is 'Legt Kiste oder Ladungsträger mit Code, Laufnummer (Kisten für sich, Ladungsträger pro Gebinde) und Druckauftrag an. Ohne Rechteprüfung, nur für andere Funktionen.';
revoke execute on function public.kiste_anlegen_intern(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.kiste_erstellen(p_service uuid, p_gebinde uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gebinde uuid := p_gebinde;
  v_kiste kiste%rowtype;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  if v_gebinde is null then
    if (select count(*) from gebinde g where g.aktiv) <> 1 then
      raise exception 'Bitte das Gebinde der Kiste wählen.' using errcode = '22023';
    end if;
    select g.id into v_gebinde from gebinde g where g.aktiv;
  end if;
  v_kiste := kiste_anlegen_intern(p_service, v_gebinde, auth.uid());
  return jsonb_build_object('kiste_id', v_kiste.id, 'code', v_kiste.code, 'laufnummer', v_kiste.laufnummer,
                            'gebinde', (select g.name from gebinde g where g.id = v_gebinde),
                            'gebinde_art', (select g.art from gebinde g where g.id = v_gebinde), 'traeger', v_kiste.traeger);
end
$$;
comment on function public.kiste_erstellen(uuid, uuid) is 'Neue Kiste, Kühlbox, Rollwagen oder Palette für ein Spiel, mit Etikett in der Druckwarteschlange.';

create function public.beipack_erstellen(p_kiste text, p_gebinde uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_haupt kiste%rowtype;
  v_art text;
  v_neu kiste%rowtype;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_haupt from kiste k where k.code = substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}');
  if not found then
    raise exception 'Kiste nicht gefunden.' using errcode = 'P0002';
  end if;
  if v_haupt.traeger or v_haupt.beipack_zu_id is not null then
    raise exception 'Ein Beipack gehört zu einer Kiste oder Kühlbox, nicht zu einem Rollwagen, einer Palette oder einem anderen Beipack.' using errcode = '22023';
  end if;
  if v_haupt.zustand <> 'offen' then
    raise exception 'Die Kiste ist nicht mehr offen.' using errcode = '23514';
  end if;
  select g.art into v_art from gebinde g where g.id = p_gebinde and g.aktiv;
  if v_art is distinct from 'ifco' then
    raise exception 'Ein Beipack ist eine IFCO-Kiste: bitte eine IFCO-Grösse wählen.' using errcode = '22023';
  end if;
  v_neu := kiste_anlegen_intern(v_haupt.service_id, p_gebinde, auth.uid());
  update kiste set beipack_zu_id = v_haupt.id, auf_traeger_id = v_haupt.auf_traeger_id where id = v_neu.id;
  -- Das Etikett zeigt «Beipack zu …»: es wird erst gedruckt, wenn der Bezug steht (gleiche Transaktion).
  return jsonb_build_object('kiste_id', v_neu.id, 'code', v_neu.code, 'laufnummer', v_neu.laufnummer, 'gebinde_art', 'ifco',
                            'beipack_zu', kiste_titel((select g.art from gebinde g where g.id = v_haupt.gebinde_id), v_haupt.laufnummer));
end
$$;
comment on function public.beipack_erstellen(text, uuid) is 'Neue IFCO-Kiste als Beipack zu einer Kiste oder Kühlbox (gemischt erlaubt). Steht die Kiste auf einem Ladungsträger, kommt der Beipack mit drauf.';

-- 6. Aufladen, abladen, einrollen ----------------------------------------------------------------------------------------
create function public.kiste_aufladen(p_kiste text, p_traeger text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_t kiste%rowtype;
  v_t_art text;
  v_k_titel text;
  v_t_titel text;
  v_alt text;
  v_k_transport text;
  v_hinweise jsonb := '[]'::jsonb;
  v_kontrolle boolean;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_t from kiste k where k.code = substring(upper(btrim(coalesce(p_traeger, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  if not found then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'aufgeladen', false, 'meldung', 'Unbekannter Rollwagen oder unbekannte Palette.');
  end if;
  select g.art into v_t_art from gebinde g where g.id = v_t.gebinde_id;
  v_t_titel := kiste_titel(v_t_art, v_t.laufnummer);
  if not v_t.traeger then
    return jsonb_build_object('ergebnis', 'kein_traeger', 'farbe', 'rot', 'aufgeladen', false, 'meldung', v_t_titel || ' ist kein Rollwagen und keine Palette.');
  end if;
  select * into v_k from kiste k where k.code = substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  if not found then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'aufgeladen', false, 'meldung', 'Unbekannte Kiste.');
  end if;
  v_k_titel := kiste_titel((select g.art from gebinde g where g.id = v_k.gebinde_id), v_k.laufnummer);
  if v_k.traeger then
    return jsonb_build_object('ergebnis', 'traeger_auf_traeger', 'farbe', 'rot', 'aufgeladen', false,
                              'meldung', 'Ein Rollwagen oder eine Palette lässt sich nicht aufladen.');
  end if;
  if v_t.zustand <> 'offen' then
    return jsonb_build_object('ergebnis', 'traeger_nicht_offen', 'farbe', 'rot', 'aufgeladen', false,
                              'meldung', v_t_titel || ' ist nicht mehr offen (' || v_t.zustand || '): aufladen geht nur vor dem Verladen.');
  end if;
  if v_t.eingerollt_am is not null then
    return jsonb_build_object('ergebnis', 'eingerollt', 'farbe', 'rot', 'aufgeladen', false,
                              'meldung', v_t_titel || ' ist eingerollt: zuerst öffnen.');
  end if;
  if v_k.zustand <> 'offen' then
    return jsonb_build_object('ergebnis', 'kiste_nicht_offen', 'farbe', 'rot', 'aufgeladen', false,
                              'meldung', v_k_titel || ' ist nicht mehr offen (' || v_k.zustand || ').');
  end if;
  if v_t_art = 'rollwagen' and v_k.service_id <> v_t.service_id then
    return jsonb_build_object('ergebnis', 'anderes_spiel', 'farbe', 'rot', 'aufgeladen', false,
                              'meldung', v_k_titel || ' gehört zu einem anderen Service als ' || v_t_titel || '.');
  end if;
  if (select s.anlass_id from service s where s.id = v_k.service_id) <> (select s.anlass_id from service s where s.id = v_t.service_id) then
    return jsonb_build_object('ergebnis', 'anderer_anlass', 'farbe', 'rot', 'aufgeladen', false,
                              'meldung', v_k_titel || ' gehört zu einem anderen Anlass als ' || v_t_titel || '.');
  end if;
  if v_k.auf_traeger_id = v_t.id then
    return jsonb_build_object('ergebnis', 'schon_auf_traeger', 'farbe', 'gelb', 'aufgeladen', true,
                              'meldung', v_k_titel || ' steht schon auf ' || v_t_titel || '.', 'traeger', kiste_stand(v_t.id));
  end if;

  if v_k.auf_traeger_id is not null then
    select kiste_titel(g.art, k.laufnummer) into v_alt from kiste k join gebinde g on g.id = k.gebinde_id where k.id = v_k.auf_traeger_id;
    v_hinweise := v_hinweise || jsonb_build_object('code', 'umgeladen', 'text', 'Umgeladen von ' || v_alt || '.');
  end if;
  if not exists (select 1 from lagereinheit e where e.kiste_id = v_k.id and e.zustand = 'in_kiste')
     and not exists (select 1 from packliste_abgehakt pa where pa.kiste_id = v_k.id) then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'kiste_leer', 'text', v_k_titel || ' ist leer.');
  end if;
  select g.transportart into v_k_transport from kiste_gewicht g where g.kiste_id = v_k.id;
  if v_k_transport is not null and exists (
       select 1 from kiste x join kiste_gewicht g on g.kiste_id = x.id
       where x.auf_traeger_id = v_t.id and x.zustand <> 'aufgeloest' and g.transportart is not null
         and (g.transportart = 'tiefgekühlt') <> (v_k_transport = 'tiefgekühlt')) then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'tk_gemischt', 'text', 'TK und gekühlt auf demselben Ladungsträger.');
  end if;
  select a.sicherheitskontrolle into v_kontrolle from service s join anlass a on a.id = s.anlass_id where s.id = v_t.service_id;
  if v_t_art = 'palette' and v_kontrolle then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'sicherheitskontrolle',
      'text', 'Sicherheitskontrolle: jede Kiste wird einzeln geröntgt. Besser im Rollwagen transportieren als auf einer eingerollten Palette.');
  end if;

  update kiste set auf_traeger_id = v_t.id where id = v_k.id;
  -- Beipacks fahren mit ihrer Kiste.
  update kiste set auf_traeger_id = v_t.id where beipack_zu_id = v_k.id and zustand = 'offen';

  return jsonb_build_object('ergebnis', 'aufgeladen', 'farbe', case when jsonb_array_length(v_hinweise) > 0 then 'gelb' else 'gruen' end,
                            'aufgeladen', true, 'hinweise', v_hinweise,
                            'meldung', v_k_titel || ' auf ' || v_t_titel || ' geladen.', 'traeger', kiste_stand(v_t.id));
end
$$;
comment on function public.kiste_aufladen(text, text) is 'Kiste auf einen Rollwagen (gleicher Service) oder eine Palette (gleicher Anlass) laden. Beipacks kommen mit. Ergebnis rot, gelb oder grün als Antwort.';

create function public.kiste_abladen(p_kiste text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_t kiste%rowtype;
  v_titel text;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_k from kiste k where k.code = substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  if not found then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'meldung', 'Unbekannte Kiste.');
  end if;
  v_titel := kiste_titel((select g.art from gebinde g where g.id = v_k.gebinde_id), v_k.laufnummer);
  if v_k.auf_traeger_id is null then
    return jsonb_build_object('ergebnis', 'nicht_auf_traeger', 'farbe', 'gelb', 'meldung', v_titel || ' steht auf keinem Rollwagen und keiner Palette.');
  end if;
  select * into v_t from kiste k where k.id = v_k.auf_traeger_id for update;
  if v_t.zustand <> 'offen' or v_t.eingerollt_am is not null then
    return jsonb_build_object('ergebnis', 'traeger_zu', 'farbe', 'rot',
                              'meldung', 'Abladen geht nur, solange der Ladungsträger offen und nicht eingerollt ist.');
  end if;
  update kiste set auf_traeger_id = null where id = v_k.id;
  return jsonb_build_object('ergebnis', 'abgeladen', 'farbe', 'gruen', 'meldung', v_titel || ' abgeladen.', 'traeger', kiste_stand(v_t.id));
end
$$;
comment on function public.kiste_abladen(text) is 'Kiste wieder vom Rollwagen oder von der Palette nehmen, solange der Ladungsträger offen und nicht eingerollt ist.';

create function public.palette_einrollen(p_palette text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t kiste%rowtype;
  v_art text;
  v_n integer;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_t from kiste k where k.code = substring(upper(btrim(coalesce(p_palette, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  select g.art into v_art from gebinde g where g.id = v_t.gebinde_id;
  if v_t.id is null or v_art is distinct from 'palette' then
    return jsonb_build_object('ergebnis', 'keine_palette', 'farbe', 'rot', 'meldung', 'Das ist keine Palette.');
  end if;
  if v_t.zustand <> 'offen' then
    return jsonb_build_object('ergebnis', 'traeger_nicht_offen', 'farbe', 'rot', 'meldung', 'Palette ' || v_t.laufnummer || ' ist schon ' || v_t.zustand || '.');
  end if;
  if v_t.eingerollt_am is not null then
    return jsonb_build_object('ergebnis', 'schon_eingerollt', 'farbe', 'gelb', 'meldung', 'Palette ' || v_t.laufnummer || ' ist schon eingerollt.', 'traeger', kiste_stand(v_t.id));
  end if;
  select count(*) into v_n from kiste k where k.auf_traeger_id = v_t.id and k.zustand <> 'aufgeloest';
  if v_n = 0 then
    return jsonb_build_object('ergebnis', 'leer', 'farbe', 'rot', 'meldung', 'Palette ' || v_t.laufnummer || ' ist leer: zuerst Kisten aufladen.');
  end if;
  update kiste set eingerollt_am = now(), eingerollt_von = auth.uid() where id = v_t.id;
  return jsonb_build_object('ergebnis', 'eingerollt', 'farbe', 'gruen',
                            'meldung', 'Palette ' || v_t.laufnummer || ' eingerollt: ' || v_n || ' Kisten.', 'traeger', kiste_stand(v_t.id));
end
$$;
comment on function public.palette_einrollen(text) is 'Palette mit Folie eingerollt: Kisten sind fixiert, auf- und abladen gesperrt bis zum Öffnen.';

create function public.palette_oeffnen(p_palette text, p_grund text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t kiste%rowtype;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_grund, ''))) < 3 then
    raise exception 'Bitte den Grund angeben, warum die Palette geöffnet wird.' using errcode = '22023';
  end if;
  select * into v_t from kiste k where k.code = substring(upper(btrim(coalesce(p_palette, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  if v_t.id is null or v_t.eingerollt_am is null then
    return jsonb_build_object('ergebnis', 'nicht_eingerollt', 'farbe', 'gelb', 'meldung', 'Die Palette ist nicht eingerollt.');
  end if;
  update kiste set eingerollt_am = null, eingerollt_von = null,
         bemerkung = concat_ws(E'\n', bemerkung, to_char(now() at time zone 'Europe/Zurich', 'DD.MM.YYYY HH24:MI') || ' geöffnet: ' || left(btrim(p_grund), 200))
  where id = v_t.id;
  return jsonb_build_object('ergebnis', 'geoeffnet', 'farbe', 'gruen', 'meldung', 'Palette ' || v_t.laufnummer || ' geöffnet.', 'traeger', kiste_stand(v_t.id));
end
$$;
comment on function public.palette_oeffnen(text, text) is 'Eingerollte Palette wieder öffnen (mit Grund in kiste.bemerkung), z.B. um eine Kiste zu tauschen.';

-- 7. Sicherheitskontrolle und Scan ---------------------------------------------------------------------------------------

alter table public.scan drop constraint scan_stufe_check;
alter table public.scan add constraint scan_stufe_check check (stufe in ('verladen', 'angekommen', 'kontrolle'));
comment on column public.scan.stufe is 'verladen, angekommen oder kontrolle (Sicherheitskontrolle am Zugang, ändert den Zustand der Kiste nicht).';

-- Verladen, Ankunft, Kontrolle. Neu: Ein Ladungsträger nimmt seine Kisten mit (je eine Scan-Zeile pro Kiste, Ergebnis
-- ok, damit Stichprobe und Verlauf stimmen); Beipacks melden sich, wenn ihre Kiste ohne sie gescannt wird.
create or replace function public.scan_erfassen(p_code text, p_service uuid, p_stufe text, p_scan_nummer uuid, p_quelle text, p_zeitpunkt timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_benutzer uuid := auth.uid();
  v_zeit timestamptz := least(coalesce(p_zeitpunkt, now()), now());
  v_alt jsonb;
  v_text text := upper(btrim(coalesce(p_code, '')));
  v_code text;
  v_kiste kiste%rowtype;
  v_art text;
  v_titel text;
  v_anlass uuid;
  v_ergebnis text;
  v_farbe text;
  v_meldung text;
  v_hinweise jsonb := '[]'::jsonb;
  v_antwort jsonb;
  v_offen integer;
  v_nach text[];
  v_n integer := 0;
  v_x record;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Scannen.' using errcode = '42501';
  end if;
  if p_stufe is null or p_stufe not in ('verladen', 'angekommen', 'kontrolle') then
    raise exception 'Stufe: verladen, angekommen oder kontrolle.' using errcode = '22023';
  end if;
  if p_quelle is null or p_quelle not in ('ios', 'web') then
    raise exception 'Quelle: ios oder web.' using errcode = '22023';
  end if;
  if p_scan_nummer is null then
    raise exception 'Scan-Nummer fehlt.' using errcode = '22023';
  end if;
  -- Gleichzeitige Scans desselben Spiels nacheinander (zwei Geräte, doppelt gesendete Scans).
  select s.anlass_id into v_anlass from service s where s.id = p_service for update;
  if not found then
    raise exception 'Spiel nicht gefunden.' using errcode = 'P0002';
  end if;
  select s.antwort into v_alt from scan s where s.scan_nummer = p_scan_nummer;
  if found then
    return v_alt || jsonb_build_object('wiederholt', true);
  end if;

  -- Zustände, die in dieser Stufe als «schon gescannt» gelten.
  v_nach := case p_stufe when 'verladen' then array['verladen', 'angekommen', 'abgeschlossen'] else array['angekommen', 'abgeschlossen'] end;

  -- Der Code steht allein oder in der Adresse des QR-Codes (…/e/?k=K-XXXXXX).
  v_code := substring(v_text from 'K-[A-HJKMNP-Z2-9]{6}');
  if v_code is not null then
    select * into v_kiste from kiste k where k.code = v_code for update;
  end if;
  if v_kiste.id is not null then
    select g.art into v_art from gebinde g where g.id = v_kiste.gebinde_id;
    v_titel := kiste_titel(coalesce(v_art, 'ifco'), v_kiste.laufnummer);
  end if;

  if v_kiste.id is null then
    v_ergebnis := 'unbekannt'; v_farbe := 'rot'; v_meldung := 'Unbekannter Code.';
  elsif (not v_kiste.traeger and v_kiste.service_id <> p_service)
     or (v_kiste.traeger and (select s.anlass_id from service s where s.id = v_kiste.service_id) <> v_anlass) then
    v_ergebnis := 'anderes_spiel'; v_farbe := 'rot';
    v_meldung := v_titel || ' gehört zu einem anderen Spiel (' || (select s.name from service s where s.id = v_kiste.service_id) || ').';
  elsif v_kiste.zustand in ('abgeschlossen', 'aufgeloest') then
    v_ergebnis := 'kiste_nicht_offen'; v_farbe := 'rot';
    v_meldung := v_titel || ' ist ' || case v_kiste.zustand when 'abgeschlossen' then 'abgeschlossen' else 'aufgelöst' end || '.';
  elsif p_stufe = 'kontrolle' then
    if v_kiste.traeger then
      v_ergebnis := 'traeger_kontrolle'; v_farbe := 'rot';
      v_meldung := 'Bei der Kontrolle wird jede Kiste einzeln gescannt, nicht ' || v_titel || '.';
    elsif exists (select 1 from scan s where s.kiste_id = v_kiste.id and s.stufe = 'kontrolle' and s.ergebnis = 'ok') then
      v_ergebnis := 'schon_gescannt'; v_farbe := 'rot'; v_meldung := v_titel || ' ist schon kontrolliert.';
    else
      v_ergebnis := 'ok'; v_farbe := 'gruen'; v_meldung := v_titel || ' kontrolliert.';
      if not exists (select 1 from lagereinheit e where e.kiste_id = v_kiste.id and e.zustand = 'in_kiste') then
        v_hinweise := v_hinweise || jsonb_build_object('code', 'kiste_leer', 'text', v_titel || ' ist leer.');
      end if;
      if v_kiste.zustand = 'offen' then
        v_hinweise := v_hinweise || jsonb_build_object('code', 'nicht_verladen', 'text', v_titel || ' wurde beim Verladen nicht gescannt.');
      end if;
    end if;
  elsif v_kiste.zustand = any (v_nach) then
    v_ergebnis := 'schon_gescannt'; v_farbe := 'rot'; v_meldung := v_titel || ' ist schon gescannt.';
  else
    v_ergebnis := 'ok'; v_farbe := 'gruen';
    if v_kiste.traeger then
      -- Alle Kisten auf dem Ladungsträger, die in dieser Stufe noch nicht gescannt sind, gehen mit.
      for v_x in select k.id, k.service_id from kiste k
                 where k.auf_traeger_id = v_kiste.id and k.zustand not in ('aufgeloest', 'abgeschlossen') and not (k.zustand = any (v_nach))
                 for update loop
        update kiste set zustand = p_stufe where id = v_x.id;
        insert into scan (scan_nummer, quelle, service_id, stufe, code, kiste_id, ergebnis, antwort, zeitpunkt, benutzer)
        values (gen_random_uuid(), p_quelle, v_x.service_id, p_stufe, v_kiste.code, v_x.id, 'ok',
                jsonb_build_object('ergebnis', 'ok', 'zaehlt', true, 'ueber', v_kiste.code, 'meldung', 'Mit ' || v_titel || ' gescannt.'), v_zeit, v_benutzer);
        v_n := v_n + 1;
      end loop;
      v_meldung := v_titel || case p_stufe when 'verladen' then ' verladen: ' else ' angekommen: ' end || v_n || case when v_n = 1 then ' Kiste.' else ' Kisten.' end;
      if v_n = 0 and not exists (select 1 from lagereinheit e where e.kiste_id = v_kiste.id and e.zustand = 'in_kiste') then
        v_hinweise := v_hinweise || jsonb_build_object('code', 'kiste_leer', 'text', v_titel || ' ist leer.');
      end if;
      if p_stufe = 'verladen' and v_art = 'palette' and v_kiste.eingerollt_am is null then
        v_hinweise := v_hinweise || jsonb_build_object('code', 'nicht_eingerollt', 'text', v_titel || ' ist noch nicht eingerollt.');
      end if;
    else
      v_meldung := v_titel || case p_stufe when 'verladen' then ' verladen.' else ' angekommen.' end;
      if not exists (select 1 from lagereinheit e where e.kiste_id = v_kiste.id and e.zustand = 'in_kiste') then
        v_hinweise := v_hinweise || jsonb_build_object('code', 'kiste_leer', 'text', 'Kiste ist leer.');
      end if;
      -- Beipacks dieser Kiste, die noch fehlen; oder die Kiste, zu der dieser Beipack gehört.
      for v_x in select kiste_titel('ifco', b.laufnummer) as titel, b.code from kiste b
                 where b.beipack_zu_id = v_kiste.id and b.zustand not in ('aufgeloest', 'abgeschlossen') and not (b.zustand = any (v_nach)) loop
        v_hinweise := v_hinweise || jsonb_build_object('code', 'beipack_fehlt', 'text', 'Beipack ' || v_x.titel || ' (' || v_x.code || ') gehört dazu, noch nicht gescannt.');
      end loop;
      if v_kiste.beipack_zu_id is not null then
        select kiste_titel(g.art, h.laufnummer) as titel, h.zustand into v_x from kiste h join gebinde g on g.id = h.gebinde_id where h.id = v_kiste.beipack_zu_id;
        if not (v_x.zustand = any (v_nach)) and v_x.zustand <> 'aufgeloest' then
          v_hinweise := v_hinweise || jsonb_build_object('code', 'hauptkiste_fehlt', 'text', 'Beipack zu ' || v_x.titel || ', die noch nicht gescannt ist.');
        end if;
      end if;
    end if;
    if p_stufe = 'angekommen' and v_kiste.zustand = 'offen' then
      v_hinweise := v_hinweise || jsonb_build_object('code', 'nicht_verladen', 'text', v_titel || ' wurde beim Verladen nicht gescannt.');
    end if;
    if p_stufe = 'verladen' then
      select count(*) into v_offen from packliste p where p.service_id = p_service and p.status in ('offen', 'ohne_soll');
      if v_offen > 0 then
        v_hinweise := v_hinweise || jsonb_build_object('code', 'soll_offen', 'text', 'Soll des Spiels ist noch nicht gepackt: ' || v_offen || ' Produkte offen.');
      end if;
    end if;
    update kiste set zustand = p_stufe where id = v_kiste.id;
  end if;
  if v_ergebnis = 'ok' and jsonb_array_length(v_hinweise) > 0 then
    v_farbe := 'gelb';
  end if;

  v_antwort := jsonb_build_object('ergebnis', v_ergebnis, 'farbe', v_farbe, 'zaehlt', v_ergebnis = 'ok', 'meldung', v_meldung, 'hinweise', v_hinweise,
    'kiste', case when v_kiste.id is not null then kiste_stand(v_kiste.id) end,
    'mitgenommen', v_n,
    -- Stand der Stufe im Spiel: «14 von 18 Kisten» (Kisten ohne Ladungsträger) und «1 von 2 Ladungsträgern».
    'kisten_gescannt', case when p_stufe = 'kontrolle'
                         then (select count(distinct s.kiste_id) from scan s join kiste k on k.id = s.kiste_id
                               where k.service_id = p_service and s.stufe = 'kontrolle' and s.ergebnis = 'ok' and k.zustand <> 'aufgeloest') + case when v_ergebnis = 'ok' then 1 else 0 end
                         else (select count(*) from kiste k where k.service_id = p_service and not k.traeger and k.zustand = any (v_nach)) end,
    'kisten_total', (select count(*) from kiste k where k.service_id = p_service and not k.traeger and k.zustand <> 'aufgeloest'),
    'traeger_gescannt', (select count(*) from kiste k where k.service_id = p_service and k.traeger and k.zustand = any (v_nach)),
    'traeger_total', (select count(*) from kiste k where k.service_id = p_service and k.traeger and k.zustand <> 'aufgeloest'));
  insert into scan (scan_nummer, quelle, service_id, stufe, code, kiste_id, ergebnis, antwort, zeitpunkt, benutzer)
  values (p_scan_nummer, p_quelle, p_service, p_stufe, left(btrim(coalesce(p_code, '')), 500), v_kiste.id, v_ergebnis, v_antwort, v_zeit, v_benutzer);
  return v_antwort;
end
$$;
comment on function public.scan_erfassen(text, uuid, text, uuid, text, timestamptz) is 'Scan beim Verladen, bei der Ankunft oder bei der Sicherheitskontrolle. Ein Rollwagen oder eine Palette nimmt die Kisten darauf mit. Ergebnis als Antwort (grün, gelb, rot), jeder Scan wird gespeichert.';

-- 8. Auflösen, Stichprobe -------------------------------------------------------------------------------------------
create or replace function public.kiste_aufloesen(p_kiste text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_benutzer uuid := auth.uid();
  v_kiste kiste%rowtype;
  v_n integer;
  v_frei integer;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_kiste from kiste k where k.code = upper(btrim(p_kiste)) for update;
  if not found then
    raise exception 'Kiste nicht gefunden.' using errcode = 'P0002';
  end if;
  if v_kiste.zustand not in ('offen', 'angekommen') then
    raise exception 'Auflösen geht nur, solange die Kiste offen oder angekommen ist (Zustand: %).', v_kiste.zustand using errcode = '23514';
  end if;
  with aus as (
    update lagereinheit set zustand = 'im_lager', kiste_id = null, klaeren = null
    where kiste_id = v_kiste.id and zustand = 'in_kiste' returning id
  ), bew as (
    insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, kiste_id)
    select id, 'ausgepackt', 'Kiste aufgelöst', v_benutzer, v_kiste.id from aus returning 1
  )
  select count(*) into v_n from bew;
  -- Ein aufgelöster Ladungsträger gibt seine Kisten frei; Beipacks einer aufgelösten Kiste stehen danach für sich.
  with frei as (update kiste set auf_traeger_id = null where auf_traeger_id = v_kiste.id returning 1) select count(*) into v_frei from frei;
  update kiste set beipack_zu_id = null where beipack_zu_id = v_kiste.id;
  update kiste set zustand = 'aufgeloest', produkt_id = null, eingerollt_am = null where id = v_kiste.id;
  delete from druckauftrag d where d.kiste_id = v_kiste.id and d.status = 'offen';
  return jsonb_build_object('code', v_kiste.code, 'zustand', 'aufgeloest', 'beutel', v_n, 'kisten_frei', v_frei);
end
$$;

-- Stichprobe F 5.4 nur für Verladen und Ankunft (Scans der Kontrolle zählen nicht).
create or replace view public.transport_stichprobe with (security_invoker = true) as
with gescannt as (
  select s.service_id, s.stufe, g.transportart, count(distinct s.kiste_id)::int as kisten
  from scan s join kiste_gewicht g on g.kiste_id = s.kiste_id
  where s.ergebnis = 'ok' and g.transportart is not null and s.stufe in ('verladen', 'angekommen')
  group by s.service_id, s.stufe, g.transportart
), gemessen as (
  select m.service_id, m.stufe, m.transportart, count(distinct m.kiste_id)::int as kisten, bool_or(m.abweichung) as abweichung
  from transporttemperatur m
  where m.storniert_am is null and m.transportart is not null
  group by m.service_id, m.stufe, m.transportart
)
select coalesce(g.service_id, m.service_id) as service_id, coalesce(g.stufe, m.stufe) as stufe,
       coalesce(g.transportart, m.transportart) as transportart,
       coalesce(g.kisten, 0) as kisten_gescannt, coalesce(m.kisten, 0) as kisten_gemessen, 1 as soll,
       case when coalesce(m.abweichung, false) then 'abweichung' when coalesce(m.kisten, 0) = 0 then 'offen' else 'ok' end as status
from gescannt g
full join gemessen m on m.service_id = g.service_id and m.stufe = g.stufe and m.transportart = g.transportart;

-- 9. Ladeliste und Rollwagen ----------------------------------------------------------------------------------------
-- Eine Zeile pro Kiste und Ladungsträger (ohne aufgelöste): für Palettenschein, Kistenliste der Sicherheitskontrolle
-- und die Übersicht auf der Packliste. Brutto eines Ladungsträgers = eigene Ware + Kisten darauf + Tara, leer, sobald
-- ein Teil fehlt.
create view public.ladeliste with (security_invoker = true) as
select k.kiste_id, k.code, k.titel, k.laufnummer, k.gebinde, k.gebinde_art, k.traeger, k.zustand,
       k.service_id, k.service, k.datum, k.reihenfolge, k.anlass_id, k.anlass, k.ort, k.sicherheitskontrolle,
       k.produkt, k.produkt_code, k.beutel, k.menge_text, k.lagerung, k.fruehestes_datum,
       k.auf_traeger_code, k.auf_traeger_titel, k.beipack_zu_code, k.beipack_zu_titel, k.kisten_auf, k.eingerollt_am,
       (select string_agg(z.name, ', ' order by z.name) from packliste_abgehakt pa join komponente_zuteilung z on z.id = pa.komponente_id
         where pa.kiste_id = k.kiste_id) as abgehakt,
       g.transportart, g.netto_kg,
       case when not k.traeger then g.brutto_kg
            when x.ohne_brutto = 0 and g.tara_kg is not null and (g.beutel = 0 or g.brutto_kg is not null)
              then round(coalesce(case when g.beutel > 0 then g.brutto_kg end, g.tara_kg) + x.kisten_brutto, 3) end as brutto_kg,
       (select min(s.zeitpunkt) from scan s where s.kiste_id = k.kiste_id and s.stufe = 'kontrolle' and s.ergebnis = 'ok') as kontrolliert_am,
       case when k.traeger then concat_ws('; ',
              k.kisten_auf || ' Kisten darauf' || case when x.kisten_auf_gewicht > 0 then ' (' || trim_scale(x.kisten_brutto) || ' kg mit Tara der Kisten)' else '' end
                || case when x.ohne_brutto > 0 then ', davon ' || x.ohne_brutto || ' ohne Gewicht' else '' end,
              case when g.beutel > 0 then g.beutel || ' Beutel direkt darauf (' || trim_scale(g.netto_kg) || ' kg)' end,
              case when g.tara_kg is null then 'Tara [Gewicht] am Gebinde ' || coalesce(k.gebinde, '') || ' nicht erfasst' else 'Tara ' || trim_scale(g.tara_kg) || ' kg' end,
              case when g.liter_annahme then 'Annahme: 1 l = 1 kg' end)
            else g.herleitung end as herleitung,
       -- Gewicht ohne Tara des Ladungsträgers: Kisten (mit ihrer Tara) und Ware direkt darauf. Leer, sobald eine Kiste ohne Gewicht ist.
       case when not k.traeger then g.brutto_kg
            when x.ohne_brutto = 0 then round(x.kisten_brutto + coalesce(g.netto_kg, 0), 3) end as ladung_kg,
       g.tara_kg
from etikett_kiste k
join kiste_gewicht g on g.kiste_id = k.kiste_id
left join lateral (
  select coalesce(sum(gg.brutto_kg), 0) as kisten_brutto,
         count(*) filter (where gg.brutto_kg is null and gg.beutel > 0)::int as ohne_brutto,
         count(*) filter (where gg.brutto_kg is not null)::int as kisten_auf_gewicht
  from kiste xk join kiste_gewicht gg on gg.kiste_id = xk.id
  where xk.auf_traeger_id = k.kiste_id and xk.zustand <> 'aufgeloest'
) x on k.traeger
where k.zustand <> 'aufgeloest';
comment on view public.ladeliste is 'Ladeliste: jede Kiste und jeder Ladungsträger mit Inhalt, abgehakten Positionen, Ladungsträger, Beipack, Gewicht und Kontroll-Scan. brutto_kg eines Ladungsträgers = Kisten mit ihrer Tara + Ware direkt darauf + Tara des Ladungsträgers; ladung_kg = dasselbe ohne Tara des Ladungsträgers.';

-- Packliste: «in Rollwagen 1» statt «in Kiste 1» (gleiche Benennung wie überall).
do $$
declare v text := pg_get_viewdef('public.packliste_position'::regclass); n text;
begin
  n := regexp_replace(v, $r$CASE\s+WHEN \(g\.art = 'kuehlbox'::text\) THEN 'Kühlbox '::text\s+ELSE 'Kiste '::text\s+END \|\| ki\.laufnummer$r$, 'kiste_titel(g.art, ki.laufnummer)', 'g');
  if (length(v) - length(n)) < 100 then raise exception 'packliste_position: Stelle nicht gefunden'; end if;
  execute 'create or replace view public.packliste_position with (security_invoker = true) as ' || n;
end $$;

-- Rollwagen pro Service bestätigter Anlässe, mit Stand des Etiketts. Services ohne Rollwagen stehen mit leerem Code.
create view public.rollwagen_liste with (security_invoker = true) as
select sv.id as service_id, sv.name as service, sv.datum, sv.reihenfolge, a.id as anlass_id, a.name as anlass, a.ort, a.gaeste,
       k.id as kiste_id, k.code, k.laufnummer, k.zustand, k.erstellt_am,
       d.id as druckauftrag_id, d.status as druck_status, d.gedruckt_am, d.fehler as druck_fehler,
       (select count(*)::int from kiste x where x.auf_traeger_id = k.id and x.zustand <> 'aufgeloest') as kisten_auf,
       (select count(*)::int from lagereinheit e where e.kiste_id = k.id and e.zustand = 'in_kiste') as beutel
from service sv
join anlass a on a.id = sv.anlass_id and a.status in ('bestaetigt', 'durchgefuehrt')
left join kiste k on k.service_id = sv.id and k.zustand <> 'aufgeloest'
                 and exists (select 1 from gebinde g where g.id = k.gebinde_id and g.art = 'rollwagen')
left join lateral (select dd.* from druckauftrag dd where dd.kiste_id = k.id order by dd.erstellt_am desc limit 1) d on true
where sv.datum is not null;
comment on view public.rollwagen_liste is 'Rollwagen pro Service bestätigter Anlässe mit dem letzten Druckauftrag des Etiketts. code leer: noch kein Rollwagen.';

-- 10. Rollwagen bereitstellen --------------------------------------------------------------------------------------------
-- Pro Service bestätigter Anlässe im Zeitraum ein Rollwagen mit Etikett, sofern noch keiner da ist (aufgelöste zählen nicht).
create function public.rollwagen_bereitstellen(p_von date, p_bis date, p_anlass uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gebinde uuid;
  v_sv record;
  v_n integer := 0;
begin
  select g.id into v_gebinde from gebinde g where g.art = 'rollwagen' and g.aktiv order by g.name limit 1;
  if v_gebinde is null then
    return 0;
  end if;
  for v_sv in
    select sv.id from service sv join anlass a on a.id = sv.anlass_id
    where a.status = 'bestaetigt' and sv.datum between p_von and p_bis and (p_anlass is null or a.id = p_anlass)
      and not exists (select 1 from kiste k join gebinde g on g.id = k.gebinde_id
                      where k.service_id = sv.id and g.art = 'rollwagen' and k.zustand <> 'aufgeloest')
    order by sv.datum, sv.reihenfolge
  loop
    perform kiste_anlegen_intern(v_sv.id, v_gebinde, auth.uid());
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;
comment on function public.rollwagen_bereitstellen(date, date, uuid) is 'Legt pro Service bestätigter Anlässe im Zeitraum einen Rollwagen an und druckt sein Etikett, wenn noch keiner da ist. Ohne Rechteprüfung, nur für andere Funktionen.';
revoke execute on function public.rollwagen_bereitstellen(date, date, uuid) from public, anon, authenticated;

-- Bis zu welchem Tag Rollwagen schon stehen sollen: ab Freitag die ganze Folgewoche, sonst die laufende Woche.
create function public.rollwagen_bis(p_tag date)
returns date
language sql
immutable
as $$
  select case when extract(isodow from p_tag) >= 5 then p_tag + (14 - extract(isodow from p_tag)::int) else p_tag + (7 - extract(isodow from p_tag)::int) end;
$$;
comment on function public.rollwagen_bis(date) is 'Letzter Tag, für den Rollwagen bereitstehen: ab Freitag der Sonntag der Folgewoche, sonst der Sonntag der laufenden Woche.';

-- Von pg_cron jeden Freitag aufgerufen (12 und 13 Uhr UTC); läuft nur, wenn es in Zürich 14 Uhr ist (Sommer- und Winterzeit).
create function public.rollwagen_freitag()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jetzt timestamp := now() at time zone 'Europe/Zurich';
begin
  if extract(isodow from v_jetzt) <> 5 or extract(hour from v_jetzt) <> 14 then
    return 0;
  end if;
  return rollwagen_bereitstellen(v_jetzt::date + 3, v_jetzt::date + 9);
end
$$;
comment on function public.rollwagen_freitag() is 'Freitag 14:00 Uhr (Zürich): Rollwagen mit Etikett für die bestätigten Anlässe Mo–So der Folgewoche (Auftrag Dominik 05.12.2026).';
revoke execute on function public.rollwagen_freitag() from public, anon, authenticated;

-- Von Hand (Knopf auf der Seite Rollwagen): bis Ende der laufenden Woche, ab Freitag bis Ende der Folgewoche.
create function public.rollwagen_jetzt()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_heute date := (now() at time zone 'Europe/Zurich')::date;
  v_n integer;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  v_n := rollwagen_bereitstellen(v_heute, rollwagen_bis(v_heute));
  return jsonb_build_object('angelegt', v_n, 'bis', rollwagen_bis(v_heute),
    'meldung', case when v_n = 0 then 'Alle Services bis ' || to_char(rollwagen_bis(v_heute), 'DD.MM.') || ' haben schon einen Rollwagen.'
                    else v_n || case when v_n = 1 then ' Rollwagen angelegt' else ' Rollwagen angelegt' end || ', Etiketten in der Druckwarteschlange.' end);
end
$$;
comment on function public.rollwagen_jetzt() is 'Fehlende Rollwagen bis Ende Woche (ab Freitag bis Ende der Folgewoche) anlegen und Etiketten drucken.';

-- Wird ein Anlass bestätigt oder kommt ein Service dazu, druckt das Etikett sofort, wenn die Wagen für diese Woche
-- schon bereitstehen. Wird die Bestätigung zurückgenommen, lösen sich leere Rollwagen auf.
create function public.rollwagen_anlass_geaendert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_heute date := (now() at time zone 'Europe/Zurich')::date;
begin
  if new.status = 'bestaetigt' and old.status is distinct from 'bestaetigt' then
    perform rollwagen_bereitstellen(v_heute, rollwagen_bis(v_heute), new.id);
  elsif old.status = 'bestaetigt' and new.status in ('offerte', 'option') then
    update kiste k set zustand = 'aufgeloest'
    from service sv, gebinde g
    where sv.id = k.service_id and sv.anlass_id = new.id and g.id = k.gebinde_id and g.art = 'rollwagen' and k.zustand = 'offen'
      and not exists (select 1 from lagereinheit e where e.kiste_id = k.id and e.zustand = 'in_kiste')
      and not exists (select 1 from kiste x where x.auf_traeger_id = k.id and x.zustand <> 'aufgeloest')
      and not exists (select 1 from packliste_abgehakt pa where pa.kiste_id = k.id);
    delete from druckauftrag d using kiste k, service sv
    where d.kiste_id = k.id and k.service_id = sv.id and sv.anlass_id = new.id and k.zustand = 'aufgeloest' and d.status = 'offen';
  end if;
  return null;
end
$$;
revoke execute on function public.rollwagen_anlass_geaendert() from public, anon, authenticated;
create trigger rollwagen after update of status on public.anlass
for each row execute function public.rollwagen_anlass_geaendert();

create function public.rollwagen_service_geaendert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_heute date := (now() at time zone 'Europe/Zurich')::date;
begin
  if new.datum is not null and new.datum between v_heute and rollwagen_bis(v_heute)
     and exists (select 1 from anlass a where a.id = new.anlass_id and a.status = 'bestaetigt') then
    perform rollwagen_bereitstellen(new.datum, new.datum, new.anlass_id);
  end if;
  return null;
end
$$;
revoke execute on function public.rollwagen_service_geaendert() from public, anon, authenticated;
create trigger rollwagen after insert or update of datum on public.service
for each row execute function public.rollwagen_service_geaendert();

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('rollwagen-freitag', '0 12,13 * * 5', 'select public.rollwagen_freitag()');

-- 11. «Heute» --------------------------------------------------------------------------------------------------------
alter table public.routine add column rollwagen boolean not null default false;
comment on column public.routine.rollwagen is 'In «Heute» den Stand der Rollwagen-Etiketten der Folgewoche zeigen und auf die Seite Rollwagen verlinken.';
update public.routine set rollwagen = true where name = 'Wagen für die Anlässe der nächsten Woche im Kühlraum bereitstellen';

create function public.rollwagen_stand(p_tag date)
returns text
language sql
stable
set search_path = public
as $$
  select 'Rollwagen-Etiketten: ' || count(*) filter (where r.druck_status = 'gedruckt') || ' von ' || count(*) || ' gedruckt'
         || case when count(*) filter (where r.code is null) > 0 then ', ' || count(*) filter (where r.code is null) || ' ohne Rollwagen' else '' end
  from rollwagen_liste r
  where r.datum between p_tag + (8 - extract(isodow from p_tag)::int) and p_tag + (14 - extract(isodow from p_tag)::int)
  having count(*) > 0;
$$;
comment on function public.rollwagen_stand(date) is 'Text für «Heute»: wie viele Rollwagen-Etiketten der Folgewoche gedruckt sind.';
grant execute on function public.rollwagen_stand(date) to authenticated;
revoke execute on function public.rollwagen_stand(date) from public, anon;

do $$
declare
  v_def text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  v_neu text;
begin
  v_neu := replace(v_def,
    $a$'keine bestätigten Anlässe nächste Woche') end),$a$,
    $a$'keine bestätigten Anlässe nächste Woche') end,
                 case when r.rollwagen then rollwagen_stand(r.tag) end),$a$);
  v_neu := replace(v_neu,
    $a$       e.erledigt_am, 'tagesaufgabe', null, null, null, null,
       null,
       concat_ws('; ', 'Routine an '$a$,
    $a$       e.erledigt_am, 'tagesaufgabe', null, null, null, null,
       case when r.rollwagen then '/packliste/rollwagen/' end,
       concat_ws('; ', 'Routine an '$a$);
  if position('rollwagen_stand(r.tag)' in v_neu) = 0 or position('/packliste/rollwagen/' in v_neu) = 0 then
    raise exception 'tagesliste: Stelle für die Rollwagen nicht gefunden';
  end if;
  execute v_neu;
end
$$;

-- Rechte der neuen Funktionen
grant execute on function public.beipack_erstellen(text, uuid), public.kiste_aufladen(text, text), public.kiste_abladen(text),
  public.palette_einrollen(text), public.palette_oeffnen(text, text), public.rollwagen_jetzt() to authenticated;
revoke execute on function public.beipack_erstellen(text, uuid), public.kiste_aufladen(text, text), public.kiste_abladen(text),
  public.palette_einrollen(text), public.palette_oeffnen(text, text), public.rollwagen_jetzt() from public, anon;
