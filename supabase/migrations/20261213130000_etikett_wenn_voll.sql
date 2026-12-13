-- Etiketten von Kisten und Paletten erst drucken, wenn sie voll sind (Dominik, 13.12.2026).
--
-- Ablauf: Kiste (IFCO, Kühlbox, Beipack) in der App anlegen und beladen. Sie gilt als voll, sobald
--   a) eine neue Kiste angelegt wird (die vorige Kiste wird mitgegeben),
--   b) jemand «Kiste voll» drückt oder das Packen beendet, oder
--   c) zu ihr ein Beipack angelegt wird.
-- Palette gleich: anlegen, beladen; voll mit «Palette fertig», beim Einrollen oder wenn eine neue Palette angelegt wird.
-- Rollwagen bleiben wie bisher: ihr Etikett kommt im Voraus (Freitags-Routine), weil sie schon vor dem Packen bereitstehen.
--
--  1. kiste.voll_am; Öffnen einer Palette setzt es zurück (neues Etikett beim nächsten Einrollen)
--  2. kiste_anlegen_intern: Druckauftrag nur noch für Rollwagen
--  3. kiste_voll_intern / kiste_voll: Kiste oder Palette als voll melden, Etikett in die Warteschlange
--  4. kiste_erstellen mit p_vorige, beipack_erstellen meldet die Hauptkiste voll, palette_einrollen druckt
--  5. zpl_kiste: neues Palette-Etikett (TK/gekühlt pro Kiste, Gewicht, frühestes Datum), Kiste ohne Abschneiden,
--     ohne «von N» (die Gesamtzahl ist beim Drucken noch nicht bekannt)

-- 1. Spalte ----------------------------------------------------------------------------------------------------------
alter table public.kiste add column voll_am timestamptz;
comment on column public.kiste.voll_am is 'Wann die Kiste oder Palette als voll gemeldet wurde (neue Kiste, «Kiste voll», Beipack, Einrollen). Dann geht ihr Etikett an den Drucker. Leer = noch kein Etikett mit Inhalt.';

create function public.kiste_voll_zuruecksetzen()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Palette geöffnet: Inhalt kann sich ändern, beim nächsten Einrollen kommt ein neues Etikett.
  if old.eingerollt_am is not null and new.eingerollt_am is null then
    new.voll_am := null;
  end if;
  return new;
end
$$;
comment on function public.kiste_voll_zuruecksetzen() is 'Setzt voll_am zurück, wenn eine eingerollte Palette geöffnet wird.';
revoke execute on function public.kiste_voll_zuruecksetzen() from public, anon, authenticated;
create trigger voll_zuruecksetzen before update of eingerollt_am on public.kiste
for each row execute function public.kiste_voll_zuruecksetzen();

-- 2. Anlegen ohne Etikett (ausser Rollwagen) ------------------------------------------------------------------------
create or replace function public.kiste_anlegen_intern(p_service uuid, p_gebinde uuid, p_benutzer uuid)
returns kiste
language plpgsql
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_art text;
  v_traeger boolean;
  v_code text;
  v_nr integer;
  v_kiste kiste%rowtype;
  versuch integer := 0;
begin
  select g.art, g.art in ('rollwagen', 'palette') into v_art, v_traeger from gebinde g where g.id = p_gebinde and g.aktiv;
  if not found then
    raise exception 'Gebinde nicht gefunden oder nicht aktiv.' using errcode = 'P0002';
  end if;
  perform 1 from service s where s.id = p_service for update;
  if not found then
    raise exception 'Service nicht gefunden.' using errcode = 'P0002';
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
  -- Kisten und Paletten bekommen ihr Etikett erst, wenn sie voll sind (kiste_voll_intern).
  if v_art = 'rollwagen' then
    insert into druckauftrag (kiste_id, erstellt_von) values (v_kiste.id, p_benutzer);
  end if;
  return v_kiste;
end
$$;
comment on function public.kiste_anlegen_intern(uuid, uuid, uuid) is 'Legt Kiste oder Ladungsträger mit Code und Laufnummer an. Druckauftrag nur für Rollwagen; Kisten und Paletten drucken, wenn sie voll sind. Ohne Rechteprüfung, nur für andere Funktionen.';
revoke execute on function public.kiste_anlegen_intern(uuid, uuid, uuid) from public, anon, authenticated;

-- 3. Voll melden ------------------------------------------------------------------------------------------------------
create function public.kiste_voll_intern(p_kiste uuid, p_benutzer uuid, p_nochmals boolean default false)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_art text;
  v_titel text;
  v_n integer;
