-- Lagerware (Hinweis Dominik 05.12.2026: «Butterportionen haben wir an Lager und sind selber gemacht»).
-- «Butter Portion» stand als Zukauf (CF 5) und erschien darum im Einkauf (Spengler Cup, Weihnachtsfeier Gut Altstad).
-- Richtig ist: GAMMA produziert sie auf Vorrat, für einen Anlass wird nur aus dem Lager entnommen.
-- Neu:
--  1. komponente.ab_lager: Lagerware = Eigenproduktion auf Vorrat. Kein Einkauf, keine Welle, keine Produktion pro Anlass.
--  2. komponente_zuteilung: Spalte ab_lager angehängt (Status bleibt offen/ok/Zukauf wie bisher).
--  3. einkauf_bedarf: Lagerware fällt heraus (alle drei Wege: Welle, Anlass der Saison, Kleinanlass).
--  4. bedarf_service_welle: Lagerware bekommt keine Welle, auch wenn sie später ein System mit Haltbarkeit erhält.
--  5. produktion_checkliste_anlass: art 'lager' (Küchenpass zeigt «aus dem Lager», «Heute» listet sie nicht als Produktion).
--  6. tagesliste: «Aus dem Lager: <Komponente>» am Vortag des Services mit der Menge laut Planung (wie die Lagerentnahme
--     der Beutel). Ohne Beutel und ohne Bestand: der Bestand an Lagerware wird (noch) nicht geführt.
--  7. Daten: «Butter Portion» ist Lagerware, nicht mehr Zukauf (CF-Stufe leer). Produktionssystem und Lagerung bleiben
--     offen («System durch Philipp zuteilen»).
-- Kontrolle: Einkauf ohne Butter Portion (vorher 457 Zeilen, nachher 455), Wellen unverändert, Checkliste Anlass gleich viele Zeilen.

-- 1. Spalte ----------------------------------------------------------------------------------------------------------
alter table public.komponente add column ab_lager boolean not null default false;
comment on column public.komponente.ab_lager is
  'Lagerware: GAMMA produziert auf Vorrat, für Anlässe wird nur aus dem Lager entnommen (kein Einkauf, keine Welle, keine Produktion pro Anlass). Beispiel Butter Portion (Dominik 05.12.2026).';

-- 2. Systemzuteilung -------------------------------------------------------------------------------------------------
create or replace view public.komponente_zuteilung with (security_invoker = true) as
select k.id, k.kollektion_id, k.kategorie, k.quelle_zeile, k.name, k.cf_stufe, k.produktion,
  k.lager_0_2, k.lager_tk, k.lager_gedeckt, k.lager_tage, k.regeneration, k.bemerkung, k.hauptartikel_id, k.rezept_id,
  case
    when k.cf_stufe in (4, 5) then 'Zukauf'
    when cardinality(k.produktion) = 0 then 'offen'
    else 'ok'
  end as status,
  case
    when k.cf_stufe in (4, 5) then null
    when coalesce(k.lager_tage, 0) > 0 then k.lager_tage
    when k.lager_tk then (select haltbarkeit_tage from public.produktionssystem where code = 'TK')
    else nullif((select max(p.haltbarkeit_tage) from public.produktionssystem p
                 where p.code = any (k.produktion) and p.code <> 'Minute'), 0)
  end as haltbarkeit_tage,
  (k.produktion = array['Minute']) as nur_vor_ort,
  k.lager_trocken,
  k.ab_lager
from public.komponente k;

-- 3.–6. Views und Tagesliste: der live gültige Text wird an genau einer Stelle ergänzt (wie Migration 20261205192127),
-- damit keine spätere Änderung an diesen Views verloren geht.
do $$
declare
  r record;
  d text;
