-- Nachproduktion mit dem aktuellen Produktionsdatum (Dominik 26.12.2026): «Wenn wir etwas nachproduzieren, muss das mit dem
-- aktuellen Produktionsdatum versehen werden und nicht dem ursprünglichen, sonst stimmt die Berechnung der MHD nicht.»
--
-- Bisher: Weitere Etiketten zu einer abgehakten Zeile (Welle, Kleinanlass, Teilmenge, Lagerproduktion) bekamen immer den Tag,
-- an dem die Zeile zuerst abgehakt wurde; ein späteres Datum war gesperrt.
-- Neu:
--  1. etikett_produktionstag(...): Vorschlag für den Produktionstag und das Verbrauchsdatum. Gibt es zur Zeile schon Beutel,
--     die an einem früheren Tag etikettiert wurden, gilt der neue Druck als Nachproduktion von heute. Sonst (erste Etiketten,
--     oder weitere am selben Tag) gilt der Tag der Zeile. Ausgebuchte Beutel («entsorgt») zählen nicht.
--  2. etiketten_erstellen, _anlass, _teil, _lager: ohne Datum gilt dieser Vorschlag; von Hand geht jeder Tag bis heute.
--     Ein neuer Tag ergibt eine neue Charge mit eigenem Verbrauchsdatum; bestehende Chargen und Beutel bleiben unverändert.
--     «Datum angenommen» (datum_annahme) ist ein Tag, der weder der Tag der Zeile noch heute ist.

create function public.etikett_produktionstag(
  p_komponente uuid, p_saison uuid default null, p_welle integer default null, p_anlass uuid default null,
  p_teil uuid default null, p_lagerproduktion uuid default null, p_tag date default null
)
returns table (tag_zeile date, tag_vorschlag date, nachproduktion boolean, tag date, verbrauchen_bis date, herleitung text)
language plpgsql stable
set search_path = public
as $$
declare
  v_heute date := (now() at time zone 'Europe/Zurich')::date;
  v_tage integer;
  v_charge_bis date;
  v_saison uuid := p_saison;
  v_welle integer := p_welle;
  v_anlass uuid := p_anlass;
begin
  if p_teil is not null then
    select t.produziert_am, t.saison_id, t.welle_nr, t.anlass_id into tag_zeile, v_saison, v_welle, v_anlass
    from teilproduktion t where t.id = p_teil;
  elsif p_lagerproduktion is not null then
    select l.produziert_am into tag_zeile from lagerproduktion l where l.id = p_lagerproduktion;
  elsif p_anlass is not null then
    select coalesce(a.produziert_am, (a.erledigt_am at time zone 'Europe/Zurich')::date) into tag_zeile
    from produktion_aufgabe_anlass a where a.anlass_id = p_anlass and a.komponente_id = p_komponente;
  else
    select coalesce(a.produziert_am, (a.erledigt_am at time zone 'Europe/Zurich')::date) into tag_zeile
    from produktion_aufgabe a where a.saison_id = p_saison and a.komponente_id = p_komponente and a.welle_nr = p_welle;
  end if;
  tag_zeile := coalesce(tag_zeile, v_heute);

  nachproduktion := tag_zeile < v_heute and exists (
    select 1 from lagereinheit e join charge c on c.id = e.charge_id
    where c.komponente_id = p_komponente and e.zustand <> 'entsorgt'
      and (e.erstellt_am at time zone 'Europe/Zurich')::date < v_heute
      and case
            when p_teil is not null then e.teilproduktion_id = p_teil
            when p_lagerproduktion is not null then e.lagerproduktion_id = p_lagerproduktion
            when p_anlass is not null then c.anlass_id = p_anlass
            else c.saison_id = p_saison and c.welle_nr = p_welle
          end);
  tag_vorschlag := case when nachproduktion then v_heute else tag_zeile end;
  tag := coalesce(p_tag, tag_vorschlag);

  -- Gibt es für diesen Tag schon eine Charge, gilt deren Verbrauchsdatum (wie beim Anlegen).
  select c.verbrauchen_bis into v_charge_bis from charge c
  where c.komponente_id = p_komponente and c.produziert_am = etikett_produktionstag.tag
    and case
          when p_lagerproduktion is not null then c.saison_id is null and c.welle_nr is null
          else c.saison_id is not distinct from v_saison and c.welle_nr is not distinct from v_welle and c.anlass_id is not distinct from v_anlass
        end
  limit 1;
  select z.haltbarkeit_tage into v_tage from komponente_zuteilung z where z.id = p_komponente;
  verbrauchen_bis := coalesce(v_charge_bis, tag + v_tage);

  herleitung := concat_ws('; ',
    case when nachproduktion then 'Zu dieser Zeile gibt es schon Beutel von einem früheren Tag: neue Beutel gelten als heute nachproduziert'
         else 'Produktionstag der Zeile' end,
    case when v_charge_bis is not null then 'verbrauchen bis = Datum der Charge vom ' || to_char(tag, 'DD.MM.YYYY')
         when v_tage is not null then 'verbrauchen bis = ' || to_char(tag, 'DD.MM.YYYY') || ' + ' || v_tage || ' Tage'
         else 'Haltbarkeit fehlt in der Systemzuteilung' end);
  return next;
