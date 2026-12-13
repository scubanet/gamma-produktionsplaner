-- Küche heute: Mengen immer in kg/g bzw. l/dl (Wunsch Dominik 13.12.2026: «nirgends ganze Mengen,
-- sondern eine Menge in Kilo und Gramm oder Liter»).
--
-- 1. menge_lesbar(menge, einheit): unter 1 kg in Gramm («450 g»), unter 1 l in Deziliter («4.5 dl»),
--    sonst kg bzw. l mit höchstens 2 Stellen («38.25 kg»). Stückware (Stk) bleibt Stück.
-- 2. menge_text: Gewicht bzw. Volumen immer zuerst, Personen in Klammern: «1.65 kg (für 11 Personen)»
--    statt «11 Personen (1.646 kg)». Krumme Personenzahl als «≈ 92 Personen» statt «91.8 Personen».
-- 3. wellen_vorschlag: neue Spalte menge_bekannt = Summe der Services mit Menge, auch wenn einzelne
--    Services (z. B. Snow Polo) noch keine Menge haben.
-- 4. tagesliste: statt «ganze Menge» die bekannte Menge plus Platzhalter («60.5 kg + [Menge]»), sonst
--    «[Menge]»; alle Mengen der Liste über menge_lesbar.
-- 5. lager_entnahme: Beutel im Text ebenfalls über menge_lesbar («Nr. 12 (500 g, bis 18.12.)»).

