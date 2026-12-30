-- Produkte in Stück planen (Wunsch Dominik 30.12.2026: «Produkte in Stückzahlen und nicht in Gewicht planen», Capuns-Madeleine 3000 Stück).
--
-- Eine Lagerproduktion in Stück ging schon, zählte aber nirgends gegen einen Bedarf in kg, und der Einkauf konnte sie nicht rechnen.
-- Mit komponente.stueck_g (Gewicht pro Stück, bisher nur für die Patisserie auf der Mep-Liste) wird umgerechnet:
--  1. menge_in_gruppe: Menge in die Gruppe des Bedarfs («kg|l» oder «Stk»); ohne Stückgewicht null.
--  2. menge_umrechnen: Vorschlag im Dialog «Einplanen» in die gewählte Einheit; Stück aufgerundet.
--  3. lager_deckung: offene Lagerproduktion in Stück deckt Bedarf in kg und umgekehrt.
--  4. vorausplanung, vorausplanung_produkt, anlass_lager_anrechnung: ebenso der Lagerbestand. Hat ein Produkt Bedarf in beiden
--     Einheiten, zählt der Bestand nur für den Bedarf in seiner eigenen Einheit, damit nichts doppelt vergeben wird.
--  5. einkauf_tag: Zutaten für Stück = Stück × Stückgewicht.
-- Ohne Stückgewicht bleibt alles wie bisher. Packliste und Lagerbedarf pro Service rechnen weiter nur in derselben Einheit.

create function public.menge_in_gruppe(p_menge numeric, p_einheit text, p_stueck_g numeric, p_gruppe text)
returns numeric
language sql immutable
set search_path = public
as $$
  select case
    when p_einheit = p_gruppe or (p_einheit in ('kg', 'l', 'kg|l') and p_gruppe = 'kg|l') then p_menge
    when p_stueck_g > 0 and p_einheit = 'Stk' and p_gruppe = 'kg|l' then p_menge * p_stueck_g / 1000
    when p_stueck_g > 0 and p_einheit in ('kg', 'l', 'kg|l') and p_gruppe = 'Stk' then p_menge * 1000 / p_stueck_g
  end
$$;
comment on function public.menge_in_gruppe(numeric, text, numeric, text) is
  'Menge in der Gruppe «kg|l» oder «Stk», Stück über das Stückgewicht in Gramm (1 l = 1 kg angenommen); null, wenn nicht umrechenbar.';

create function public.menge_umrechnen(p_menge numeric, p_von text, p_nach text, p_stueck_g numeric default null)
returns numeric
language sql immutable
set search_path = public
as $$
  -- erst runden, dann aufrunden: 39 kg à 13 g sind 3000 Stück, nicht 3001
  select case when p_nach = 'Stk' and p_von <> 'Stk' then ceil(round(x.m, 6)) else round(x.m, 3) end
  from (select menge_in_gruppe(p_menge, p_von, p_stueck_g, case when p_nach in ('kg', 'l') then 'kg|l' else p_nach end) as m) x
$$;
comment on function public.menge_umrechnen(numeric, text, text, numeric) is
  'Menge in eine andere Einheit (kg, l, Stk) über das Gewicht pro Stück in Gramm; Stück aufgerundet, null ohne Stückgewicht.';

revoke execute on function public.menge_in_gruppe(numeric, text, numeric, text), public.menge_umrechnen(numeric, text, text, numeric) from public, anon;
grant execute on function public.menge_in_gruppe(numeric, text, numeric, text), public.menge_umrechnen(numeric, text, text, numeric) to authenticated;

comment on column public.komponente.stueck_g is
  'Gewicht eines Stücks in Gramm (Madeleine, Brownie). Rechnet Stück und kg ineinander um: Planung, Lager, Einkauf, Mep-Liste. Gilt für alle Komponenten desselben Produkts.';

-- pg_get_viewdef lässt das Schema nur weg, wenn public im Suchpfad liegt.
set search_path = public, extensions;