end
$$;
comment on function public.etikett_produktionstag(uuid, uuid, integer, uuid, uuid, uuid, date) is
  'Produktionstag und Verbrauchsdatum für neue Beutel-Etiketten einer Zeile: Nachproduktion (schon Beutel von einem früheren Tag) = heute, sonst Tag der Zeile. p_tag: Verbrauchsdatum für einen anderen Tag.';
revoke execute on function public.etikett_produktionstag(uuid, uuid, integer, uuid, uuid, uuid, date) from public, anon;
grant execute on function public.etikett_produktionstag(uuid, uuid, integer, uuid, uuid, uuid, date) to authenticated;

create or replace function public.etiketten_erstellen(
  p_saison uuid, p_komponente uuid, p_welle integer, p_anzahl integer, p_menge numeric, p_einheit text,
  p_produziert_am date default null, p_verbrauchen_bis date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_benutzer uuid := auth.uid();
  v_aufgabe produktion_aufgabe%rowtype;
  v_produkt uuid;
  v_tage integer;
  v_heute date;
  v_produziert date;
  v_bis date;
  v_annahme boolean := false;
  v_charge uuid;
  v_charge_bis date;
  v_start integer;
  v_einheit uuid;
  v_serie text;
  v_serien text[] := '{}';
  i integer;
  versuch integer;
begin
  if v_benutzer is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Etiketten zu erstellen.' using errcode = '42501';
  end if;
  if p_anzahl is null or p_anzahl < 1 or p_anzahl > 500 then
    raise exception 'Anzahl Beutel: eine ganze Zahl von 1 bis 500.' using errcode = '22023';
  end if;
  if p_menge is null or p_menge <= 0 then
    raise exception 'Menge pro Beutel: eine Zahl über 0.' using errcode = '22023';
  end if;
  if p_einheit is null or p_einheit not in ('kg', 'l', 'Stk') then
    raise exception 'Einheit: kg, l oder Stk.' using errcode = '22023';
  end if;

  select * into v_aufgabe from produktion_aufgabe a
  where a.saison_id = p_saison and a.komponente_id = p_komponente and a.welle_nr = p_welle
  for update;
  if not found or v_aufgabe.erledigt_am is null then
    raise exception 'Etiketten gibt es erst, wenn die Zeile im Küchenpass abgehakt ist.' using errcode = '23514';
  end if;

  select k.produkt_id, z.haltbarkeit_tage into v_produkt, v_tage
  from komponente k join komponente_zuteilung z on z.id = k.id
  where k.id = p_komponente;
  if v_produkt is null then
    raise exception 'Diese Komponente ist noch keinem Produkt zugeordnet.' using errcode = '23514';
  end if;

  -- Ohne Angabe: Nachproduktion bekommt den heutigen Tag, sonst gilt der Tag der Zeile (etikett_produktionstag).
  v_heute := (now() at time zone 'Europe/Zurich')::date;
  if p_produziert_am > v_heute then
    raise exception 'Produktionsdatum: heute oder früher.' using errcode = '23514';
  end if;
  v_produziert := coalesce(p_produziert_am, (select t.tag from etikett_produktionstag(p_komponente, p_saison => p_saison, p_welle => p_welle) t));
  v_annahme := v_produziert not in (coalesce(v_aufgabe.produziert_am, (v_aufgabe.erledigt_am at time zone 'Europe/Zurich')::date), v_heute);

  select c.id, c.verbrauchen_bis into v_charge, v_charge_bis from charge c
  where c.komponente_id = p_komponente and c.saison_id = p_saison and c.welle_nr = p_welle and c.produziert_am = v_produziert;

  if v_charge is not null then
    -- Anhängen: das beim ersten Mal festgehaltene Verbrauchsdatum bleibt gültig, auch wenn die Systemzuteilung seither geändert hat.
    if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_charge_bis then
      raise exception 'Für diesen Produktionstag gibt es schon Beutel, verbrauchen bis %. Weitere Beutel bekommen dasselbe Datum.', to_char(v_charge_bis, 'DD.MM.YYYY') using errcode = '23514';
    end if;
    v_bis := v_charge_bis;
  else
    if v_tage is not null then
      v_bis := v_produziert + v_tage;
      if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_bis then
        if p_verbrauchen_bis > v_bis then
          raise exception 'Das Verbrauchsdatum lässt sich nur kürzen, nicht über die Haltbarkeit hinaus verlängern.' using errcode = '23514';
        end if;
        v_bis := p_verbrauchen_bis;
        v_annahme := true;
      end if;
    elsif p_verbrauchen_bis is not null then
      v_bis := p_verbrauchen_bis;
      v_annahme := true;
    else
      raise exception 'Die Haltbarkeit fehlt: bitte das Verbrauchsdatum von Hand setzen.' using errcode = '23514';
    end if;
    if v_bis < v_produziert then
      raise exception 'Das Verbrauchsdatum liegt vor dem Produktionsdatum.' using errcode = '23514';
    end if;
    insert into charge (produkt_id, komponente_id, saison_id, welle_nr, produziert_am, haltbarkeit_tage, verbrauchen_bis, datum_annahme, erstellt_von)
    values (v_produkt, p_komponente, p_saison, p_welle, v_produziert, v_tage, v_bis, v_annahme, v_benutzer)
    returning id into v_charge;
  end if;

  select coalesce(max(e.laufnummer), 0) into v_start from lagereinheit e where e.charge_id = v_charge;

  for i in 1..p_anzahl loop
    versuch := 0;
    loop
      versuch := versuch + 1;
      select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v_serie from generate_series(1, 8);
      exit when not exists (select 1 from lagereinheit e where e.seriennummer = v_serie);
      if versuch > 20 then
        raise exception 'Keine freie Seriennummer gefunden, bitte nochmals versuchen.' using errcode = '40001';
      end if;
    end loop;
    insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit)
    values (v_charge, v_serie, v_start + i, p_menge, p_einheit)
    returning id into v_einheit;
    insert into lagerbewegung (lagereinheit_id, art, benutzer) values (v_einheit, 'eingang', v_benutzer);
    insert into druckauftrag (lagereinheit_id, erstellt_von) values (v_einheit, v_benutzer);
    v_serien := v_serien || v_serie;
  end loop;

  return jsonb_build_object('charge_id', v_charge, 'anzahl', p_anzahl, 'produziert_am', v_produziert,
                            'verbrauchen_bis', v_bis, 'seriennummern', to_jsonb(v_serien));
