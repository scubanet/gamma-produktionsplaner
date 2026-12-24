-- Komponente «ohne Etikett»: selbst produziert, aber lose gelagert (z. B. Roggenbrotchips im GN 1/1, Dominik 24.12.2026).
-- Solche Ware bekommt keine Beutel und keine Etiketten. Sie soll darum
--   - auf der Packliste zum Abhaken stehen statt als fehlende Beutel (packliste_soll, packliste_ohne_etikett)
--   - nach dem Abhaken im Küchenpass nicht als «kein Beutel im Lager» gemeldet werden (kontrolle_ohne_beutel)
-- Produktion, Wellen und Einkauf der Zutaten bleiben wie bisher.

alter table public.komponente add column if not exists ohne_etikett boolean not null default false;
comment on column public.komponente.ohne_etikett is 'Lose gelagert (z. B. im GN), ohne Beutel und Etikett: auf der Packliste von Hand abhaken, keine Meldung «kein Beutel im Lager». Produktion und Einkauf bleiben.';

create or replace view public.komponente_zuteilung with (security_invoker = true) as
select id, kollektion_id, kategorie, quelle_zeile, name, cf_stufe, produktion, lager_0_2, lager_tk, lager_gedeckt, lager_tage,
       regeneration, bemerkung, hauptartikel_id, rezept_id,
       case when cf_stufe = any (array[4, 5]) then 'Zukauf'
            when cardinality(produktion) = 0 then 'offen'
            else 'ok' end as status,
       case when cf_stufe = any (array[4, 5]) then null::integer
            when coalesce(lager_tage, 0) > 0 then lager_tage
            when lager_tk then (select s.haltbarkeit_tage from produktionssystem s where s.code = 'TK')
            else nullif((select max(p.haltbarkeit_tage) from produktionssystem p where p.code = any (k.produktion) and p.code <> 'Minute'), 0) end as haltbarkeit_tage,
       (produktion = array['Minute']) as nur_vor_ort,
       lager_trocken, ab_lager, posten,
       (select p.lagerort_id from produkt p where p.id = k.produkt_id) as lagerort_id,
       sauce_etikett, stueck_g, ohne_etikett
from komponente k;

create or replace view public.packliste_soll with (security_invoker = true) as
select b.service_id, k.produkt_id, b.einheit_total as einheit,
       case when count(*) filter (where b.menge is null) = 0 then round(sum(b.menge), 3) end as soll,
       count(*)::integer as komponenten
from service_komponente_bedarf b
join komponente_zuteilung z on z.id = b.komponente_id
join komponente k on k.id = b.komponente_id
where z.status = 'ok' and z.haltbarkeit_tage is not null and not z.nur_vor_ort and k.produkt_id is not null and not k.ohne_etikett
group by b.service_id, k.produkt_id, b.einheit_total;

create or replace view public.packliste_ohne_etikett with (security_invoker = true) as
select b.service_id, b.komponente_id, z.name as komponente, z.kategorie, b.einheit_total as einheit, round(b.menge, 3) as menge,
       case when z.status <> 'ok' then 'Status ' || z.status
            when z.nur_vor_ort then 'nur vor Ort'
            when k.ohne_etikett then 'lose gelagert'
            when z.haltbarkeit_tage is null then 'Haltbarkeit fehlt'
            else 'kein Produkt' end as grund
from service_komponente_bedarf b
join komponente_zuteilung z on z.id = b.komponente_id
join komponente k on k.id = b.komponente_id
where not (z.status = 'ok' and z.haltbarkeit_tage is not null and not z.nur_vor_ort and k.produkt_id is not null and not k.ohne_etikett);

do $do$
declare
  d text := pg_get_functiondef('public.kontrolle_produktion(date,integer)'::regprocedure);
  neu text;
begin
  neu := replace(d, $a$where b.abgehakt and b.datum <= g.zeitraum_bis and b.menge_gepackt < b.menge_bedarf * 0.98
$a$, $a$where b.abgehakt and b.datum <= g.zeitraum_bis and b.menge_gepackt < b.menge_bedarf * 0.98
  -- Lose gelagerte Ware hat nie Beutel
  and not exists (select 1 from komponente ko where ko.produkt_id = b.produkt_id and ko.ohne_etikett)
$a$);
  if neu = d then raise exception 'kontrolle_produktion: Regel kontrolle_ohne_beutel nicht gefunden'; end if;
  execute neu;
end
$do$;

update public.komponente
set ohne_etikett = true,
    bemerkung = 'Neu 02.11.2026 Spengler Cup · Dominik 24.12.2026: Roggenbrot wird eingekauft, Chips machen wir selbst; lose im GN 1/1 gelagert, ohne Etikett'
where id = '6ce96b5f-60ea-462c-b171-8e3a635a5cb8';