begin
  for r in
    select * from (values
      ('einkauf_bedarf',
       E'   FROM (bedarf b\n     CROSS JOIN e);',
       E'   FROM (bedarf b\n     CROSS JOIN e)\n  WHERE (NOT (EXISTS ( SELECT 1 FROM komponente kl WHERE ((kl.id = b.komponente_id) AND kl.ab_lager))));'),
      ('bedarf_service_welle',
       'WHERE ((b_1.saison_id IS NOT NULL) AND (z.haltbarkeit_tage IS NOT NULL))',
       'WHERE ((b_1.saison_id IS NOT NULL) AND (z.haltbarkeit_tage IS NOT NULL) AND (NOT z.ab_lager))'),
      ('produktion_checkliste_anlass',
       E'WHEN (p.status = \'Zukauf\'::text) THEN \'zukauf\'::text',
       E'WHEN z.ab_lager THEN \'lager\'::text\n            WHEN (p.status = \'Zukauf\'::text) THEN \'zukauf\'::text')
    ) v(name, alt, neu)
  loop
    d := pg_get_viewdef(('public.' || r.name)::regclass);
    if (length(d) - length(replace(d, r.alt, ''))) / length(r.alt) <> 1 then
      raise exception 'View %: Text kommt nicht genau einmal vor', r.name;
    end if;
    d := rtrim(replace(d, r.alt, r.neu), E'; \n');
    execute format('create or replace view public.%I with (security_invoker = true) as %s', r.name, d);
  end loop;

  d := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  if (length(d) - length(replace(d, E'union all\nselect case when x.abgelaufen then ''entsorgen|''', '')))
     / length(E'union all\nselect case when x.abgelaufen then ''entsorgen|''') <> 1 then
    raise exception 'Funktion tagesliste: Einfügestelle kommt nicht genau einmal vor';
  end if;
  d := replace(d, E'union all\nselect case when x.abgelaufen then ''entsorgen|''', $ins$union all
select 'lagerware|' || sk.service_id || '|' || sk.komponente_id || '|' || sk.einheit,
       'lager', 2,
       'Aus dem Lager: ' || sk.komponente,
       concat_ws(' · ', coalesce(menge_text(round(sk.menge, 3), sk.einheit, sk.portionen), '[Menge]'),
                 s.anlass || ', ' || s.name || ' am ' || to_char(s.datum, 'DD.MM.YYYY'), 'Lagerware'),
       null, null, null, s.datum - 1,
       case when e.tag is not null then 'erledigt' else 'offen' end,
       e.erledigt_am, 'tagesaufgabe', null, s.anlass_id, sk.komponente_id, null,
       '/lager/',
       'Annahme: Entnahme am Vortag des Services; Lagerware (Eigenproduktion auf Vorrat): Menge laut Planung des Services, kein Einkauf, keine Produktion pro Anlass, Bestand nicht geführt'
from planung_service_komponente sk
join services s on s.id = sk.service_id
join komponente kl on kl.id = sk.komponente_id and kl.ab_lager
cross join t
left join tagesaufgabe_erledigt e on e.tag = s.datum - 1
                                 and e.schluessel = 'lagerware|' || sk.service_id || '|' || sk.komponente_id || '|' || sk.einheit
where s.datum between t.tag + 1 and t.bis + 1
union all
select case when x.abgelaufen then 'entsorgen|'$ins$);
  execute d;
end $$;

comment on view public.produktion_checkliste_anlass is
  'Küchenpass «Kleinanlässe»: pro Kleinanlass (bestätigt oder durchgeführt) jede Komponente mit Menge, Produktionstag (erster Service minus Vorlauf), Haltbarkeit und Erledigt-Status. art: offen, ok, zukauf, vor_ort, lager (Lagerware: nur aus dem Lager entnehmen).';

-- 7. Daten ---------------------------------------------------------------------------------------------------------
update public.komponente
set ab_lager = true,
    cf_stufe = null,
    bemerkung = 'Lagerware: selbst gemacht, an Lager (Dominik 05.12.2026), vorher fälschlich Zukauf CF 5. Produktionssystem und Lagerung durch Philipp zuteilen. Neu 02.11.2026 Spengler Cup.'
where name = 'Butter Portion' and kategorie = 'Brot & Butter';