-- Ersetzt eine Stelle und bricht ab, wenn sie nicht genau einmal vorkommt.
create function pg_temp.ersetze(d text, alt text, neu text) returns text language plpgsql as $$
begin
  if (length(d) - length(replace(d, alt, ''))) / length(alt) <> 1 then
    raise exception 'Stelle nicht genau einmal gefunden: %', left(alt, 80);
  end if;
  return replace(d, alt, neu);
end $$;

do $mig$
declare
  d text;
  umgerechnet constant text := E'), lager as materialized (\n'
    || E'  select * from lager_roh\n  union all\n'
    || E'  -- in die andere Einheit umgerechnet, wenn es in der eigenen keinen Bedarf gibt\n'
    || E'  select l.produkt_id, u.gruppe, %s menge_in_gruppe(l.menge, l.gruppe, st.stueck_g, u.gruppe)%s\n'
    || E'  from lager_roh l\n'
    || E'  join (select k.produkt_id, max(k.stueck_g) as stueck_g from komponente k where k.stueck_g is not null group by k.produkt_id) st on st.produkt_id = l.produkt_id\n'
    || E'  cross join lateral (select case when l.gruppe = ''Stk'' then ''kg|l'' else ''Stk'' end as gruppe) u\n'
    || E'  where not exists (select 1 from %s b where b.produkt_id = l.produkt_id and b.gruppe = l.gruppe)\n';
