-- «Produkt einplanen» auf «Heute» (Wunsch Dominik 25.12.2026: «In heute müsste ich auch die Möglichkeit haben, neue
-- Produkte direkt zur Produktion zu planen»). Produktion geht immer ans Lager (Regel 23.12.2026).
-- Bestehende Produkte plant die App direkt über die Tabelle lagerproduktion ein. Für ein Produkt, das es noch nicht gibt,
-- legt diese Funktion Komponente (samt Produkt, Trigger komponente_produkt_anlegen) und Lagerproduktion in einem Schritt
-- an: schlägt eines fehl, bleibt nichts Halbes stehen. Gibt es den Namen schon (Gross/Klein und Leerzeichen egal), wird
-- das bestehende Produkt eingeplant (Regel 25.12.2026, wie menuelinie_komponente_hinzufuegen).
create function public.lagerproduktion_neues_produkt(
  p_name text, p_kategorie text, p_menge numeric, p_einheit text, p_tag date, p_bemerkung text default null)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_name text := nullif(regexp_replace(btrim(p_name), '\s+', ' ', 'g'), '');
  v_kollektion uuid;
  v_komp uuid;
  v_id uuid;
begin
  if not ist_planer() then
    raise exception 'Neue Produkte erfassen dürfen nur Planer und Admin' using errcode = '42501';
  end if;
  if v_name is null then
    raise exception 'Name des neuen Produkts fehlt' using errcode = '23514';
  end if;
  if not exists (select 1 from kategorie where code = p_kategorie) then
    raise exception 'Kategorie des neuen Produkts wählen' using errcode = '23514';
  end if;

  -- Eine Sperre pro Name: zwei gleichzeitige Eingaben legen nicht beide an.
  perform pg_advisory_xact_lock(hashtext('komponente_name:' || lower(v_name)));
  select k.id into v_komp
  from komponente k
  where lower(regexp_replace(btrim(k.name), '\s+', ' ', 'g')) = lower(v_name) and k.produkt_id is not null
  order by (k.kategorie = p_kategorie) desc,
           (select count(*) from menuelinie_komponente mk where mk.komponente_id = k.id) desc, k.id
  limit 1;

  if v_komp is null then
    select kollektion_id into v_kollektion from komponente group by kollektion_id order by count(*) desc limit 1;
    if v_kollektion is null then
      select id into v_kollektion from kollektion order by stand desc nulls last limit 1;
    end if;
    perform pg_advisory_xact_lock(hashtext('komponente_quelle_zeile:' || v_kollektion::text || ':' || p_kategorie));
    insert into komponente (kollektion_id, kategorie, quelle_zeile, name, bemerkung)
    values (v_kollektion, p_kategorie,
            (select coalesce(max(quelle_zeile), 0) + 1 from komponente where kollektion_id = v_kollektion and kategorie = p_kategorie),
            v_name,
            format('Neu auf «Heute» erfasst am %s; Systemzuteilung offen.', to_char((now() at time zone 'Europe/Zurich')::date, 'DD.MM.YYYY')))
    returning id into v_komp;
  end if;

  insert into lagerproduktion (komponente_id, tag, menge, einheit, bemerkung)
  values (v_komp, p_tag, p_menge, p_einheit, nullif(btrim(p_bemerkung), ''))
  returning id into v_id;
  return v_id;
end
$$;
comment on function public.lagerproduktion_neues_produkt(text, text, numeric, text, date, text) is 'Neues Produkt anlegen und ans Lager einplanen («Produkt einplanen» auf Heute); gleicher Name nimmt das bestehende. Nur Planer.';
revoke execute on function public.lagerproduktion_neues_produkt(text, text, numeric, text, date, text) from public, anon;
grant execute on function public.lagerproduktion_neues_produkt(text, text, numeric, text, date, text) to authenticated;
