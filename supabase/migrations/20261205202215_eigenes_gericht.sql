-- Eigenes Gericht im Anlass (Etappe 2 von «Anlässe in der App erstellen und bearbeiten», Plan bestätigt 05.12.2026).
--
-- Bisher kamen Gerichte nur aus dem Katalog in eine Menülinie. Gerichte aus einem PDF, die nicht im Katalog stehen, legte
-- Claude von Hand in der Datenbank an (gericht_katalog, komponente mit quelle_zeile, gericht_komponente, menuelinie_*).
--
--  1. menuelinie_gericht_eigen: Gericht nur für diese Menülinie (menuelinie_gericht ohne gericht_id). Der Katalog bleibt
--     unverändert; die Bedarfs-Views rechnen ohnehin über menuelinie_komponente.
--  2. menuelinie_komponente_hinzufuegen: Komponente zu einem Gericht der Menülinie, bestehend (komponente_id) oder neu.
--     Eine neue Komponente kommt in die Kollektion mit der nächsten freien quelle_zeile ihrer Kategorie, ohne
--     Systemzuteilung (Status «offen»); die Herkunft steht in bemerkung. Menge pro Gast in g, ml oder Stk, leer = [Menge].
--
-- Entfernen einer Komponente aus der Menülinie geht direkt über die Tabelle (RLS: Planer); die Komponente selbst bleibt.

create function public.menuelinie_gericht_eigen(p_linie uuid, p_bezeichnung text, p_gang text, p_anteil numeric default 1)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not ist_planer() then
    raise exception 'Gerichte erfassen dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  if nullif(btrim(p_bezeichnung), '') is null then
    raise exception 'Bezeichnung des Gerichts fehlt' using errcode = '23514';
  end if;
  if nullif(btrim(p_gang), '') is null then
    raise exception 'Gang wählen' using errcode = '23514';
  end if;
  if p_anteil is null or p_anteil <= 0 or p_anteil > 1 then
    raise exception 'Anteil muss über 0 und höchstens 100 %% sein' using errcode = '23514';
  end if;
  if not exists (select 1 from menuelinie where id = p_linie) then
    raise exception 'Menülinie nicht gefunden' using errcode = 'P0002';
  end if;

  insert into menuelinie_gericht (menuelinie_id, gang, bezeichnung, gericht_id, anteil, reihenfolge)
  values (p_linie, btrim(p_gang), btrim(p_bezeichnung), null, p_anteil,
          (select coalesce(max(reihenfolge), 0) + 1 from menuelinie_gericht where menuelinie_id = p_linie))
  returning id into v_id;
  return v_id;
end
$$;
comment on function public.menuelinie_gericht_eigen(uuid, text, text, numeric) is
  'Gericht nur für eine Menülinie (ohne Katalog). Komponenten danach mit menuelinie_komponente_hinzufuegen. Nur Planer/Admin.';
revoke execute on function public.menuelinie_gericht_eigen(uuid, text, text, numeric) from public, anon;
grant execute on function public.menuelinie_gericht_eigen(uuid, text, text, numeric) to authenticated;

create function public.menuelinie_komponente_hinzufuegen(
  p_linie_gericht uuid,
  p_komponente uuid default null,
  p_neu_name text default null,
  p_neu_kategorie text default null,
  p_menge numeric default null,
  p_einheit text default 'g'
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_komp uuid := p_komponente;
  v_name text;
  v_kollektion uuid;
  v_anlass text;
  v_id uuid;
begin
  if not ist_planer() then
    raise exception 'Komponenten erfassen dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  select a.name into v_anlass
  from menuelinie_gericht mg join menuelinie l on l.id = mg.menuelinie_id join anlass a on a.id = l.anlass_id
  where mg.id = p_linie_gericht;
  if not found then
    raise exception 'Gericht der Menülinie nicht gefunden' using errcode = 'P0002';
  end if;
  if p_einheit is null or p_einheit not in ('g', 'ml', 'Stk') then
    raise exception 'Einheit: g, ml oder Stk' using errcode = '23514';
  end if;
  if p_menge is not null and p_menge < 0 then
    raise exception 'Menge pro Gast: Zahl ab 0 oder leer' using errcode = '23514';
  end if;

  if v_komp is null then
    v_name := nullif(btrim(p_neu_name), '');
    if v_name is null then
      raise exception 'Komponente wählen oder Namen für eine neue eingeben' using errcode = '23514';
    end if;
    if not exists (select 1 from kategorie where code = p_neu_kategorie) then
      raise exception 'Kategorie der neuen Komponente wählen' using errcode = '23514';
    end if;
    -- Pilot: eine Kollektion. Gibt es mehrere, die mit den meisten Komponenten (Annahme bis zur Umstellung).
    select kollektion_id into v_kollektion from komponente group by kollektion_id order by count(*) desc limit 1;
    if v_kollektion is null then
      select id into v_kollektion from kollektion order by stand desc nulls last limit 1;
    end if;
    -- Nächste freie Zeile der Kategorie; Sperre gegen zwei gleichzeitige neue Komponenten derselben Kategorie.
    perform pg_advisory_xact_lock(hashtext('komponente_quelle_zeile:' || v_kollektion::text || ':' || p_neu_kategorie));
    insert into komponente (kollektion_id, kategorie, quelle_zeile, name, bemerkung)
    values (v_kollektion, p_neu_kategorie,
            (select coalesce(max(quelle_zeile), 0) + 1 from komponente where kollektion_id = v_kollektion and kategorie = p_neu_kategorie),
            v_name,
            format('Neu im Anlass «%s» erfasst am %s; Systemzuteilung offen.', v_anlass, to_char((now() at time zone 'Europe/Zurich')::date, 'DD.MM.YYYY')))
    returning id into v_komp;
  else
    select name into v_name from komponente where id = v_komp;
    if not found then
      raise exception 'Komponente nicht gefunden' using errcode = 'P0002';
    end if;
  end if;

  insert into menuelinie_komponente (linie_gericht_id, komponente_id, bezeichnung, menge_pro_gast, einheit, reihenfolge)
  values (p_linie_gericht, v_komp, v_name, p_menge, p_einheit,
          (select coalesce(max(reihenfolge), 0) + 1 from menuelinie_komponente where linie_gericht_id = p_linie_gericht))
  returning id into v_id;
  return v_id;
end
$$;
comment on function public.menuelinie_komponente_hinzufuegen(uuid, uuid, text, text, numeric, text) is
  'Komponente (bestehend oder neu in der Kollektion, nächste quelle_zeile der Kategorie, Systemzuteilung offen) mit Menge pro Gast zu einem Gericht der Menülinie. Nur Planer/Admin.';
revoke execute on function public.menuelinie_komponente_hinzufuegen(uuid, uuid, text, text, numeric, text) from public, anon;
grant execute on function public.menuelinie_komponente_hinzufuegen(uuid, uuid, text, text, numeric, text) to authenticated;
