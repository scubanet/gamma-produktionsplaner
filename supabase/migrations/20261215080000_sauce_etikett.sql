-- Sauce separat abpacken: zweites Etikett «Sauce» zu jedem Fleischbeutel (Wunsch Dominik 15.12.2026).
-- Geschmorte Rindsschulter und Coq au Vin: Fleisch und Sauce kommen in getrennte Beutel. Aufgeteilt wird nur auf
-- Etiketten-Ebene, nicht im Rezept: kein neues Produkt, keine neue Komponente, kein eigener Lagerbestand.
--
--  1. komponente.sauce_etikett: Schalter in der Systemzuteilung
--  2. druckauftrag.variante: 'beutel' (wie bisher) oder 'sauce'
--  3. zpl_beutel(lagereinheit, variante): Sauce-Etikett mit «SAUCE n VON m», gleicher Seriennummer, gleichem Datum
--     und gleichem QR-Code wie der Fleischbeutel. Zeile «Menge» wird zu «Zu Beutel» (Nummer + Seriennummer),
--     weil die Saucenmenge nicht erfasst wird.
--  4. Trigger: beim ersten Etikett eines Beutels kommt das Sauce-Etikett automatisch dazu (alle Wege, die Beutel
--     anlegen: Einlagern, Etiketten pro Welle, Teilmenge, Kleinanlass, Lagerproduktion). «Nochmals drucken»
--     druckt nur das gewählte Etikett nochmals.
--  5. sauce_etiketten_drucken(komponente): Sauce-Etiketten für Beutel im Lager nachdrucken, die noch keins haben.
--  6. View komponente_zuteilung: Spalte sauce_etikett am Ende
--  7. Daten: Schalter an für Geschmorte Rindsschulter und Coq au Vin

-- 1. Schalter --------------------------------------------------------------------------------------------------------
alter table public.komponente add column sauce_etikett boolean not null default false;
comment on column public.komponente.sauce_etikett is 'Sauce wird separat abgepackt: zu jedem Beutel-Etikett wird ein zweites Etikett «Sauce» gedruckt (gleiche Seriennummer, gleiches Datum). Nur Etikett, kein eigener Bestand.';

-- 2. Variante am Druckauftrag ---------------------------------------------------------------------------------------
alter table public.druckauftrag add column variante text not null default 'beutel'
  check (variante in ('beutel', 'sauce'));
alter table public.druckauftrag add constraint druckauftrag_sauce_nur_beutel check (variante = 'beutel' or lagereinheit_id is not null);
comment on column public.druckauftrag.variante is 'Welches Etikett: beutel (Standard, auch für Kisten) oder sauce (zweites Etikett zum Fleischbeutel, komponente.sauce_etikett).';

-- 3. ZPL ------------------------------------------------------------------------------------------------------------
-- Gleiches Raster wie zpl_beutel (20261203150000_druck.sql). Sauce: Kopfzeile «SAUCE · KATEGORIE» und «SAUCE n VON m»,
-- Titel «Sauce <Produkt>», erste Zeile «Zu Beutel» statt «Menge».
create function public.zpl_beutel(p_lagereinheit uuid, p_variante text)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  b etikett_beutel%rowtype;
  v_sauce boolean := p_variante = 'sauce';
  v_name text;
  v_titel text;
  v_titel_h int;
  v_menge text;
  v_felder text := '';
  v_y int := 150;
  r record;
begin
  if p_variante not in ('beutel', 'sauce') then
    raise exception 'Unbekannte Etikett-Variante %', p_variante;
  end if;
  select * into b from etikett_beutel e where e.lagereinheit_id = p_lagereinheit;
  if not found then
    raise exception 'Beutel % nicht gefunden', p_lagereinheit;
  end if;
  if b.verbrauchen_bis is null then
    raise exception 'Beutel % hat kein Verbrauchsdatum; ohne Datum wird kein Etikett gedruckt', b.seriennummer;
  end if;

  v_name := case when v_sauce then 'Sauce ' || b.produkt else b.produkt end;
  v_titel_h := case when length(v_name) <= 22 then 64 when length(v_name) <= 30 then 48 else 40 end;
  v_titel := zpl_feld(v_name, 36);
  v_menge := case when b.einheit = 'Stk' then to_char(b.menge, 'FM999990') else to_char(b.menge, 'FM999990.00') end
             || ' ' || b.einheit;

  for r in
    select * from (values
      (1, case when v_sauce then 'Zu Beutel' else 'Menge' end,
          case when v_sauce then b.laufnummer || ' · ' || b.seriennummer else v_menge end),
      (2, 'Produziert', zpl_datum(b.produziert_am)),
      (3, 'Koch', coalesce(b.koch, '-')),
      (4, 'Lagerung', coalesce(b.lagerung, '-')),
      (5, 'Regeneration', coalesce(b.regeneration, '-')),
      (6, 'Allergene', coalesce(b.allergene, 'siehe Rezept'))
    ) f(nr, label, wert) order by nr
  loop
    v_felder := v_felder
      || '^FO24,' || v_y || '^A0N,24,24^FD' || r.label || '^FS'
      || '^FO180,' || v_y || '^A0N,26,26^FD' || zpl_feld(r.wert, case when r.nr <= 3 then 24 else 15 end) || '^FS' || E'\n';
    v_y := v_y + 38;
  end loop;

  return '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || '^FO24,18^A0N,24,24^FD' || zpl_feld(case when v_sauce then 'SAUCE · ' else '' end || upper(coalesce(b.kategorie, '')), 30) || '^FS' || E'\n'
    || '^FO400,18^FB376,1,0,R^A0N,24,24^FD' || case when v_sauce then 'SAUCE ' else 'BEUTEL ' end
       || b.laufnummer || ' VON ' || b.beutel_in_charge || '^FS' || E'\n'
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
comment on function public.zpl_beutel(uuid, text) is 'ZPL-Text des Beutel-Etiketts (100 × 50 mm, 203 dpi) aus etikett_beutel; Variante beutel oder sauce (zweites Etikett, gleiche Seriennummer). Ohne Verbrauchsdatum: Fehler.';

