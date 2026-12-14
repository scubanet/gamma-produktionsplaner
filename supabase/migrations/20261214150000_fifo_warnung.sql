-- FIFO beim Packen als gelbe Warnung (Dominik, 14.12.2026: «First in, first out ist eigentlich die Regel. Es soll aber nur
-- eine Warnung kommen und auch einen neueren Beutel zulassen.»).
--
-- Bisher stand ein älterer Beutel nur als Hinweis nach dem Einpacken da: der neuere Beutel war schon gebucht. Neu fragt
-- beutel_einpacken vorher, gelb mit «Trotzdem einpacken» (gleiches Muster wie «TK gemischt», Migration 20261214090000).
-- Es sperrt nie.
--
-- «Älter» (Annahme, im UI nicht änderbar):
--  * derselbe Produkt, Beutel frei im Lager (zustand «im_lager», also nicht in einer Kiste und nicht verbraucht/entsorgt);
--  * früheres Verbrauchen-bis; bei gleichem Datum früher produziert;
--  * nicht aus derselben Charge;
--  * nicht aus einer Charge, die für einen anderen Anlass produziert wurde;
--  * noch gut bis zum Service (ein Beutel, der vorher abläuft, ist keine Alternative).
-- Kommt schon ein anderes Gelb (nicht im Bedarf, Soll erreicht, TK gemischt), steht FIFO als Hinweis nach dem Einpacken.
-- Ohne Netz nachgesendet: nur Hinweis, der Beutel wird deswegen nicht «zu klären» (die Scan-Seite hat ohne Netz schon
-- selbst gewarnt).
-- Wie Migration 20261214090000 wird die Funktion in ihrer heutigen Fassung geändert: jede Ersetzung muss genau einmal
-- treffen, sonst bricht die Migration ab.

do $do$
declare
  v_def text;
  v_neu text;
  v_paar text[];
begin
  v_def := pg_get_functiondef('public.beutel_einpacken(text, text, boolean, timestamptz, boolean)'::regprocedure);
  v_neu := v_def;
  foreach v_paar slice 1 in array array[
    -- Deklaration
    [$a$  v_tk_mix boolean := false;$a$,
     $a$  v_tk_mix boolean := false;
  v_fifo text;$a$],
    -- Prüfung vor der Rückfrage
    [$a$  if v_code is not null and not p_ohne_netz and (v_rot or not p_bestaetigt) then$a$,
     $a$  -- FIFO (Migration 20261214150000): älterer Beutel desselben Produkts frei im Lager. Gelb mit Bestätigung, sperrt nicht.
  if not v_rot and v_bis is not null then
    select e.seriennummer, coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis, count(*) over () as anzahl
      into v_aelter
    from lagereinheit e join charge c on c.id = e.charge_id
    where c.produkt_id = v_charge.produkt_id and e.zustand = 'im_lager' and e.id <> v_einheit.id and c.id <> v_charge.id
      and (c.anlass_id is null or c.anlass_id = v_service.anlass_id)
      and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= greatest(coalesce(v_service.datum, v_tag), v_tag)
      and (coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) < v_bis
           or (coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) = v_bis and c.produziert_am < v_charge.produziert_am))
    order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), c.produziert_am, e.seriennummer
    limit 1;
    if found then
      v_fifo := case when v_aelter.anzahl > 1 then v_aelter.anzahl || ' ältere Beutel im Lager, der älteste ' else 'Älterer Beutel im Lager: ' end
                || v_aelter.seriennummer || ', verbrauchen bis ' || to_char(v_aelter.verbrauchen_bis, 'DD.MM.YYYY')
                || ' (dieser bis ' || to_char(v_bis, 'DD.MM.YYYY') || ').';
      if v_code is null and not p_ohne_netz then
        v_code := 'aelterer_beutel';
        v_meldung := v_fifo || ' Trotzdem einpacken?';
      else
        v_hinweise := v_hinweise || jsonb_build_object('code', 'aelterer_beutel', 'text', v_fifo);
      end if;
    end if;
  end if;

  if v_code is not null and not p_ohne_netz and (v_rot or not p_bestaetigt) then$a$],
    -- Alter Hinweis nach dem Einpacken entfällt (steht jetzt oben).
    [$a$  select e.seriennummer, coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis into v_aelter
  from lagereinheit e join charge c on c.id = e.charge_id
  where c.produkt_id = v_charge.produkt_id and e.zustand = 'im_lager' and e.id <> v_einheit.id
    and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) < v_bis
    and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= greatest(coalesce(v_service.datum, v_tag), v_tag)
  order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), e.seriennummer limit 1;
  if found then
    v_hinweise := v_hinweise || jsonb_build_object('code', 'aelterer_beutel',
      'text', 'Älterer Beutel im Lager: ' || v_aelter.seriennummer || ', bis ' || to_char(v_aelter.verbrauchen_bis, 'DD.MM.YYYY') || '.');
  end if;
$a$,
     ''],
    -- Grund in der Lagerbewegung
    [$a$when 'tk_gemischt' then 'TK gemischt' else v_code end$a$,
     $a$when 'tk_gemischt' then 'TK gemischt' when 'aelterer_beutel' then 'trotz älterem Beutel' else v_code end$a$]
  ] loop
    if (length(v_neu) - length(replace(v_neu, v_paar[1], ''))) / length(v_paar[1]) <> 1 then
      raise exception 'beutel_einpacken: Text nicht genau einmal gefunden: %', v_paar[1];
    end if;
    v_neu := replace(v_neu, v_paar[1], v_paar[2]);
  end loop;
  execute v_neu;
end;
$do$;
