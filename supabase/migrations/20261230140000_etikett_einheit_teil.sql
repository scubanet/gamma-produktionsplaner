-- Einheit beim Etikettendruck wählen (Wunsch Dominik 30.12.2026): «nicht nur die Menge, sondern auch, ob es Kilo, Liter oder Stück sind».
--
-- etiketten_erstellen, _anlass und _lager nehmen die Einheit schon entgegen; bei Teilmengen galt immer die Einheit der Teilmenge.
-- Neu: p_einheit am Ende, freiwillig. Ohne Angabe gilt wie bisher die Einheit der Teilmenge.
-- Die Funktion wird ersetzt statt überladen, sonst wäre ein Aufruf ohne p_einheit mehrdeutig.

drop function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date);

create function public.etiketten_erstellen_teil(
  p_teil uuid, p_anzahl integer, p_menge numeric, p_koch uuid default null,
  p_produziert_am date default null, p_verbrauchen_bis date default null, p_einheit text default null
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

  if p_einheit is not null and p_einheit not in ('kg', 'l', 'Stk') then
    raise exception 'Einheit: kg, l oder Stk.' using errcode = '22023';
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
    values (v_charge, v_serie, v_start + i, p_menge, coalesce(p_einheit, v_teil.einheit), p_koch, v_teil.id)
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

comment on function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date, text) is
  'Charge und Beutel für eine Teilmenge anlegen (auch wenn die Zeile noch nicht abgehakt ist), mit Koch. Jeder Beutel kennt seine Teilmenge. p_einheit: kg, l oder Stk; leer = Einheit der Teilmenge.';
revoke execute on function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date, text) from public, anon;
grant execute on function public.etiketten_erstellen_teil(uuid, integer, numeric, uuid, date, date, text) to authenticated;
