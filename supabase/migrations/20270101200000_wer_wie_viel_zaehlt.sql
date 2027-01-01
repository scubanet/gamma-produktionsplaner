-- Wer wie viel zählt (Dominik 01.01.2027): «mich darfst du nicht zählen und meinen STV nur zu 50 %».
-- mitarbeiter.zaehlt = Anteil als Arbeitskraft in der Produktion: 1 ganz, 0.5 halb, 0 gar nicht. Stunden und Leute der Küche
-- rechnen damit. Die eigene Arbeitszeit der Person (besetzung_tag, Tagesplan) bleibt unverändert.
-- Danach stehen die Werte und team_rahmen als Daten in der Datenbank, nicht hier.

alter table public.mitarbeiter add column zaehlt numeric not null default 1 check (zaehlt between 0 and 1);
comment on column public.mitarbeiter.zaehlt is 'Anteil als Arbeitskraft in der Produktion: 1 = ganz, 0.5 = halb, 0 = zählt nicht (z. B. Leitung). Für Summe der Besetzung und Auslastung.';
comment on table public.team_rahmen is 'Küche Hünenberg: festes Team und wie weit es mit Freelancern wächst, in Köpfen ohne Personen mit zaehlt = 0. Eine Zeile.';

create or replace view public.besetzung_tag with (security_invoker = true) as
select b.tag, b.mitarbeiter_id, m.name, m.posten, m.art, m.reihenfolge, b.beginn, b.ende, b.pause_min, b.bemerkung,
       (extract(epoch from (b.ende - b.beginn)) / 60)::int - b.pause_min as arbeit_min,
       to_char(b.beginn, 'HH24:MI') || '–' || to_char(b.ende, 'HH24:MI') || ' = '
         || trim_scale(round(extract(epoch from (b.ende - b.beginn)) / 3600.0, 2)) || ' h − ' || b.pause_min || ' min Pause = '
         || trim_scale(round(((extract(epoch from (b.ende - b.beginn)) / 60) - b.pause_min) / 60.0, 2)) || ' h' as herleitung,
       m.zaehlt
from public.besetzung b
join public.mitarbeiter m on m.id = b.mitarbeiter_id;

create or replace view public.besetzung_tag_summe with (security_invoker = true) as
select tag, posten, (count(*) filter (where zaehlt > 0))::int as personen, round(sum(arbeit_min * zaehlt))::int as arbeit_min,
       count(*) filter (where zaehlt > 0) || ' Personen: '
         || string_agg(name || case when zaehlt = 0 then ' zählt nicht' else ' ' || trim_scale(round(arbeit_min / 60.0, 2)) || ' h' || case when zaehlt < 1 then ' × ' || trim_scale(zaehlt * 100) || ' %' else '' end end, ' + ' order by reihenfolge, name)
         || ' = ' || trim_scale(round(sum(arbeit_min * zaehlt) / 60.0, 2)) || ' h' as herleitung,
       sum(zaehlt) as kraefte
from public.besetzung_tag
group by tag, posten;

create or replace function public.leute_leistung(p_heute date)
returns table(kg_pro_person numeric, produkte_pro_person numeric, tage integer, herleitung text)
language sql stable
set search_path = public
as $$
  with t as (
    select c.produziert_am as tag, count(distinct c.produkt_id)::numeric as n, coalesce(sum(e.menge) filter (where e.einheit in ('kg', 'l')), 0) as kg
    from lagereinheit e join charge c on c.id = e.charge_id
    where c.produziert_am between p_heute - 90 and p_heute
      and not exists (select 1 from lagerbewegung b where b.lagereinheit_id = e.id and b.grund = 'nicht produziert')
      and not exists (select 1 from komponente k where k.produkt_id = c.produkt_id and k.posten = 'Patisserie')
    group by c.produziert_am
  ), x as (
    select sum(t.kg) as kg, sum(t.n) as n, sum(b.kraefte) as p, count(*)::integer as tage
    from t join besetzung_tag_summe b on b.tag = t.tag and b.posten = 'Küche'
    where t.kg > 0 and b.kraefte > 0
  )
  select nullif(round(x.kg / x.p, 1), 0), nullif(round(x.n / x.p, 2), 0), x.tage,
         round(x.kg) || ' kg in ' || x.n || ' Produkten, geteilt durch ' || trim_scale(x.p) || ' Arbeitstage an ' || x.tage || ' Tagen mit eingetragener Besetzung (letzte 90 Tage)'
         || coalesce((select '; ' || string_agg(m.name || case when m.zaehlt = 0 then ' zählt nicht' else ' zählt ' || trim_scale(m.zaehlt * 100) || ' %' end, ', ' order by m.reihenfolge, m.name)
                      from mitarbeiter m where m.zaehlt < 1 and m.aktiv and m.posten = 'Küche'), '')
  from x
$$;

create or replace function public.produktion_auslastung(p_heute date, p_ab date default null)
returns table(tag date, produkte integer, produkte_eingeplant integer, produkte_grenze numeric, kg numeric, kg_eingeplant numeric, kg_grenze numeric,
              blast_kg numeric, blast_stunden numeric, blast_grenze numeric, eis_kg numeric, eis_grenze numeric,
              patisserie_produkte integer, auslastung_pct integer, engpass text, stand text, leute integer, leute_noetig numeric, leute_eingeteilt integer, herleitung text)