create or replace function public.zpl_beutel(p_lagereinheit uuid)
returns text
language sql
stable
set search_path = public
as $$ select zpl_beutel(p_lagereinheit, 'beutel') $$;

grant execute on function public.zpl_beutel(uuid, text) to authenticated;
revoke execute on function public.zpl_beutel(uuid, text) from anon, public;

create or replace function druckdienst.auftrag_holen()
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
        v_zpl := case when a.lagereinheit_id is not null then zpl_beutel(a.lagereinheit_id, a.variante) else zpl_kiste(a.kiste_id) end;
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

create or replace function public.druckauftrag_nochmals(p_auftrag uuid)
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
  insert into druckauftrag (lagereinheit_id, kiste_id, variante, zpl, erstellt_von)
  values (a.lagereinheit_id, a.kiste_id, a.variante, case when a.lagereinheit_id is not null then a.zpl end, (select auth.uid()))
  returning id into v_neu;
  return v_neu;
end;
$$;

-- 4. Sauce-Etikett automatisch --------------------------------------------------------------------------------------
-- Nur beim ersten Auftrag eines Beutels (neuer Beutel). Spätere Aufträge desselben Beutels (nochmals drucken,
-- Nachdruck) lösen kein weiteres Sauce-Etikett aus.
create function public.druckauftrag_sauce_dazu()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.lagereinheit_id is not null and new.variante = 'beutel'
     and not exists (select 1 from druckauftrag d where d.lagereinheit_id = new.lagereinheit_id and d.id <> new.id)
     and exists (select 1 from lagereinheit e join charge c on c.id = e.charge_id join komponente k on k.id = c.komponente_id
                 where e.id = new.lagereinheit_id and k.sauce_etikett) then
    insert into druckauftrag (lagereinheit_id, variante, erstellt_von)
    values (new.lagereinheit_id, 'sauce', new.erstellt_von);
  end if;
  return null;
end;
$$;
comment on function public.druckauftrag_sauce_dazu() is 'Beim ersten Etikett eines Beutels mit komponente.sauce_etikett: zweites Etikett «Sauce» in die Warteschlange.';
revoke execute on function public.druckauftrag_sauce_dazu() from public, anon, authenticated;

create trigger druckauftrag_sauce_dazu
  after insert on public.druckauftrag
  for each row execute function public.druckauftrag_sauce_dazu();

-- 5. Nachdrucken ----------------------------------------------------------------------------------------------------
create function public.sauce_etiketten_drucken(p_komponente uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_anzahl int;
begin
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Beutel-Etiketten zu drucken';
  end if;
  if not exists (select 1 from komponente k where k.id = p_komponente and k.sauce_etikett) then
    raise exception 'Bei dieser Komponente ist «Sauce separat» nicht eingeschaltet';
  end if;
  insert into druckauftrag (lagereinheit_id, variante, erstellt_von)
  select e.id, 'sauce', (select auth.uid())
  from lagereinheit e join charge c on c.id = e.charge_id
  where c.komponente_id = p_komponente
    and e.zustand = 'im_lager'
    and not exists (select 1 from druckauftrag d where d.lagereinheit_id = e.id and d.variante = 'sauce')
  order by c.produziert_am, e.laufnummer;
  get diagnostics v_anzahl = row_count;
  return v_anzahl;
end;
$$;
comment on function public.sauce_etiketten_drucken(uuid) is 'Sauce-Etiketten nachdrucken für alle Beutel der Komponente im Lager, die noch keins haben. Gibt die Anzahl Aufträge zurück.';
revoke execute on function public.sauce_etiketten_drucken(uuid) from public, anon;
grant execute on function public.sauce_etiketten_drucken(uuid) to authenticated;

-- 6. View -----------------------------------------------------------------------------------------------------------
do $$
declare
  d text;
  n text;
begin
  d := pg_get_viewdef('public.komponente_zuteilung'::regclass);
  n := replace(d, E'          WHERE (p.id = k.produkt_id)) AS lagerort_id\n   FROM komponente k;',
    E'          WHERE (p.id = k.produkt_id)) AS lagerort_id,\n    sauce_etikett\n   FROM komponente k;');
  if n = d then raise exception 'komponente_zuteilung: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.komponente_zuteilung with (security_invoker = true) as ' || n;
end $$;

-- 7. Daten ----------------------------------------------------------------------------------------------------------
update public.komponente set sauce_etikett = true
where name in ('Geschmorte Rindsschulter', 'Coq au Vin');