create or replace function public.menge_lesbar(p_menge numeric, p_einheit text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_menge is null then null
    when p_einheit = 'kg' and abs(p_menge) < 1
      then trim_scale(round(p_menge * 1000, case when abs(p_menge) < 0.01 then 1 else 0 end)) || ' g'
    when p_einheit = 'l' and abs(p_menge) < 1
      then trim_scale(round(p_menge * 10, case when abs(p_menge) < 0.1 then 2 else 1 end)) || ' dl'
    when p_einheit = 'g' and abs(p_menge) >= 1000 then trim_scale(round(p_menge / 1000, 2)) || ' kg'
    when p_einheit = 'ml' and abs(p_menge) >= 1000 then trim_scale(round(p_menge / 1000, 2)) || ' l'
    when p_einheit = 'g' then trim_scale(round(p_menge, 0)) || ' g'
    else trim_scale(round(p_menge, 2)) || ' ' || coalesce(p_einheit, '[Einheit]')
  end
$$;

comment on function public.menge_lesbar(numeric, text) is
  'Menge zum Lesen in der Küche: unter 1 kg in g, unter 1 l in dl, sonst kg/l mit höchstens 2 Stellen; Stk unverändert (13.12.2026).';

create or replace function public.menge_text(p_menge numeric, p_einheit text, p_personen numeric,
                                             p_gewicht_zuerst boolean default false, p_ungefaehr boolean default false)
returns text
language sql
immutable
set search_path = public
as $$
  -- p_gewicht_zuerst bleibt für bestehende Aufrufe; seit 13.12.2026 steht das Gewicht immer zuerst.
  select case
    when p_menge is not null then menge_lesbar(p_menge, p_einheit) || coalesce(' (für ' || x.p || ')', '')
    else x.p
  end
  from (select case when p_personen is null or p_personen <= 0 then null
                    else case when p_ungefaehr or p_personen <> round(p_personen) then '≈ ' else '' end
                         || greatest(round(p_personen), 1)
                         || case when round(p_personen) <= 1 then ' Person' else ' Personen' end
               end as p) x
$$;

create or replace view public.wellen_vorschlag with (security_invoker = true) as
 WITH k AS (
         SELECT DISTINCT b.saison_id, b.komponente_id, b.einheit_total, z.haltbarkeit_tage, z.name, z.kategorie, z.status
           FROM (service_komponente_bedarf b
             JOIN komponente_zuteilung z ON ((z.id = b.komponente_id)))
          WHERE ((b.saison_id IS NOT NULL) AND (z.haltbarkeit_tage IS NOT NULL))
        ), hb AS (
         SELECT DISTINCT k.saison_id, k.haltbarkeit_tage FROM k
        ), termine AS (
         SELECT d.saison_id, d.haltbarkeit_tage, d.produktion_am,
            (d.produktion_am + d.haltbarkeit_tage) AS haltbar_bis,
            (row_number() OVER (PARTITION BY d.saison_id, d.haltbarkeit_tage ORDER BY d.produktion_am))::integer AS nr
           FROM ( SELECT DISTINCT hb.saison_id, hb.haltbarkeit_tage, w.produktion_am
                   FROM (hb
                     CROSS JOIN LATERAL wellen_termine(hb.saison_id, hb.haltbarkeit_tage) w(nr, produktion_am, haltbar_bis))) d
        ), zu AS (
         SELECT b.saison_id, b.komponente_id, b.einheit_total, b.service, b.reihenfolge, b.datum, b.anlieferung, b.menge,
            b.zeilen_ohne_menge,
            ( SELECT max(t.nr) AS max
                   FROM termine t
                  WHERE ((t.saison_id = b.saison_id) AND (t.haltbarkeit_tage = k.haltbarkeit_tage) AND (t.produktion_am < b.datum))) AS nr
           FROM (service_komponente_bedarf b
             JOIN k ON (((k.saison_id = b.saison_id) AND (k.komponente_id = b.komponente_id) AND (k.einheit_total = b.einheit_total))))
        ), ko AS (
         SELECT zu.saison_id, zu.komponente_id, zu.einheit_total,
            count(*) FILTER (WHERE (zu.datum IS NULL)) AS services_ohne_datum,
            count(*) FILTER (WHERE ((zu.datum IS NOT NULL) AND (zu.nr IS NULL))) AS services_ohne_welle
           FROM zu
          GROUP BY zu.saison_id, zu.komponente_id, zu.einheit_total
        ), v AS (
         SELECT k.saison_id, k.komponente_id, k.name AS komponente, k.kategorie, k.status, k.einheit_total, k.haltbarkeit_tage,
            t.nr, t.produktion_am, t.haltbar_bis, ko.services_ohne_datum, ko.services_ohne_welle,
                CASE
                    WHEN ((ko.services_ohne_datum = 0) AND (ko.services_ohne_welle = 0) AND (COALESCE(sum(zu.zeilen_ohne_menge), (0)::numeric) = (0)::numeric)) THEN round(COALESCE(sum(zu.menge), (0)::numeric), 3)
                    ELSE NULL::numeric
                END AS menge,
            min(zu.anlieferung) AS erste_anlieferung,
            max(zu.datum) AS letzter_service,
            string_agg(((((zu.service || ' '::text) || COALESCE((trim_scale(round(zu.menge, 3)))::text, '[Menge]'::text)) || ' '::text) || k.einheit_total), ' + '::text ORDER BY zu.datum, zu.reihenfolge) AS services,
            -- neu 13.12.2026: Summe der Services mit Menge, nur wenn die Verteilung auf die Wellen bekannt ist
            CASE
                WHEN ((ko.services_ohne_datum = 0) AND (ko.services_ohne_welle = 0)) THEN round(sum(zu.menge), 3)
                ELSE NULL::numeric
            END AS menge_bekannt
           FROM (((k
             JOIN termine t ON (((t.saison_id = k.saison_id) AND (t.haltbarkeit_tage = k.haltbarkeit_tage))))
             JOIN ko ON (((ko.saison_id = k.saison_id) AND (ko.komponente_id = k.komponente_id) AND (ko.einheit_total = k.einheit_total))))
             LEFT JOIN zu ON (((zu.saison_id = k.saison_id) AND (zu.komponente_id = k.komponente_id) AND (zu.einheit_total = k.einheit_total) AND (zu.nr = t.nr))))
          GROUP BY k.saison_id, k.komponente_id, k.name, k.kategorie, k.status, k.einheit_total, k.haltbarkeit_tage, t.nr, t.produktion_am, t.haltbar_bis, ko.services_ohne_datum, ko.services_ohne_welle
        )
 SELECT saison_id, komponente_id, komponente, kategorie, status, einheit_total, haltbarkeit_tage, nr, produktion_am, haltbar_bis,
    menge, erste_anlieferung, letzter_service, services_ohne_datum, services_ohne_welle,
    GREATEST((letzter_service - haltbar_bis), 0) AS tage_ueber_haltbarkeit,
    COALESCE((produktion_am >= erste_anlieferung), false) AS anlieferung_knapp,
        CASE
            WHEN (services_ohne_datum > 0) THEN (('Service-Datum fehlt bei '::text || services_ohne_datum) || ' Service(s): Verteilung auf die Wellen unbekannt'::text)
            WHEN (services_ohne_welle > 0) THEN (services_ohne_welle || ' Service(s) liegen vor der ersten Welle: Datum von Service und Anlass prüfen'::text)
            ELSE COALESCE(services, 'kein Service in diesem Fenster'::text)
        END AS herleitung,
    menge_bekannt
   FROM v
  WHERE (menge IS DISTINCT FROM (0)::numeric);

comment on column public.wellen_vorschlag.menge_bekannt is
  'Summe der Services mit Menge in dieser Welle; anders als menge auch dann, wenn einzelne Services noch keine Menge haben (13.12.2026).';

do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  n text := d;
  alt_wellenmenge text := $r$string_agg(trim_scale(round(v.menge, 2)) || ' ' || v.einheit_total, ' + ' order by v.einheit_total)$r$;
begin
  if (length(n) - length(replace(n, alt_wellenmenge, ''))) / length(alt_wellenmenge) <> 2 then
    raise exception 'tagesliste: Wellenmenge nicht zweimal gefunden, Funktion unverändert';
  end if;
  n := replace(n,
    'select saison_id, komponente_id, nr, menge, einheit_total from wellen_vorschlag',
    'select saison_id, komponente_id, nr, menge, einheit_total, menge_bekannt from wellen_vorschlag');
  n := replace(n, alt_wellenmenge,
    $r$string_agg(coalesce(menge_lesbar(v.menge, v.einheit_total), menge_lesbar(nullif(v.menge_bekannt, 0), v.einheit_total) || ' + [Menge]'), ' + ' order by v.einheit_total)$r$);
  n := replace(n,
    $r$coalesce(trim_scale(round(a.menge, 2)) || ' ' || a.einheit, '[Menge]')$r$,
    $r$coalesce(menge_lesbar(a.menge, a.einheit), '[Menge]')$r$);
  n := replace(n,
    $r$'Rest ' || trim_scale(round(x.rest, 2)) || ' ' || x.einheit || ' frisch'$r$,
    $r$'Rest ' || menge_lesbar(x.rest, x.einheit) || ' frisch'$r$);
  n := replace(n,
    $r$x.beutel || ' Beutel, ' || trim_scale(round(x.menge, 2)) || ' ' || x.einheit || ' ('$r$,
    $r$x.beutel || ' Beutel, ' || menge_lesbar(x.menge, x.einheit) || ' ('$r$);
  n := replace(n, $r$x.welle_menge, 'ganze Menge')$r$, $r$x.welle_menge, '[Menge]')$r$);
  n := replace(n, $r$'ganze Menge'), x.bezug, 'eingeplant'$r$, $r$'[Menge]'), x.bezug, 'eingeplant'$r$);
  n := replace(n,
    $r$then '; Menge = ganze Welle laut Wellenvorschlag' else '' end$r$,
    $r$then '; Menge = ganze Welle laut Wellenvorschlag' || case when x.welle_menge like '%[Menge]%' then ' ([Menge]: Services ohne Menge)' else '' end else '' end$r$);
  if position('ganze Menge''' in n) > 0 or position('trim_scale(round(v.menge' in n) > 0 or position('trim_scale(round(x.rest' in n) > 0
     or position('trim_scale(round(a.menge' in n) > 0 or position('trim_scale(round(x.menge' in n) > 0
     or position('menge_bekannt from wellen_vorschlag' in n) = 0 or position('Services ohne Menge' in n) = 0 then
    raise exception 'tagesliste: Ersetzung unvollständig, Funktion unverändert';
  end if;
  execute n;
end $$;

do $$
declare
  d text := pg_get_functiondef('public.lager_entnahme'::regproc);
  n text;
begin
  n := replace(d,
    $r$' (' || trim_scale(u.menge) || ' ' || b.einheit || ', bis '$r$,
    $r$' (' || menge_lesbar(u.menge, b.einheit) || ', bis '$r$);
  if n = d then
    raise exception 'lager_entnahme: Ersetzung nicht gefunden, Funktion unverändert';
  end if;
  execute n;
end $$;
