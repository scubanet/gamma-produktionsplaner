-- Bestehende Produkte zuerst (Wunsch Dominik 25.12.2026: «Wenn Grissini aufgeführt werden, müssen die nicht als neu erfasst
-- werden, sondern sieh zuerst nach, ob die schon bestehen»).
--
-- 1. menuelinie_komponente_hinzufuegen: Gibt es eine Komponente mit demselben Namen (Gross/Klein und Leerzeichen egal), wird
--    sie verknüpft statt ein zweites Mal angelegt. Bei mehreren gleichnamigen geht die in der gewählten Kategorie vor,
--    danach die am häufigsten verwendete.
-- 2. anlass_importieren: Ein eigenes Gericht bringt die im Dialog bestätigten bestehenden Komponenten mit
--    («komponenten»: Liste von IDs). Einheit wie in den bisherigen Menülinien, Menge pro Gast bleibt leer [Menge].

create or replace function public.menuelinie_komponente_hinzufuegen(
  p_linie_gericht uuid, p_komponente uuid default null, p_neu_name text default null, p_neu_kategorie text default null,
  p_menge numeric default null, p_einheit text default 'g')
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
    -- Eine Sperre pro Name: zwei gleichzeitige Eingaben legen nicht beide an.
    perform pg_advisory_xact_lock(hashtext('komponente_name:' || lower(regexp_replace(v_name, '\s+', ' ', 'g'))));
    select k.id into v_komp
    from komponente k
    where lower(regexp_replace(btrim(k.name), '\s+', ' ', 'g')) = lower(regexp_replace(v_name, '\s+', ' ', 'g'))
    order by (k.kategorie = p_neu_kategorie) desc,
             (select count(*) from menuelinie_komponente mk where mk.komponente_id = k.id) desc, k.id
    limit 1;
  end if;

  if v_komp is null then
    select kollektion_id into v_kollektion from komponente group by kollektion_id order by count(*) desc limit 1;
    if v_kollektion is null then
      select id into v_kollektion from kollektion order by stand desc nulls last limit 1;
    end if;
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

create or replace function public.anlass_importieren(p_kopf jsonb, p_gerichte jsonb default '[]'::jsonb)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_anlass uuid;
  v_linie uuid;
  v_g jsonb;
  v_mg uuid;
  v_komp uuid;
begin
  if jsonb_typeof(coalesce(p_gerichte, '[]'::jsonb)) <> 'array' then
    raise exception 'Gerichte als Liste übergeben' using errcode = '22023';
  end if;

  v_anlass := anlass_anlegen(
    p_kopf->>'name',
    nullif(p_kopf->>'datum', '')::date,
    nullif(p_kopf->>'gaeste', '')::integer,
    coalesce(nullif(p_kopf->>'produktion', ''), 'anlass'),
    nullif(p_kopf->>'saison_id', '')::uuid,
    p_kopf->>'kunde',
    p_kopf->>'ort',
    coalesce(nullif(p_kopf->>'status', ''), 'bestaetigt')
  );

  update anlass
  set bemerkung = nullif(btrim(p_kopf->>'bemerkung'), ''),
      abfahrt = nullif(btrim(p_kopf->>'abfahrt'), ''),
      eintreffen = nullif(btrim(p_kopf->>'eintreffen'), ''),
      ablauf = nullif(btrim(p_kopf->>'ablauf'), ''),
      koeche = nullif(btrim(p_kopf->>'koeche'), ''),
      kuechenleitung = nullif(btrim(p_kopf->>'kuechenleitung'), ''),
      allergien = nullif(btrim(p_kopf->>'allergien'), ''),
      personalessen = nullif(btrim(p_kopf->>'personalessen'), ''),
      wichtig = nullif(btrim(p_kopf->>'wichtig'), '')
  where id = v_anlass;
  select id into v_linie from menuelinie where anlass_id = v_anlass;

  for v_g in select value from jsonb_array_elements(coalesce(p_gerichte, '[]'::jsonb)) loop
    if nullif(v_g->>'gericht_id', '') is not null then
      v_mg := menuelinie_gericht_hinzufuegen(v_linie, (v_g->>'gericht_id')::uuid, coalesce((v_g->>'anteil')::numeric, 1));
      update menuelinie_gericht
      set bezeichnung = coalesce(nullif(btrim(v_g->>'bezeichnung'), ''), bezeichnung),
          gang = coalesce(nullif(btrim(v_g->>'gang'), ''), gang)
      where id = v_mg;
    else
      v_mg := menuelinie_gericht_eigen(v_linie, v_g->>'bezeichnung', v_g->>'gang', coalesce((v_g->>'anteil')::numeric, 1));
      for v_komp in
        select x.value::uuid
        from jsonb_array_elements_text(case when jsonb_typeof(v_g->'komponenten') = 'array' then v_g->'komponenten' else '[]'::jsonb end)
          with ordinality as x(value, nr)
        order by x.nr
      loop
        perform menuelinie_komponente_hinzufuegen(
          v_mg, v_komp,
          p_einheit => coalesce(
            (select mk.einheit from menuelinie_komponente mk where mk.komponente_id = v_komp
             group by mk.einheit order by count(*) desc, mk.einheit limit 1), 'g'));
      end loop;
    end if;
    if nullif(btrim(v_g->>'geschirr'), '') is not null and v_mg is not null then
      insert into mep_gericht (linie_gericht_id, geschirr) values (v_mg, left(btrim(v_g->>'geschirr'), 200))
      on conflict (linie_gericht_id) do update set geschirr = excluded.geschirr;
    end if;
  end loop;

  return v_anlass;
end
$$;