begin
  -- 3. offene Lagerproduktion
  d := pg_get_functiondef('public.lager_deckung(date)'::regprocedure);
  d := pg_temp.ersetze(d, 'l_rest numeric[];', 'l_rest numeric[]; l_stueck numeric[];');
  d := pg_temp.ersetze(d, 'v_vorschlag numeric;', 'v_vorschlag numeric; v_faktor numeric;');
  d := pg_temp.ersetze(d, 'array_agg(x.menge order by x.tag, x.id)', 'array_agg(x.menge order by x.tag, x.id), array_agg(x.stueck_g order by x.tag, x.id)');
  d := pg_temp.ersetze(d, 'into l_produkt, l_gruppe, l_tag, l_bis, l_rest', 'into l_produkt, l_gruppe, l_tag, l_bis, l_rest, l_stueck');
  d := pg_temp.ersetze(d, 'z.haltbarkeit_tage, l.menge, l.id', 'z.haltbarkeit_tage, l.menge, l.id, k.stueck_g');
  d := pg_temp.ersetze(d, 'l_produkt[i] = r.produkt_id and l_gruppe[i] = r.gruppe and', 'l_produkt[i] = r.produkt_id and');
  d := pg_temp.ersetze(d, 'v_nimmt := least(l_rest[i], v_offen);',
    E'-- Faktor von der Einheit der Lagerproduktion zu der des Bedarfs; null = nicht umrechenbar\n          v_faktor := menge_in_gruppe(1, l_gruppe[i], l_stueck[i], r.gruppe);\n          continue when v_faktor is null;\n          v_nimmt := least(l_rest[i] * v_faktor, v_offen);');
  d := pg_temp.ersetze(d, 'l_rest[i] := l_rest[i] - v_nimmt;', 'l_rest[i] := l_rest[i] - v_nimmt / v_faktor;');
  execute d;

  -- 4. Lagerbestand
  d := pg_get_functiondef('public.vorausplanung(date)'::regprocedure);
  d := pg_temp.ersetze(d, '), lager as materialized (', '), lager_roh as materialized (');
  d := pg_temp.ersetze(d, 'sum(e.menge) as menge, false as ohne_etikett', 'sum(e.menge) as menge, false as ohne_etikett, null::numeric as stueck_g');
  d := pg_temp.ersetze(d, 'o.menge, true from lagerproduktion_ohne_etikett(p_heute) o', 'o.menge, true, null::numeric from lagerproduktion_ohne_etikett(p_heute) o');
  d := pg_temp.ersetze(d, '), reihenfolge as materialized (', format(umgerechnet, 'l.verbrauchen_bis,', ', l.ohne_etikett, st.stueck_g', 'bedarf') || '), reihenfolge as materialized (');
  d := pg_temp.ersetze(d, 'as mit_ohne_etikett', E'as mit_ohne_etikett,\n         (select max(l.stueck_g) from lager l where l.produkt_id = n.produkt_id and l.gruppe = n.gruppe and l.verbrauchen_bis >= n.datum) as umgerechnet_g');
  d := pg_temp.ersetze(d, 'case when f.kg_l then ''1 l = 1 kg angenommen'' end,', E'case when f.kg_l then ''1 l = 1 kg angenommen'' end,\n         case when f.umgerechnet_g is not null then ''Bestand umgerechnet mit '' || trim_scale(f.umgerechnet_g) || '' g pro Stück'' end,');
  execute d;

  d := pg_get_functiondef('public.vorausplanung_produkt(date)'::regprocedure);
  d := pg_temp.ersetze(d, '), lager as materialized (', '), lager_roh as materialized (');
  d := pg_temp.ersetze(d, '), termin as materialized (', format(umgerechnet, '', '', 'b') || '), termin as materialized (');
  execute d;

  d := pg_get_viewdef('public.anlass_lager_anrechnung'::regclass);
  d := pg_temp.ersetze(d, 'COALESCE(sum(b.menge), (0)::numeric) AS bestand', 'COALESCE(sum(menge_in_gruppe(b.menge, b.gruppe, b.stueck_g, d.gruppe)), (0)::numeric) AS bestand');
  d := pg_temp.ersetze(d, 'COALESCE(sum(b.menge) FILTER', 'COALESCE(sum(menge_in_gruppe(b.menge, b.gruppe, b.stueck_g, d.gruppe)) FILTER');
  d := pg_temp.ersetze(d, 'LEFT JOIN bestand b ON (((b.produkt_id = d.produkt_id) AND (b.gruppe = d.gruppe)))',
    'LEFT JOIN (select b0.*, (select max(k.stueck_g) from komponente k where k.produkt_id = b0.produkt_id) as stueck_g from bestand b0) b
       ON (b.produkt_id = d.produkt_id AND (b.gruppe = d.gruppe OR (b.stueck_g is not null
           AND NOT EXISTS (select 1 from netto x where x.produkt_id = b.produkt_id and x.gruppe = b.gruppe))))');
  d := pg_temp.ersetze(d, 'Beutel in anderer Einheit, 1 l = 1 kg angenommen', 'Beutel in anderer Einheit umgerechnet (1 l = 1 kg angenommen, Stück über das Stückgewicht)');
  execute 'create or replace view public.anlass_lager_anrechnung with (security_invoker = true) as ' || d;

  -- 5. Einkauf
  d := pg_get_functiondef('public.einkauf_tag(date)'::regprocedure);
  d := pg_temp.ersetze(d, 'case when r.einheit in (''kg'', ''l'') then r.menge * 1000 end as menge_g', 'menge_in_gruppe(r.menge, r.einheit, z.stueck_g, ''kg|l'') * 1000 as menge_g');
  d := pg_temp.ersetze(d, 'when w.einheit not in (''kg'', ''l'') then ''Einheit '' || w.einheit || '' nicht umrechenbar''',
    'when w.einheit = ''Stk'' and w.menge_g is null then ''Gewicht pro Stück fehlt''
              when w.einheit not in (''kg'', ''l'', ''Stk'') then ''Einheit '' || w.einheit || '' nicht umrechenbar''');
  d := pg_temp.ersetze(d, '''weg'', w.weg, ''herleitung'', w.herleitung)',
    '''weg'', w.weg, ''herleitung'', w.herleitung || case when w.einheit = ''Stk'' and w.menge_g is not null then ''; '' || trim_scale(w.menge) || '' Stk = '' || trim_scale(round(w.menge_g / 1000, 3)) || '' kg (Gewicht pro Stück)'' else '''' end)');
  execute d;
end
$mig$;

reset search_path;
