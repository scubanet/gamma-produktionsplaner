-- Anlass in der App erfassen und kopieren (Wunsch Dominik 05.12.2026: «edit Funktion für die Anlässe und neue erstellen»).
--
-- Bisher legte «Anlass erfassen» nur eine leere Zeile «Neuer Anlass» an, als Wellen-Anlass ohne Saison. Menülinie und
-- Service mussten danach einzeln angelegt werden; neue Kleinanlässe kamen darum meist direkt in die Datenbank.
--
--  1. anlass_anlegen: Anlass mit Kopfdaten, Menülinie «Menü» und erstem Service (Datum, Gäste) in einem Schritt.
--     Danach fehlen nur noch die Gerichte.
--  2. anlass_kopieren: wiederkehrender Anlass (z.B. Gut Altstad) mit Menülinien, Gerichten, Mengen pro Gast, Services und
--     Geschirr als neuer Anlass. Datum der Services verschiebt sich um den Abstand zum neuen Datum. Nicht kopiert werden
--     Nummer (eindeutig), Offerte, Karten, Personal, Geräte, Kosten, Preise und alles aus Produktion und Scannen.
--
-- Beide Funktionen laufen mit den Rechten des Aufrufers (RLS gilt): nur Planer und Admin dürfen anlegen.

create function public.anlass_anlegen(
  p_name text,
  p_datum date,
  p_gaeste integer,
  p_produktion text default 'anlass',
  p_saison uuid default null,
  p_kunde text default null,
  p_ort text default null,
  p_status text default 'bestaetigt',
  p_service text default 'Service'
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_anlass uuid;
  v_linie uuid;
begin
  if not ist_planer() then
    raise exception 'Anlässe erfassen dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  if nullif(btrim(p_name), '') is null then
    raise exception 'Bezeichnung des Anlasses fehlt' using errcode = '23514';
  end if;
  if p_gaeste is null or p_gaeste < 1 then
    raise exception 'Gäste: ganze Zahl ab 1' using errcode = '23514';
  end if;
  if p_produktion is null or p_produktion not in ('wellen', 'anlass') then
    raise exception 'Produktion wählen: in Wellen oder pro Anlass' using errcode = '23514';
  end if;
  if p_produktion = 'wellen' and not exists (select 1 from saison where id = p_saison) then
    raise exception 'Saison wählen' using errcode = '23514';
  end if;
  if p_status not in ('option', 'bestaetigt') then
    raise exception 'Status: Option oder Bestätigt' using errcode = '23514';
  end if;

  insert into anlass (name, datum, gaeste, produktion, saison_id, kunde, ort, status)
  values (btrim(p_name), p_datum, p_gaeste, p_produktion, case when p_produktion = 'wellen' then p_saison end,
          nullif(btrim(p_kunde), ''), nullif(btrim(p_ort), ''), p_status)
  returning id into v_anlass;

  insert into menuelinie (anlass_id, name, reihenfolge) values (v_anlass, 'Menü', 1) returning id into v_linie;

  insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  values (v_anlass, v_linie, coalesce(nullif(btrim(p_service), ''), 'Service'), p_datum, p_gaeste, 1);

  return v_anlass;
end
$$;
comment on function public.anlass_anlegen(text, date, integer, text, uuid, text, text, text, text) is
  'Neuer Anlass mit Menülinie «Menü» und einem Service (Datum und Gäste des Anlasses). Kleinanlass (produktion anlass) ohne Saison, Wellen nur mit Saison. Nur Planer/Admin.';
revoke execute on function public.anlass_anlegen(text, date, integer, text, uuid, text, text, text, text) from public, anon;
grant execute on function public.anlass_anlegen(text, date, integer, text, uuid, text, text, text, text) to authenticated;

create function public.anlass_kopieren(
  p_quelle uuid,
  p_name text,
  p_datum date,
  p_gaeste integer default null,
  p_status text default 'bestaetigt'
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  q anlass%rowtype;
  v_anlass uuid;
  v_tage integer;
  v_services integer;
  l record;
  g record;
  v_linie uuid;
  v_gericht uuid;
begin
  if not ist_planer() then
    raise exception 'Anlässe kopieren dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  select * into q from anlass where id = p_quelle;
  if not found then
    raise exception 'Anlass nicht gefunden' using errcode = 'P0002';
  end if;
  if q.status = 'offerte' then
    raise exception 'Offerten werden unter Offerten bestätigt, nicht kopiert' using errcode = '23514';
  end if;
  if nullif(btrim(p_name), '') is null then
    raise exception 'Bezeichnung des Anlasses fehlt' using errcode = '23514';
  end if;
  if p_datum is null then
    raise exception 'Datum des neuen Anlasses fehlt' using errcode = '23514';
  end if;
  if p_gaeste is not null and p_gaeste < 1 then
    raise exception 'Gäste: ganze Zahl ab 1' using errcode = '23514';
  end if;
  if p_status not in ('option', 'bestaetigt') then
    raise exception 'Status: Option oder Bestätigt' using errcode = '23514';
  end if;

  -- Abstand in Tagen: alle Daten (Datum bis, Services) wandern um denselben Betrag.
  v_tage := case when q.datum is null then 0 else p_datum - q.datum end;
  select count(*) into v_services from service where anlass_id = q.id;

  insert into anlass (name, datum, datum_bis, gaeste, produktion, saison_id, kunde, ort, status, vorlauf_tage,
                      betrieb, angebotsform, serviceart, bemerkung, sicherheitskontrolle)
  values (btrim(p_name), p_datum, q.datum_bis + v_tage, coalesce(p_gaeste, q.gaeste), q.produktion, q.saison_id, q.kunde, q.ort,
          p_status, q.vorlauf_tage, q.betrieb, q.angebotsform, q.serviceart, q.bemerkung, q.sicherheitskontrolle)
  returning id into v_anlass;

  for l in select * from menuelinie where anlass_id = q.id order by reihenfolge loop
    insert into menuelinie (anlass_id, name, reihenfolge) values (v_anlass, l.name, l.reihenfolge) returning id into v_linie;
    -- Gäste: mit nur einem Service gelten die neuen Gäste, bei mehreren behält jeder Service seine Gäste.
    insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
    select v_anlass, v_linie, s.name, s.datum + v_tage,
           case when v_services = 1 and p_gaeste is not null then p_gaeste else s.gaeste end, s.reihenfolge
    from service s where s.anlass_id = q.id and s.menuelinie_id = l.id;
    for g in select * from menuelinie_gericht where menuelinie_id = l.id order by reihenfolge loop
      insert into menuelinie_gericht (menuelinie_id, gang, bezeichnung, gericht_id, anteil, reihenfolge)
      values (v_linie, g.gang, g.bezeichnung, g.gericht_id, g.anteil, g.reihenfolge)
      returning id into v_gericht;
      insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
      select v_gericht, mk.komponente_id, mk.bezeichnung, mk.menge_pro_gast, mk.einheit, mk.reihenfolge
      from menuelinie_komponente mk where mk.linie_gericht_id = g.id;
    end loop;
  end loop;

  insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  select v_anlass, null, s.name, s.datum + v_tage,
         case when v_services = 1 and p_gaeste is not null then p_gaeste else s.gaeste end, s.reihenfolge
  from service s where s.anlass_id = q.id and s.menuelinie_id is null;

  insert into anlass_geschirr (anlass_id, artikel_id, gang, stueck_pro_gast, wechselfaktor, reserve_pct, stueck_fix, aus_standard, bemerkung)
  select v_anlass, artikel_id, gang, stueck_pro_gast, wechselfaktor, reserve_pct, stueck_fix, aus_standard, bemerkung
  from anlass_geschirr where anlass_id = q.id;

  return v_anlass;
end
$$;
comment on function public.anlass_kopieren(uuid, text, date, integer, text) is
  'Kopie eines Anlasses mit Menülinien, Gerichten, Mengen pro Gast, Services (Datum um den Abstand verschoben; Gäste neu nur bei einem Service) und Geschirr. Ohne Nummer, Offerte, Karten, Personal, Geräte, Kosten, Preise und Produktionsdaten. Nur Planer/Admin.';
revoke execute on function public.anlass_kopieren(uuid, text, date, integer, text) from public, anon;
grant execute on function public.anlass_kopieren(uuid, text, date, integer, text) to authenticated;
