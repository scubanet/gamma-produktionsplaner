-- Unbenutzte Produkte löschen (Dominik 31.12.2026): Knopf «Löschen» in der Systemzuteilung.
-- Gelöscht wird nur, was nirgends verwendet wird. Einige Tabellen löschen ihre Zeilen mit der Komponente mit
-- (on delete cascade: Häkchen, Termine); darum zuerst prüfen statt sich auf die Fremdschlüssel zu verlassen.

-- Wo eine Komponente oder ihr Produkt noch verwendet wird; leer = lässt sich löschen.
-- Geht über alle Fremdschlüssel auf komponente und produkt, damit auch künftige Tabellen zählen.
create function public.komponente_verwendung(p_komponente uuid)
returns text[]
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_produkt uuid;
  v_geteilt boolean;
  v_wo text[] := '{}';
  v_text text;
  v_da boolean;
  r record;
begin
  if not ist_planer() then raise exception 'Produkte löschen dürfen nur Planer und Admins.' using errcode = '42501'; end if;
  select k.produkt_id into v_produkt from komponente k where k.id = p_komponente;
  if not found then raise exception 'Komponente nicht gefunden, vielleicht ist sie schon gelöscht.' using errcode = 'P0002'; end if;
  -- Hängt am Produkt noch eine andere Komponente, bleibt das Produkt bestehen und wird nicht geprüft.
  v_geteilt := exists (select 1 from komponente k where k.produkt_id = v_produkt and k.id <> p_komponente);

  select 'Menü: ' || string_agg(x.name, ', ' order by x.name) into v_text
  from (select distinct a.name from menuelinie_komponente mk
        join menuelinie_gericht mg on mg.id = mk.linie_gericht_id
        join menuelinie l on l.id = mg.menuelinie_id
        join anlass a on a.id = l.anlass_id
        where mk.komponente_id = p_komponente) x;
  if v_text is not null then v_wo := v_wo || v_text; end if;

  select 'Gericht im Katalog: ' || string_agg(x.name, ', ' order by x.name) into v_text
  from (select distinct g.name from gericht_komponente gk
        join gericht_katalog g on g.id = gk.gericht_id
        where gk.komponente_id = p_komponente) x;
  if v_text is not null then v_wo := v_wo || v_text; end if;

  for r in
    select c.conrelid::regclass as tab, t.relname::text as name, a.attname as spalte, c.confrelid = 'komponente'::regclass as an_komponente
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid in ('komponente'::regclass, 'produkt'::regclass)
      and t.relname not in ('komponente', 'menuelinie_komponente', 'gericht_komponente')
    order by t.relname
  loop
    continue when not r.an_komponente and (v_produkt is null or v_geteilt);
    execute format('select exists (select 1 from %s where %I = $1)', r.tab, r.spalte)
      into v_da using case when r.an_komponente then p_komponente else v_produkt end;
    continue when not v_da;
    v_text := case r.name
      when 'charge' then 'Etiketten oder Lager'
      when 'teilproduktion' then 'Teilproduktion'
      when 'lagerproduktion' then 'Produktion ans Lager'
      when 'produktion_termin' then 'eingeplante Produktion'
      when 'produktion_aufgabe' then 'Küchenpass'
      when 'produktion_aufgabe_anlass' then 'Küchenpass'
      when 'welle_komponente' then 'Produktionswelle'
      when 'kiste' then 'Kisten'
      when 'kiste_zukauf' then 'Kisten'
      when 'packliste_abgehakt' then 'Packliste'
      when 'rueckschub_rest' then 'Rückschub'
      when 'anlass_quelle' then 'Lager für einen Anlass'
      when 'transporttemperatur' then 'Transporttemperatur'
      when 'inventur_position' then 'Inventur'
      when 'inventur_zaehlung' then 'Inventur'
      else 'weitere Daten (' || r.name || ')' end;
    if v_text <> all (v_wo) then v_wo := v_wo || v_text; end if;
  end loop;
  return v_wo;
end;
$$;

-- Löscht eine unbenutzte Komponente und ihr Produkt (ausser eine andere Komponente braucht es). Rezept und Artikel bleiben.
create function public.komponente_loeschen(p_komponente uuid)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  v_name text;
  v_produkt uuid;
  v_wo text[];
begin
  if not ist_planer() then raise exception 'Produkte löschen dürfen nur Planer und Admins.' using errcode = '42501'; end if;
  -- Sperren: solange kann niemand die Komponente oder das Produkt neu verwenden.
  select k.name, k.produkt_id into v_name, v_produkt from komponente k where k.id = p_komponente for update;
  if not found then raise exception 'Komponente nicht gefunden, vielleicht ist sie schon gelöscht.' using errcode = 'P0002'; end if;
  perform 1 from produkt p where p.id = v_produkt for update;
  v_wo := komponente_verwendung(p_komponente);
  if cardinality(v_wo) > 0 then
    raise exception '% wird noch verwendet (%) und lässt sich darum nicht löschen.', v_name, array_to_string(v_wo, '; ') using errcode = '23503';
  end if;
  delete from komponente where id = p_komponente;
  delete from produkt p where p.id = v_produkt and not exists (select 1 from komponente k where k.produkt_id = p.id);
  return v_name;
end;
$$;

revoke all on function public.komponente_verwendung(uuid), public.komponente_loeschen(uuid) from public, anon;
grant execute on function public.komponente_verwendung(uuid), public.komponente_loeschen(uuid) to authenticated;