end
$$;

create or replace function public.etiketten_erstellen_anlass(p_anlass uuid, p_komponente uuid, p_anzahl integer, p_menge numeric, p_einheit text,
                                                  p_produziert_am date default null, p_verbrauchen_bis date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_benutzer uuid := auth.uid();
  v_aufgabe produktion_aufgabe_anlass%rowtype;
  v_produkt uuid;
  v_tage integer;
  v_heute date;
  v_produziert date;
  v_bis date;
  v_annahme boolean := false;
  v_charge uuid;
  v_charge_bis date;
  v_start integer;
  v_einheit uuid;
  v_serie text;
  v_serien text[] := '{}';
  i integer;
  versuch integer;
begin
  if v_benutzer is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Etiketten zu erstellen.' using errcode = '42501';
  end if;
  if p_anzahl is null or p_anzahl < 1 or p_anzahl > 500 then
    raise exception 'Anzahl Beutel: eine ganze Zahl von 1 bis 500.' using errcode = '22023';
  end if;
  if p_menge is null or p_menge <= 0 then
    raise exception 'Menge pro Beutel: eine Zahl über 0.' using errcode = '22023';
  end if;
  if p_einheit is null or p_einheit not in ('kg', 'l', 'Stk') then
    raise exception 'Einheit: kg, l oder Stk.' using errcode = '22023';
  end if;

  select * into v_aufgabe from produktion_aufgabe_anlass a
  where a.anlass_id = p_anlass and a.komponente_id = p_komponente
  for update;
  if not found or v_aufgabe.erledigt_am is null then
    raise exception 'Etiketten gibt es erst, wenn die Zeile im Küchenpass abgehakt ist.' using errcode = '23514';
  end if;

  select k.produkt_id, z.haltbarkeit_tage into v_produkt, v_tage
  from komponente k join komponente_zuteilung z on z.id = k.id
  where k.id = p_komponente;
  if v_produkt is null then
    raise exception 'Diese Komponente ist noch keinem Produkt zugeordnet.' using errcode = '23514';
  end if;

  -- Ohne Angabe: Nachproduktion bekommt den heutigen Tag, sonst gilt der Tag der Zeile (etikett_produktionstag).
  v_heute := (now() at time zone 'Europe/Zurich')::date;
  if p_produziert_am > v_heute then
    raise exception 'Produktionsdatum: heute oder früher.' using errcode = '23514';
  end if;
  v_produziert := coalesce(p_produziert_am, (select t.tag from etikett_produktionstag(p_komponente, p_anlass => p_anlass) t));
  v_annahme := v_produziert not in (coalesce(v_aufgabe.produziert_am, (v_aufgabe.erledigt_am at time zone 'Europe/Zurich')::date), v_heute);

  select c.id, c.verbrauchen_bis into v_charge, v_charge_bis from charge c
  where c.komponente_id = p_komponente and c.anlass_id = p_anlass and c.produziert_am = v_produziert;

  if v_charge is not null then
    if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_charge_bis then
      raise exception 'Für diesen Produktionstag gibt es schon Beutel, verbrauchen bis %. Weitere Beutel bekommen dasselbe Datum.', to_char(v_charge_bis, 'DD.MM.YYYY') using errcode = '23514';
    end if;
    v_bis := v_charge_bis;
  else
    if v_tage is not null then
      v_bis := v_produziert + v_tage;
      if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_bis then
        if p_verbrauchen_bis > v_bis then
          raise exception 'Das Verbrauchsdatum lässt sich nur kürzen, nicht über die Haltbarkeit hinaus verlängern.' using errcode = '23514';
        end if;
        v_bis := p_verbrauchen_bis;
        v_annahme := true;
      end if;
    elsif p_verbrauchen_bis is not null then
      v_bis := p_verbrauchen_bis;
      v_annahme := true;
    else
      raise exception 'Die Haltbarkeit fehlt: bitte das Verbrauchsdatum von Hand setzen.' using errcode = '23514';
    end if;
    if v_bis < v_produziert then
      raise exception 'Das Verbrauchsdatum liegt vor dem Produktionsdatum.' using errcode = '23514';
    end if;
    insert into charge (produkt_id, komponente_id, anlass_id, produziert_am, haltbarkeit_tage, verbrauchen_bis, datum_annahme, erstellt_von)
    values (v_produkt, p_komponente, p_anlass, v_produziert, v_tage, v_bis, v_annahme, v_benutzer)
    returning id into v_charge;
  end if;

  select coalesce(max(e.laufnummer), 0) into v_start from lagereinheit e where e.charge_id = v_charge;

  for i in 1..p_anzahl loop
    versuch := 0;
    loop
      versuch := versuch + 1;
      select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v_serie from generate_series(1, 8);
      exit when not exists (select 1 from lagereinheit e where e.seriennummer = v_serie);
      if versuch > 20 then
        raise exception 'Keine freie Seriennummer gefunden, bitte nochmals versuchen.' using errcode = '40001';
      end if;
    end loop;
    insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit)
    values (v_charge, v_serie, v_start + i, p_menge, p_einheit)
    returning id into v_einheit;
    insert into lagerbewegung (lagereinheit_id, art, benutzer) values (v_einheit, 'eingang', v_benutzer);
    insert into druckauftrag (lagereinheit_id, erstellt_von) values (v_einheit, v_benutzer);
    v_serien := v_serien || v_serie;
  end loop;

  return jsonb_build_object('charge_id', v_charge, 'anzahl', p_anzahl, 'produziert_am', v_produziert,
                            'verbrauchen_bis', v_bis, 'seriennummern', to_jsonb(v_serien));