begin
  select * into v_k from kiste k where k.id = p_kiste for update;
  if not found then
    return jsonb_build_object('ergebnis', 'nicht_gefunden', 'farbe', 'rot', 'meldung', 'Kiste nicht gefunden.');
  end if;
  select coalesce(g.art, 'ifco') into v_art from gebinde g where g.id = v_k.gebinde_id;
  v_art := coalesce(v_art, 'ifco');
  v_titel := kiste_titel(v_art, v_k.laufnummer);
  if v_art = 'rollwagen' then
    return jsonb_build_object('ergebnis', 'rollwagen', 'farbe', 'gelb', 'meldung', v_titel || ': das Etikett kommt bei Rollwagen im Voraus.');
  end if;
  if v_k.zustand = 'aufgeloest' then
    return jsonb_build_object('ergebnis', 'aufgeloest', 'farbe', 'rot', 'meldung', v_titel || ' ist aufgelöst.');
  end if;
  if v_art = 'palette' then
    select count(*) into v_n from kiste x where x.auf_traeger_id = v_k.id and x.zustand <> 'aufgeloest';
  else
    select (select count(*) from lagereinheit e where e.kiste_id = v_k.id and e.zustand in ('in_kiste', 'verbraucht'))
         + (select count(*) from packliste_abgehakt pa where pa.kiste_id = v_k.id)
      into v_n;
  end if;
  if v_n = 0 then
    return jsonb_build_object('ergebnis', 'leer', 'farbe', 'gelb', 'meldung', v_titel || ' ist leer: kein Etikett gedruckt.');
  end if;
  if v_k.voll_am is not null and not coalesce(p_nochmals, false) then
    return jsonb_build_object('ergebnis', 'schon_gedruckt', 'farbe', 'gelb', 'meldung', 'Das Etikett von ' || v_titel || ' ist schon gedruckt.');
  end if;
  update kiste set voll_am = coalesce(voll_am, now()) where id = v_k.id;
  insert into druckauftrag (kiste_id, erstellt_von) values (v_k.id, p_benutzer);
  return jsonb_build_object('ergebnis', 'gedruckt', 'farbe', 'gruen',
                            'meldung', v_titel || case when coalesce(p_nochmals, false) and v_k.voll_am is not null then ': Etikett geht nochmals an den Drucker.' else ' voll: Etikett geht an den Drucker.' end);
end
$$;
comment on function public.kiste_voll_intern(uuid, uuid, boolean) is 'Kiste oder Palette ist voll: voll_am setzen, Etikett mit aktuellem Inhalt in die Warteschlange. Leere Kisten und Rollwagen drucken nicht; schon gedruckt nur mit p_nochmals. Ohne Rechteprüfung.';
revoke execute on function public.kiste_voll_intern(uuid, uuid, boolean) from public, anon, authenticated;

create function public.kiste_voll(p_kiste text, p_nochmals boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select k.id into v_id from kiste k where k.code = substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}');
  if v_id is null then
    return jsonb_build_object('ergebnis', 'nicht_gefunden', 'farbe', 'rot', 'meldung', 'Kiste nicht gefunden.');
  end if;
  return kiste_voll_intern(v_id, auth.uid(), p_nochmals);
end
$$;
comment on function public.kiste_voll(text, boolean) is '«Kiste voll» oder «Palette fertig»: Etikett mit Inhalt drucken. p_nochmals druckt ein schon gedrucktes Etikett mit dem aktuellen Inhalt nochmals.';
revoke execute on function public.kiste_voll(text, boolean) from public, anon;
grant execute on function public.kiste_voll(text, boolean) to authenticated;

