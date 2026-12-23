-- Kontrolle: abgehakt, aber kein Beutel (Wunsch Dominik 23.12.2026).
-- Beim Packen für Spiel 1 und 2 fehlten Produkte, die im Küchenpass abgehakt waren, aber nie ein Etikett bekamen
-- (z. B. geschmorte Rindsschulter). Die Vorausplanung zählt ein Häkchen ohne Beutel als erledigt; niemand merkte es.
-- Neue Regel kontrolle_ohne_beutel (gelb, sperrt nichts): Bedarf im Zeitraum, abgehakt ohne eigene Charge
-- (vorausplanung.abgehakt), nicht gepackt (2 % Toleranz) und kein Beutel im Lager, der bis zum Bedarfstag hält.
-- Eine Zeile pro Produkt und Anlass, Menge über alle betroffenen Services.

insert into public.pruefregel (code, farbe, text) values
  ('kontrolle_ohne_beutel', 'gelb', 'Als produziert abgehakt, aber kein Beutel im Lager: Etikett fehlt oder nicht produziert')
on conflict (code) do update set farbe = excluded.farbe, text = excluded.text;

do $do$
declare
  d text;
  neu text;
begin
  d := pg_get_functiondef('public.kontrolle_produktion(date,integer)'::regprocedure);
  neu := replace(d, $a$from prod_treffer t
where t.code is not null;$a$, $a$from prod_treffer t
where t.code is not null
union all
-- Abgehakt, aber kein Beutel: eine Zeile pro Produkt und Anlass, beim ersten betroffenen Bedarf
select 'kontrolle_ohne_beutel', b.produkt_id, min(b.produkt), b.anlass_id, min(b.anlass),
       (array_agg(b.service order by b.datum, b.service))[1]
         || case count(*) when 1 then '' when 2 then ' und 1 weiterer Service' else ' und ' || count(*) - 1 || ' weitere Services' end,
       min(b.datum), min(b.fruehestens), min(b.spaetestens), sum(b.menge_bedarf - b.menge_gepackt), min(b.einheit), b.gruppe, null::date
from b cross join grenze g
where b.abgehakt and b.datum <= g.zeitraum_bis and b.menge_gepackt < b.menge_bedarf * 0.98
  and not exists (
    select 1 from lagereinheit e join charge c on c.id = e.charge_id
    where c.produkt_id = b.produkt_id and e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= b.datum)
group by b.produkt_id, b.anlass_id, b.gruppe;$a$);
  if neu = d then raise exception 'kontrolle_produktion: Schluss nicht gefunden'; end if;
  execute neu;

  d := pg_get_functiondef('public.kontrolle(date,integer,boolean)'::regprocedure);
  neu := replace(d, $a$when t.code in ('kontrolle_ohne_werktag', 'kontrolle_ohne_haltbarkeit') then ''$a$,
                    $a$when t.code in ('kontrolle_ohne_werktag', 'kontrolle_ohne_haltbarkeit', 'kontrolle_ohne_beutel') then ''$a$);
  if neu = d then raise exception 'kontrolle: Stelle «bezuege» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$                when 'kontrolle_anlasstag' then$a$,
    $a$                when 'kontrolle_ohne_beutel' then '; im Küchenpass abgehakt, ohne eigene Charge, nicht gepackt (2 % Toleranz) und kein Beutel im Lager, der bis zum Bedarfstag hält; Menge = Bedarf minus Gepacktes bis ' || to_char((select zeitraum_bis from grenze), 'DD.MM.YYYY')
                when 'kontrolle_anlasstag' then$a$);
  if neu = d then raise exception 'kontrolle: Stelle «herleitung» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$when 'kontrolle_anlasstag' then 3$a$, $a$when 'kontrolle_anlasstag' then 3 when 'kontrolle_ohne_beutel' then 3$a$);
  if neu = d then raise exception 'kontrolle: Stelle «rang» nicht gefunden'; end if;
  execute neu;
end
$do$;