end
$$;

create or replace function public.etiketten_erstellen_teil(
  p_teil uuid, p_anzahl integer, p_menge numeric, p_koch uuid default null,
  p_produziert_am date default null, p_verbrauchen_bis date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_benutzer uuid := auth.uid();
  v_teil teilproduktion%rowtype;
  v_produkt uuid;
  v_tage integer;
  v_heute date;
  v_produziert date;
  v_bis date;
  v_annahme boolean := false;
  v_charge uuid;
  v_charge_bis date;
  v_start integer;
  v_einheit uuid;
  v_serie text;
  v_serien text[] := '{}';
  i integer;
  versuch integer;
begin
  if v_benutzer is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung, Etiketten zu erstellen.' using errcode = '42501';
  end if;
  perform koch_pruefen(p_koch);
  if p_anzahl is null or p_anzahl < 1 or p_anzahl > 500 then
    raise exception 'Anzahl Beutel: eine ganze Zahl von 1 bis 500.' using errcode = '22023';
  end if;
  if p_menge is null or p_menge <= 0 then
    raise exception 'Menge pro Beutel: eine Zahl über 0.' using errcode = '22023';
  end if;

  select * into v_teil from teilproduktion t where t.id = p_teil for update;
  if not found then
    raise exception 'Diese Teilmenge gibt es nicht (mehr).' using errcode = '23514';
  end if;

  select k.produkt_id, z.haltbarkeit_tage into v_produkt, v_tage
  from komponente k join komponente_zuteilung z on z.id = k.id
  where k.id = v_teil.komponente_id;
  if v_produkt is null then
    raise exception 'Diese Komponente ist noch keinem Produkt zugeordnet.' using errcode = '23514';
  end if;

  -- Ohne Angabe: Nachproduktion bekommt den heutigen Tag, sonst gilt der Tag der Zeile (etikett_produktionstag).
  v_heute := (now() at time zone 'Europe/Zurich')::date;
  if p_produziert_am > v_heute then
    raise exception 'Produktionsdatum: heute oder früher.' using errcode = '23514';
  end if;
  v_produziert := coalesce(p_produziert_am, (select t.tag from etikett_produktionstag(v_teil.komponente_id, p_teil => p_teil) t));
  v_annahme := v_produziert not in (v_teil.produziert_am, v_heute);

  select c.id, c.verbrauchen_bis into v_charge, v_charge_bis from charge c
  where c.komponente_id = v_teil.komponente_id
    and c.saison_id is not distinct from v_teil.saison_id
    and c.welle_nr is not distinct from v_teil.welle_nr
    and c.anlass_id is not distinct from v_teil.anlass_id
    and c.produziert_am = v_produziert;

  if v_charge is not null then
    if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_charge_bis then
      raise exception 'Für diesen Produktionstag gibt es schon Beutel, verbrauchen bis %. Weitere Beutel bekommen dasselbe Datum.', to_char(v_charge_bis, 'DD.MM.YYYY') using errcode = '23514';
    end if;
    v_bis := v_charge_bis;
  else
    if v_tage is not null then
      v_bis := v_produziert + v_tage;
      if p_verbrauchen_bis is not null and p_verbrauchen_bis <> v_bis then
        if p_verbrauchen_bis > v_bis then
          raise exception 'Das Verbrauchsdatum lässt sich nur kürzen, nicht über die Haltbarkeit hinaus verlängern.' using errcode = '23514';
        end if;
        v_bis := p_verbrauchen_bis;
        v_annahme := true;
      end if;
    elsif p_verbrauchen_bis is not null then
      v_bis := p_verbrauchen_bis;
      v_annahme := true;
    else
      raise exception 'Die Haltbarkeit fehlt: bitte das Verbrauchsdatum von Hand setzen.' using errcode = '23514';
    end if;
    if v_bis < v_produziert then
      raise exception 'Das Verbrauchsdatum liegt vor dem Produktionsdatum.' using errcode = '23514';
    end if;
    insert into charge (produkt_id, komponente_id, saison_id, welle_nr, anlass_id, produziert_am, haltbarkeit_tage, verbrauchen_bis, datum_annahme, erstellt_von)
    values (v_produkt, v_teil.komponente_id, v_teil.saison_id, v_teil.welle_nr, v_teil.anlass_id, v_produziert, v_tage, v_bis, v_annahme, v_benutzer)
    returning id into v_charge;
  end if;

  select coalesce(max(e.laufnummer), 0) into v_start from lagereinheit e where e.charge_id = v_charge;

  for i in 1..p_anzahl loop
    versuch := 0;
    loop
      versuch := versuch + 1;
      select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v_serie from generate_series(1, 8);
      exit when not exists (select 1 from lagereinheit e where e.seriennummer = v_serie);
      if versuch > 20 then
        raise exception 'Keine freie Seriennummer gefunden, bitte nochmals versuchen.' using errcode = '40001';
      end if;
    end loop;
    insert into lagereinheit (charge_id, seriennummer, laufnummer, menge, einheit, koch_id, teilproduktion_id)
    values (v_charge, v_serie, v_start + i, p_menge, v_teil.einheit, p_koch, v_teil.id)
    returning id into v_einheit;
    insert into lagerbewegung (lagereinheit_id, art, benutzer) values (v_einheit, 'eingang', v_benutzer);
    insert into druckauftrag (lagereinheit_id, erstellt_von) values (v_einheit, v_benutzer);
    v_serien := v_serien || v_serie;
  end loop;

  return jsonb_build_object('charge_id', v_charge, 'anzahl', p_anzahl, 'produziert_am', v_produziert,
                            'verbrauchen_bis', v_bis, 'seriennummern', to_jsonb(v_serien),
                            'koch', (select name from koch where id = p_koch));
end
$$;

create or replace function public.etiketten_erstellen_lager(
  p_lagerproduktion uuid, p_anzahl integer, p_menge numeric, p_einheit text, p_koch uuid default null,
  p_produziert_am date default null, p_verbrauchen_bis date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  lp lagerproduktion%rowtype;
  v jsonb;
  v_tag date;
begin
  if not lager_recht('etikett_erstellen') then
    raise exception 'Keine Berechtigung für Etiketten.' using errcode = '42501';
  end if;
  perform koch_pruefen(p_koch);
  select * into lp from lagerproduktion where id = p_lagerproduktion for update;
  if not found then
    raise exception 'Lagerproduktion nicht gefunden.' using errcode = 'P0002';
  end if;
  if lp.erledigt_am is null then
    update lagerproduktion set erledigt_am = now() where id = lp.id returning * into lp;
  end if;
  -- Nachproduktion bekommt den heutigen Tag, sonst gilt der Tag der Zeile; ein Datum in der Zukunft lehnt produkt_einlagern ab.
  v_tag := coalesce(p_produziert_am, (select t.tag from etikett_produktionstag(lp.komponente_id, p_lagerproduktion => lp.id) t));

  v := produkt_einlagern(lp.komponente_id, p_anzahl, p_menge, p_einheit, v_tag, p_verbrauchen_bis);
  update lagereinheit set koch_id = p_koch, lagerproduktion_id = lp.id
  where seriennummer in (select jsonb_array_elements_text(v -> 'seriennummern'));
  update lagerbewegung b set grund = 'Lagerproduktion ohne Anlass'
  from lagereinheit e
  where b.lagereinheit_id = e.id and b.art = 'eingang' and e.seriennummer in (select jsonb_array_elements_text(v -> 'seriennummern'));
  return v || jsonb_build_object('koch', (select name from koch where id = p_koch), 'lagerproduktion_id', lp.id);
end
$$;