language sql stable
set search_path = public
as $$
  with g as (
    select (select max(x.stunden_pro_tag) from kuehlgeraet x where x.weg = 'blast') as blast,
           (select max(x.stunden_pro_tag) from kuehlgeraet x where x.weg = 'eiswasser' and x.kg_kuehlen is not null) as eis,
           r.kg, r.produkte, r.kg_max, r.produkte_max
    from produktion_richtwert(p_heute) r
  ), z as (
    select v.tag, false as fest, v.patisserie, v.kg, v.kuehlweg from produktion_vorschlag(p_heute, p_ab) v
    union all
    select e.tag, true, e.patisserie, e.kg, e.kuehlweg from produktion_eingeplant(coalesce(p_ab, p_heute)) e
  ), t as (
    select z.tag,
           (count(*) filter (where not z.patisserie))::integer as n, (count(*) filter (where z.fest and not z.patisserie))::integer as n_fest,
           coalesce(sum(z.kg) filter (where not z.patisserie), 0) as kg, coalesce(sum(z.kg) filter (where z.fest and not z.patisserie), 0) as kg_fest,
           coalesce(sum(z.kg) filter (where z.kuehlweg like 'blast%'), 0) as b_kg, coalesce(sum(kuehl_stunden(z.kuehlweg, z.kg)) filter (where z.kuehlweg like 'blast%'), 0) as b_std,
           coalesce(sum(z.kg) filter (where z.kuehlweg = 'eiswasser'), 0) as e_kg, sum(kuehl_stunden(z.kuehlweg, z.kg)) filter (where z.kuehlweg = 'eiswasser') as e_std,
           (count(*) filter (where z.patisserie))::integer as n_pat
    from z group by z.tag
  ), a as (
    select t.*, g.blast, g.eis, nullif(g.kg, 0) as g_kg, nullif(g.produkte, 0) as g_n, g.kg_max, g.produkte_max, m.art, m.anteil
    from t cross join g
    left join lateral (
      select x.art, x.anteil from (values ('kuehlen', t.b_std / nullif(g.blast, 0)), ('eiswasser', t.e_std / nullif(g.eis, 0)), ('menge', t.kg / nullif(g.kg, 0)), ('produkte', t.n / nullif(g.produkte, 0))) x(art, anteil)
      where x.anteil is not null order by x.anteil desc limit 1
    ) m on true
  )
  , l as (select * from leute_leistung(p_heute)), tr as (select * from team_rahmen limit 1)
  -- wer nur teilweise zählt, ist ein Kopf, aber keine ganze Arbeitskraft: der Rest muss von anderen kommen
  , ab as (select coalesce(sum(1 - m.zaehlt), 0) as fehlt from mitarbeiter m where m.aktiv and m.art = 'fest' and m.posten = 'Küche' and m.zaehlt > 0)
  select a.tag, a.n, a.n_fest, a.g_n, round(a.kg, 1), round(a.kg_fest, 1), a.g_kg,
         round(a.b_kg, 1), round(a.b_std, 1), a.blast, round(a.e_kg, 1), round(a.eis / nullif(kuehl_stunden('eiswasser', 1), 0), 0), a.n_pat,
         round(a.anteil * 100)::integer, a.art,
         case when a.anteil is null then 'ohne_grenze' when a.anteil <= 0.8 then 'luft' when a.anteil <= 1 then 'voll' else 'darueber' end,
         least(greatest(ceil(p.noetig)::integer, tr.fest), tr.hoechstens), round(p.noetig, 1), be.personen,
         concat_ws('; ',
           'Blastfreezer: ' || trim_scale(round(a.b_kg, 1)) || ' kg belegen ' || trim_scale(round(a.b_std, 1)) || ' von ' || trim_scale(a.blast) || ' Stunden (Annahmen siehe Kühlgeräte), mit Patisserie',
           case when a.e_kg > 0 then 'Eiswasser: ' || trim_scale(round(a.e_kg, 1)) || ' kg' || case when a.eis is null then ', Leistung [Menge]' else ' von höchstens ' || trim_scale(round(a.eis / nullif(kuehl_stunden('eiswasser', 1), 0), 0)) || ' kg' end end,
           'Küche: ' || trim_scale(round(a.kg, 1)) || ' kg in ' || a.n || ' Produkten, davon eingeplant ' || trim_scale(round(a.kg_fest, 1)) || ' kg in ' || a.n_fest,
           'Richtwert ' || coalesce(a.g_kg::text, '[kg]') || ' kg und ' || coalesce(a.g_n::text, '[Anzahl]') || ' Produkte = Median der 10 stärksten Tage der letzten 90 Tage (stärkster Tag ' || coalesce(a.kg_max::text, '–') || ' kg, ' || coalesce(a.produkte_max::text, '–') || ' Produkte)',
           'Leute: ' || coalesce(trim_scale(round(p.noetig, 1))::text, '[Anzahl]') || ' nötig (das Grössere aus kg ÷ ' || coalesce(l.kg_pro_person::text, '[kg]') || ' und Produkte ÷ ' || coalesce(l.produkte_pro_person::text, '[Anzahl]')
             || ' pro Person' || case when ab.fehlt > 0 then ', plus ' || trim_scale(ab.fehlt) || ' für Leute, die nur teilweise zählen' else '' end || '), gerundet und zwischen ' || tr.fest || ' und ' || tr.hoechstens || ' gehalten; Grundlage: ' || coalesce(l.herleitung, 'noch keine Besetzung eingetragen'))
  from a
  cross join ab
  left join l on true
  left join tr on true
  left join lateral (select greatest(a.kg / l.kg_pro_person, a.n / l.produkte_pro_person) + ab.fehlt as noetig) p on true
  left join besetzung_tag_summe be on be.tag = a.tag and be.posten = 'Küche'
  order by a.tag
$$;