-- 4. Anlegen meldet die vorige voll ----------------------------------------------------------------------------------
-- Neue Fassung mit drei Argumenten neben der bisherigen (service, gebinde), die bleibt: ohne Default bei p_vorige
-- sind die beiden eindeutig (zwei Argumente → bisherige, drei → neue). Kein DROP, damit ältere Apps weiterlaufen.
create function public.kiste_erstellen(p_service uuid, p_gebinde uuid, p_vorige text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gebinde uuid := p_gebinde;
  v_kiste kiste%rowtype;
  v_vorige_id uuid;
  v_vorige jsonb;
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
  -- Die Kiste oder Palette, die bis jetzt beladen wurde, ist voll: ihr Etikett drucken.
  if nullif(btrim(coalesce(p_vorige, '')), '') is not null then
    select k.id into v_vorige_id from kiste k where k.code = substring(upper(btrim(p_vorige)) from 'K-[A-HJKMNP-Z2-9]{6}');
    if v_vorige_id is not null then
      v_vorige := kiste_voll_intern(v_vorige_id, auth.uid());
    end if;
  end if;
  v_kiste := kiste_anlegen_intern(p_service, v_gebinde, auth.uid());
  return jsonb_build_object('kiste_id', v_kiste.id, 'code', v_kiste.code, 'laufnummer', v_kiste.laufnummer,
                            'gebinde', (select g.name from gebinde g where g.id = v_gebinde),
                            'gebinde_art', (select g.art from gebinde g where g.id = v_gebinde), 'traeger', v_kiste.traeger,
                            'vorige', v_vorige);
end
$$;
comment on function public.kiste_erstellen(uuid, uuid, text) is 'Neue Kiste, Kühlbox, Rollwagen oder Palette für einen Service. p_vorige: Code der bisher beladenen Kiste oder Palette, die damit voll ist und ihr Etikett bekommt (Ergebnis unter «vorige»). Etikett der neuen nur bei Rollwagen sofort.';
revoke execute on function public.kiste_erstellen(uuid, uuid, text) from public, anon;
grant execute on function public.kiste_erstellen(uuid, uuid, text) to authenticated;

create or replace function public.beipack_erstellen(p_kiste text, p_gebinde uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_haupt kiste%rowtype;
  v_art text;
  v_neu kiste%rowtype;
  v_voll jsonb;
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
  -- Die Hauptkiste ist voll, sonst bräuchte es keinen Beipack: ihr Etikett drucken.
  v_voll := kiste_voll_intern(v_haupt.id, auth.uid());
  v_neu := kiste_anlegen_intern(v_haupt.service_id, p_gebinde, auth.uid());
  update kiste set beipack_zu_id = v_haupt.id, auf_traeger_id = v_haupt.auf_traeger_id where id = v_neu.id;
  return jsonb_build_object('kiste_id', v_neu.id, 'code', v_neu.code, 'laufnummer', v_neu.laufnummer, 'gebinde_art', 'ifco',
                            'beipack_zu', kiste_titel((select g.art from gebinde g where g.id = v_haupt.gebinde_id), v_haupt.laufnummer),
                            'vorige', v_voll);
end
$$;

create or replace function public.palette_einrollen(p_palette text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t kiste%rowtype;
  v_art text;
  v_n integer;
  v_druck jsonb;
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
  -- Eingerollt = fertig: Etikett drucken, ausser es ist seit dem letzten Öffnen schon gedruckt.
  v_druck := kiste_voll_intern(v_t.id, auth.uid());
  return jsonb_build_object('ergebnis', 'eingerollt', 'farbe', 'gruen',
                            'meldung', 'Palette ' || v_t.laufnummer || ' eingerollt: ' || v_n || ' Kisten.'
                                       || case when v_druck->>'ergebnis' = 'gedruckt' then ' Etikett geht an den Drucker.' else '' end,
                            'traeger', kiste_stand(v_t.id));
end
$$;
comment on function public.palette_einrollen(text) is 'Palette mit Folie eingerollt: Kisten sind fixiert, auf- und abladen gesperrt bis zum Öffnen. Druckt das Palette-Etikett, falls es noch nicht gedruckt ist.';

-- 5. Etikett ------------------------------------------------------------------------------------------------------------
-- Laufnummern kurz: {1,2,3,5} → «1-3, 5».
create function public.zpl_nummern(p_nr integer[])
returns text
language sql
immutable
set search_path = public
as $$
  select string_agg(case when von = bis then von::text else von || '-' || bis end, ', ' order by von)
  from (select min(n) as von, max(n) as bis
        from (select n, n - row_number() over (order by n) as gruppe from (select distinct unnest(p_nr) as n) u) g
        group by gruppe) r;
$$;
comment on function public.zpl_nummern(integer[]) is 'Laufnummern als kurze Liste mit Bereichen, z.B. 1-3, 5.';
grant execute on function public.zpl_nummern(integer[]) to authenticated;
revoke execute on function public.zpl_nummern(integer[]) from public, anon;

-- Etikett 100 × 50 mm, 203 dpi. Kopf: Anlass · Ort links, Kiste/Palette mit Nummer rechts (ohne «von N»: beim Drucken
-- ist die Gesamtzahl noch offen). Zeilen ab y 166 im Abstand 38; neben dem Datumsfeld (ab y 262) höchstens 17 Zeichen,
-- darüber 36. Palette: Inhalt, Kisten nach Lagerung mit Nummern, Gewicht (Ladung + Tara), Gebinde, frühestes Datum.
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
  v_fruehestes date;
  v_zeilen text[][] := '{}';
  v_zpl text := '';
  v_y int;
  v_max int;
  v_abgehakt int;
  v_tk int[]; v_kuehl int[]; v_ohne int[];
  v_beutel int;
  v_ladung numeric; v_tara numeric;
  v_eingerollt text;
  i int;
begin
  select * into k from etikett_kiste e where e.kiste_id = p_kiste;
  if not found then
    raise exception 'Kiste % nicht gefunden', p_kiste;
  end if;

  v_kopf := upper(k.titel);
  v_fruehestes := k.fruehestes_datum;

  if k.gebinde_art = 'palette' then
    -- Kisten auf der Palette nach Lagerung: gekühlt, sobald etwas 0–2 °C drin ist; sonst TK; sonst ungekühlt.
    select array_agg(x.laufnummer order by x.laufnummer) filter (where not x.kuehl and x.tk),
           array_agg(x.laufnummer order by x.laufnummer) filter (where x.kuehl),
           array_agg(x.laufnummer order by x.laufnummer) filter (where not x.kuehl and not x.tk),
           coalesce(sum(x.beutel), 0), min(x.fruehestes)
      into v_tk, v_kuehl, v_ohne, v_beutel, v_fruehestes
    from (
      select xk.laufnummer,
             coalesce(bool_or(l.lager_0_2), false) as kuehl, coalesce(bool_or(l.lager_tk), false) as tk,
             (select count(*) from lagereinheit e where e.kiste_id = xk.id and e.zustand in ('in_kiste', 'verbraucht')) as beutel,
             (select min(coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis)) from lagereinheit e join charge c on c.id = e.charge_id
               where e.kiste_id = xk.id and e.zustand in ('in_kiste', 'verbraucht')) as fruehestes
      from kiste xk
      left join lateral (
        select ko.lager_0_2, ko.lager_tk from lagereinheit e join charge c on c.id = e.charge_id join komponente ko on ko.id = c.komponente_id
        where e.kiste_id = xk.id and e.zustand in ('in_kiste', 'verbraucht')
        union all
        select ko.lager_0_2, ko.lager_tk from packliste_abgehakt pa join komponente ko on ko.id = pa.komponente_id
        where pa.kiste_id = xk.id
      ) l on true
      where xk.auf_traeger_id = k.kiste_id and xk.zustand <> 'aufgeloest'
      group by xk.id, xk.laufnummer
    ) x;
    select l.ladung_kg, l.tara_kg into v_ladung, v_tara from ladeliste l where l.kiste_id = k.kiste_id;
    v_eingerollt := (select 'eingerollt ' || to_char(kk.eingerollt_am at time zone 'Europe/Zurich', 'DD.MM. HH24:MI') from kiste kk where kk.id = k.kiste_id and kk.eingerollt_am is not null);

    v_titel := concat_ws(' · ', k.service,
                         (array['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'])[extract(dow from k.datum)::int + 1] || ' ' || to_char(k.datum, 'DD.MM.'));
    v_unter := concat_ws(' · ', 'Menülinie ' || k.menuelinie, v_eingerollt);
    v_zeilen := array[['Inhalt', coalesce(nullif(concat_ws(', ', case when k.kisten_auf > 0 then k.kisten_auf || ' Kisten' end,
                                                             case when v_beutel > 0 then v_beutel || ' Beutel' end), ''), 'leer')]];
    if v_tk is not null then
      v_zeilen := v_zeilen || array[['TK', cardinality(v_tk) || case when cardinality(v_tk) = 1 then ' Kiste (' else ' Kisten (' end || zpl_nummern(v_tk) || ')']];
    end if;
    if v_kuehl is not null then
      v_zeilen := v_zeilen || array[['Gekühlt', cardinality(v_kuehl) || case when cardinality(v_kuehl) = 1 then ' Kiste (' else ' Kisten (' end || zpl_nummern(v_kuehl) || ')']];
    end if;
    if v_ohne is not null then
      v_zeilen := v_zeilen || array[['Ungekühlt', cardinality(v_ohne) || case when cardinality(v_ohne) = 1 then ' Kiste (' else ' Kisten (' end || zpl_nummern(v_ohne) || ')']];
    end if;
    v_zeilen := v_zeilen || array[['Gewicht',
      case when v_ladung is null then '[Gewicht]'
           when v_tara is null then trim_scale(round(v_ladung, 1))::text || ' kg + [Tara]'
           else trim_scale(round(v_ladung + v_tara, 1))::text || ' kg' end]];
    -- Gebinde ohne Masse: «Europalette 1200 × 800 mm» → «Europalette».
    v_zeilen := v_zeilen || array[['Gebinde', coalesce(nullif(regexp_replace(k.gebinde, '\s+\d.*$', ''), ''), k.gebinde, '-')]];
  elsif k.traeger then
    -- Rollwagen: Etikett im Voraus, Inhalt meist noch leer.
    v_titel := k.service;
    v_unter := concat_ws(' · ', 'Menülinie ' || k.menuelinie, zpl_datum(k.datum));
    v_zeilen := array[['Inhalt', coalesce(nullif(concat_ws(', ', case when k.kisten_auf > 0 then k.kisten_auf || ' Kisten' end,
                                                             case when k.beutel > 0 then k.beutel || ' Beutel' end), ''), 'leer, Inhalt folgt')],
                      ['Gebinde', coalesce(k.gebinde, '-')]];
  else
    select count(*) into v_abgehakt from packliste_abgehakt pa where pa.kiste_id = k.kiste_id;
    v_titel := coalesce(k.produkt, k.service);
    v_unter := concat_ws(' · ', case when k.beipack_zu_titel is not null then 'Beipack zu ' || k.beipack_zu_titel end,
                         'Menülinie ' || k.menuelinie, case when k.produkt is not null then k.service end, zpl_datum(k.datum));
    v_zeilen := array[['Inhalt', coalesce(nullif(concat_ws(', ', case when k.beutel > 0 then k.beutel || ' Beutel, ' || k.menge_text end,
                                                             case when v_abgehakt > 0 then v_abgehakt || ' ohne Etikett' end), ''), 'leer, Inhalt folgt')],
                      ['Gebinde', coalesce(k.gebinde, '-')],
                      ['Lagerung', coalesce(k.lagerung, '-')]];
  end if;

  v_titel_h := case when length(v_titel) <= 22 then 64 when length(v_titel) <= 30 then 48 else 40 end;
  for i in 1 .. array_length(v_zeilen, 1) loop
    v_y := 166 + (i - 1) * 38;
    v_max := case when v_fruehestes is not null and v_y + 26 > 262 then 17 else 36 end;
    v_zpl := v_zpl || '^FO24,' || v_y || '^A0N,24,24^FD' || v_zeilen[i][1] || '^FS^FO150,' || v_y || '^A0N,26,26^FD' || zpl_feld(v_zeilen[i][2], v_max) || '^FS' || E'\n';
  end loop;
  if v_fruehestes is not null then
    v_zpl := v_zpl || '^FO395,262^GB240,104,104^FS' || E'\n'
      || '^FO409,272^A0N,22,22^FR^FDFRÜHESTES DATUM^FS' || E'\n'
      || '^FO409,300^A0N,46,46^FR^FD' || zpl_datum(v_fruehestes) || '^FS' || E'\n';
  end if;

  return '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || '^FO24,18^A0N,24,24^FD' || zpl_feld(upper(concat_ws(' · ', k.anlass, k.ort)), 40) || '^FS' || E'\n'
    || '^FO560,18^FB216,1,0,R^A0N,24,24^FD' || v_kopf || '^FS' || E'\n'
    || '^FO24,' || (48 + (64 - v_titel_h) / 2) || '^A0N,' || v_titel_h || ',' || v_titel_h || '^FD' || zpl_feld(v_titel, 36) || '^FS' || E'\n'
    || '^FO24,116^A0N,24,24^FD' || zpl_feld(v_unter, 56) || '^FS' || E'\n'
    || '^FO24,148^GB752,3,3^FS' || E'\n'
    || v_zpl
    || '^FO650,196^BQN,2,4^FDQA,' || k.qr_text || '^FS' || E'\n'
    || '^FO600,360^FB190,1,0,C^A0N,20,20^FD' || k.code || '^FS' || E'\n'
    || '^PQ1^XZ';
end;
$$;
comment on function public.zpl_kiste(uuid) is 'ZPL-Text des Etiketts einer Kiste, Kühlbox, eines Rollwagens oder einer Palette (100 × 50 mm, 203 dpi). Palette: Kisten nach Lagerung mit Nummern, Gewicht, frühestes Datum über alle Kisten. Gedruckt, wenn die Kiste oder Palette voll ist (Rollwagen im Voraus).';
