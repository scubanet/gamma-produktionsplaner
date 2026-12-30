-- Neuer Ablauf beim Packen (Freigabe Dominik 30.12.2026: «Das passt so.»): Lieferung → Kiste oder Rollwagen → Packliste.
--   * lieferung: alles, was am gleichen Tag an den gleichen Ort geht, auch über mehrere Services (Annahme Claude).
--   * kistenetikett: neutrale Etiketten auf Vorrat (Nummer, QR, TK oder gekühlt), hängen schon an der leeren IFCO.
--     Ein Scan verbindet die Kiste mit der Lieferung. Kommt die Kiste zurück, gilt das Etikett wieder.
--   * Gepackt wird in eine Kiste oder direkt auf den Rollwagen (kleine Anlässe wie SportsAward).
--   * kiste_zukauf: zugekaufte Ware mit Menge pro Kiste, damit das Gesamtgewicht stimmt.
--   * gepackt_pro_service: verteilt den Inhalt einer Lieferung auf ihre Services (zeitlich erster zuerst). Darauf
--     stützen sich Packliste, Vorausplanung und Lageranrechnung, damit nichts doppelt oder zu wenig gerechnet wird.
-- Der bisherige Ablauf (Kiste pro Service) bleibt daneben unverändert.

-- 1. Tabellen -----------------------------------------------------------------------------------------------------------
create table public.lieferung (
  id uuid primary key default gen_random_uuid(),
  datum date not null,
  ort text,
  erstellt_am timestamptz not null default now(),
  erstellt_von uuid references auth.users (id) on delete set null
);
comment on table public.lieferung is 'Alles, was am gleichen Tag an den gleichen Ort geht. Kisten und Ladungsträger gehören zur Lieferung (kiste.lieferung_id). datum = Transporttag (Abfahrt, sonst Tag des Services).';
create index on public.lieferung (erstellt_von);
create index on public.lieferung (datum);

create table public.lieferung_service (
  service_id uuid primary key references public.service (id) on delete cascade,
  lieferung_id uuid not null references public.lieferung (id) on delete cascade
);
comment on table public.lieferung_service is 'Welche Services eine Lieferung beliefert. Ein Service gehört zu höchstens einer Lieferung.';
create index on public.lieferung_service (lieferung_id);

create table public.kistenetikett (
  nummer integer generated always as identity primary key,
  code text not null unique check (code ~ '^K-[A-HJKMNP-Z2-9]{6}$'),
  lagerung text not null check (lagerung in ('tk', 'gekuehlt')),
  erstellt_am timestamptz not null default now(),
  erstellt_von uuid references auth.users (id) on delete set null
);
comment on table public.kistenetikett is 'Auf Vorrat gedruckte Kisten-Etiketten. Beim Scannen bekommt die Kiste diesen Code und diese Nummer; nach der Rückkehr der Kiste wieder brauchbar.';
create index on public.kistenetikett (erstellt_von);

alter table public.kiste add column lieferung_id uuid references public.lieferung (id) on delete restrict;
alter table public.kiste add column etikett_nummer integer references public.kistenetikett (nummer) on delete restrict;
alter table public.kiste add column empfang_token text unique check (length(empfang_token) >= 32);
create index on public.kiste (lieferung_id) where lieferung_id is not null;
create index on public.kiste (etikett_nummer) where etikett_nummer is not null;
comment on column public.kiste.lieferung_id is 'Neuer Ablauf: die Kiste gehört zur Lieferung; service_id ist dann nur der erste Service der Lieferung.';
comment on column public.kiste.empfang_token is 'Zufälliger Schlüssel im QR-Code des Ladungsträgers: öffnet den Empfang ohne Anmeldung, nur für diesen Ladungsträger.';

create table public.kiste_zukauf (
  kiste_id uuid not null references public.kiste (id) on delete cascade,
  komponente_id uuid not null references public.komponente (id) on delete restrict,
  einheit text not null check (einheit in ('kg', 'l', 'Stk')),
  menge numeric not null check (menge >= 0),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid references auth.users (id) on delete set null,
  primary key (kiste_id, komponente_id, einheit)
);
comment on table public.kiste_zukauf is 'Ware ohne Beutel-Etikett (Zukauf, lose Ware) mit Menge pro Kiste oder Rollwagen einer Lieferung. Menge 0 = wieder herausgenommen.';
create index on public.kiste_zukauf (komponente_id);
create index on public.kiste_zukauf (geaendert_von);

alter table public.lieferung enable row level security;
alter table public.lieferung_service enable row level security;
alter table public.kistenetikett enable row level security;
alter table public.kiste_zukauf enable row level security;
create policy lesen on public.lieferung for select to authenticated using (true);
create policy lesen on public.lieferung_service for select to authenticated using (true);
create policy lesen on public.kistenetikett for select to authenticated using (true);
create policy lesen on public.kiste_zukauf for select to authenticated using (true);
-- Geschrieben wird nur über die Funktionen unten.
revoke all on public.lieferung, public.lieferung_service, public.kistenetikett, public.kiste_zukauf from anon, authenticated;
grant select on public.lieferung, public.lieferung_service, public.kistenetikett, public.kiste_zukauf to authenticated;

-- Druckauftrag ohne Beutel und ohne Kiste: ein Stapel Vorrats-Etiketten.
alter table public.druckauftrag add column vorrat_anzahl integer check (vorrat_anzahl > 0);
comment on column public.druckauftrag.vorrat_anzahl is 'Stapel Kisten-Etiketten auf Vorrat: Anzahl Etiketten in diesem Auftrag.';
alter table public.druckauftrag drop constraint druckauftrag_ziel;
alter table public.druckauftrag add constraint druckauftrag_ziel
  check (num_nonnulls(lagereinheit_id, kiste_id, vorrat_anzahl) = 1 and (vorrat_anzahl is null or zpl is not null));

-- 2. Was pro Service gepackt ist -----------------------------------------------------------------------------------------
create view public.gepackt_pro_service with (security_invoker = true) as
with b as materialized (
  select ki.service_id, ki.lieferung_id, c.produkt_id, e.einheit, count(*)::integer as beutel, sum(e.menge) as menge,
         coalesce(sum(e.menge) filter (where e.zustand = 'in_kiste'), 0) as menge_in_kiste,
         count(*) filter (where e.klaeren is not null)::integer as zu_klaeren, count(distinct ki.id)::integer as kisten
  from lagereinheit e join kiste ki on ki.id = e.kiste_id join charge c on c.id = e.charge_id
  where e.zustand in ('in_kiste', 'verbraucht')
  group by 1, 2, 3, 4
), pool as (
  select b.lieferung_id, (array_agg(b.service_id))[1] as service_id, b.produkt_id, b.einheit, sum(b.beutel)::integer as beutel,
         sum(b.menge) as menge, sum(b.zu_klaeren)::integer as zu_klaeren, sum(b.kisten)::integer as kisten
  from b where b.lieferung_id is not null group by 1, 3, 4
), offen as (
  -- Was jeder Service der Lieferung noch braucht; schon einzeln (bisheriger Ablauf) Gepacktes zählt zuerst.
  select ls.lieferung_id, ls.service_id, s.produkt_id, s.einheit, sv.datum, sv.reihenfolge,
         greatest(coalesce(s.soll, 0) - coalesce(x.menge, 0), 0) as menge
  from lieferung_service ls
  join service sv on sv.id = ls.service_id
  join packliste_soll s on s.service_id = ls.service_id
  left join b x on x.lieferung_id is null and x.service_id = ls.service_id and x.produkt_id = s.produkt_id and x.einheit = s.einheit
), verteilt as (
  select o.service_id, p.*, o.menge as bedarf,
         sum(o.menge) over w - o.menge as vorher,
         count(*) over w = count(*) over (partition by p.lieferung_id, p.produkt_id, p.einheit) as letzter
  from (select lieferung_id, produkt_id, einheit, beutel, menge as pool_menge, zu_klaeren, kisten from pool) p
  join offen o on o.lieferung_id = p.lieferung_id and o.produkt_id = p.produkt_id and o.einheit = p.einheit
  window w as (partition by p.lieferung_id, p.produkt_id, p.einheit order by o.datum nulls last, o.reihenfolge, o.service_id rows unbounded preceding)
), alle as (
  select b.service_id, b.produkt_id, b.einheit, b.beutel, b.menge, b.menge_in_kiste as menge_offen, b.zu_klaeren, b.kisten, false as geteilt
  from b where b.lieferung_id is null
  union all
  -- Der letzte Service nimmt, was über den Bedarf hinaus gepackt ist.
  select v.service_id, v.produkt_id, v.einheit, v.beutel, m.menge, m.menge, v.zu_klaeren, v.kisten, true
  from verteilt v
  cross join lateral (select case when v.letzter then greatest(v.pool_menge - v.vorher, 0) else least(greatest(v.pool_menge - v.vorher, 0), v.bedarf) end as menge) m
  where m.menge > 0
  union all
  -- Nicht im Bedarf der Lieferung: zählt beim ersten Service als zusätzlich.
  select p.service_id, p.produkt_id, p.einheit, p.beutel, p.menge, p.menge, p.zu_klaeren, p.kisten, false
  from pool p
  where not exists (select 1 from offen o where o.lieferung_id = p.lieferung_id and o.produkt_id = p.produkt_id and o.einheit = p.einheit)
)
select a.service_id, a.produkt_id, a.einheit, sum(a.beutel)::integer as beutel, sum(a.menge) as menge, sum(a.menge_offen) as menge_offen,
       sum(a.zu_klaeren)::integer as zu_klaeren, sum(a.kisten)::integer as kisten, bool_or(a.geteilt) as geteilt
from alle a group by 1, 2, 3;
comment on view public.gepackt_pro_service is 'Gepackte Menge pro Service, Produkt und Einheit. Inhalt einer Lieferung wird auf ihre Services verteilt: zeitlich erster zuerst bis zum Soll, der letzte nimmt den Rest. beutel und kisten zählen bei geteilt die ganze Lieferung. menge_offen: bisheriger Ablauf ohne Verbrauchtes, Lieferung alles.';

create view public.zukauf_pro_service with (security_invoker = true) as
with pool as (
  select ki.lieferung_id, z.komponente_id, z.einheit, sum(z.menge) as menge
  from kiste_zukauf z join kiste ki on ki.id = z.kiste_id
  where ki.lieferung_id is not null and ki.zustand <> 'aufgeloest' and z.menge > 0
  group by 1, 2, 3
), v as (
  select ls.service_id, p.lieferung_id, o.komponente_id, o.einheit, o.menge as bedarf, p.menge as pool_menge,
         sum(coalesce(o.menge, 0)) over w - coalesce(o.menge, 0) as vorher,
         count(*) over w = count(*) over (partition by p.lieferung_id, p.komponente_id, p.einheit) as letzter
  from pool p
  join lieferung_service ls on ls.lieferung_id = p.lieferung_id
  join service sv on sv.id = ls.service_id
  join packliste_ohne_etikett o on o.service_id = ls.service_id and o.komponente_id = p.komponente_id and o.einheit = p.einheit
  window w as (partition by p.lieferung_id, p.komponente_id, p.einheit order by sv.datum nulls last, sv.reihenfolge, ls.service_id rows unbounded preceding)
)
select v.service_id, v.lieferung_id, v.komponente_id, v.einheit, m.menge, coalesce(m.menge >= v.bedarf, true) as erledigt
from v
cross join lateral (select case when v.letzter then greatest(v.pool_menge - v.vorher, 0) else least(greatest(v.pool_menge - v.vorher, 0), coalesce(v.bedarf, 0)) end as menge) m
where m.menge > 0 or v.bedarf is null;
comment on view public.zukauf_pro_service is 'Wie gepackt_pro_service für Ware ohne Beutel-Etikett (kiste_zukauf). Ohne Menge im Bedarf gilt sie als erledigt, sobald etwas eingepackt ist.';

-- Packliste, Fortschritt, Vorausplanung und Lageranrechnung lesen das Gepackte ab jetzt von dort.
do $$
declare
  r record;
  d text;
begin
  for r in
    select * from (values
      ('view', 'packliste',
       '\s+?SELECT ki\.service_id,\s+c\.produkt_id,\s+e\.einheit,\s+count\(\*\)::integer AS beutel,.*?GROUP BY ki\.service_id, c\.produkt_id, e\.einheit',
       E' SELECT g.service_id, g.produkt_id, g.einheit, g.beutel, g.menge, g.zu_klaeren, g.kisten FROM gepackt_pro_service g'),
      ('view', 'packliste_position', 'ki\.service_id = p\.service_id AND ki\.zustand',
       '(ki.service_id = p.service_id AND ki.lieferung_id IS NULL OR ki.lieferung_id = ( SELECT ls.lieferung_id FROM lieferung_service ls WHERE ls.service_id = p.service_id)) AND ki.zustand'),
      ('view', 'packliste_position', 'LEFT JOIN packliste_abgehakt a ON',
       'LEFT JOIN zukauf_pro_service zk ON zk.service_id = o.service_id AND zk.komponente_id = o.komponente_id AND zk.einheit = o.einheit LEFT JOIN packliste_abgehakt a ON'),
      ('view', 'packliste_position', 'a\.id IS NOT NULL AS erledigt,', '(a.id IS NOT NULL OR COALESCE(zk.erledigt, false)) AS erledigt, zk.menge AS zukauf_menge,'),
      ('view', 'packliste_position', 'WHEN ki\.id IS NOT NULL THEN kiste_titel\(g\.art, ki\.laufnummer\)\s+ELSE NULL::text',
       'WHEN ki.id IS NOT NULL THEN kiste_titel(g.art, ki.laufnummer) WHEN zk.menge > 0 THEN ( SELECT string_agg(kiste_titel(g2.art, k2.laufnummer), '', ''::text ORDER BY k2.laufnummer) FROM kiste_zukauf z2 JOIN kiste k2 ON k2.id = z2.kiste_id LEFT JOIN gebinde g2 ON g2.id = k2.gebinde_id WHERE k2.lieferung_id = zk.lieferung_id AND k2.zustand <> ''aufgeloest'' AND z2.komponente_id = zk.komponente_id AND z2.einheit = zk.einheit AND z2.menge > 0) ELSE NULL::text'),
      ('view', 'packliste_position', 'WHEN a\.erledigt THEN a\.menge\s+ELSE 0::numeric', 'WHEN a.zukauf_menge IS NOT NULL THEN a.zukauf_menge WHEN a.erledigt THEN a.menge ELSE 0::numeric'),
      ('view', 'packliste_position', 'WHEN a\.erledigt THEN (?=\(*''abgehakt )', 'WHEN a.zukauf_menge IS NOT NULL THEN ''gepackt ''||trim_scale(a.zukauf_menge)||'' ''||a.einheit||COALESCE('' in ''||a.kisten_text, '''') WHEN a.erledigt THEN '),
      ('view', 'packliste_fortschritt', 'a_1\.service_id IS NOT NULL', '(a_1.service_id IS NOT NULL OR EXISTS ( SELECT 1 FROM zukauf_pro_service zk WHERE zk.service_id = o.service_id AND zk.komponente_id = o.komponente_id AND zk.einheit = o.einheit AND zk.erledigt))'),
      ('view', 'anlass_lager_anrechnung',
       '\s+?SELECT ki\.service_id,\s+c\.produkt_id,.*?GROUP BY ki\.service_id, c\.produkt_id, \(.*?END\)',
       E' SELECT g.service_id, g.produkt_id, CASE WHEN g.einheit = ANY (ARRAY[''kg''::text, ''l''::text]) THEN ''kg|l''::text ELSE g.einheit END AS gruppe, sum(g.menge_offen) AS menge FROM gepackt_pro_service g WHERE g.menge_offen > 0 GROUP BY 1, 2, 3'),
      ('funktion', 'vorausplanung(date)',
       '\s+?select ki\.service_id, c\.produkt_id,.*?group by 1, 2, 3',
       E'\n  select g.service_id, g.produkt_id, (case when g.einheit in (''kg'', ''l'') then ''kg|l'' else g.einheit end) as gruppe, sum(g.menge_offen) as menge\n  from gepackt_pro_service g\n  where g.menge_offen > 0\n  group by 1, 2, 3')
    ) v(art, name, alt, neu)
  loop
    d := case r.art when 'view' then pg_get_viewdef(('public.' || r.name)::regclass, true) else pg_get_functiondef(('public.' || r.name)::regprocedure) end;
    if regexp_count(d, r.alt) <> 1 then
      raise exception '%: Stelle «%» kommt % Mal vor', r.name, left(r.alt, 60), regexp_count(d, r.alt);
    end if;
    d := regexp_replace(d, r.alt, replace(r.neu, '\', '\\'));
    if r.art = 'view' then d := format('create or replace view public.%I with (security_invoker = true) as %s', r.name, d); end if;
    execute d;
  end loop;
end $$;

-- 3. Inhalt und Gewicht ----------------------------------------------------------------------------------------------------
create view public.lieferung_inhalt with (security_invoker = true) as
select ki.lieferung_id, ki.id as kiste_id, 'b:' || c.produkt_id || ':' || e.einheit as position, 'beutel' as art, p.name,
       count(*)::integer as beutel, sum(e.menge) as menge, e.einheit,
       case when e.einheit in ('kg', 'l') then sum(e.menge) else round(sum(e.menge) * max(coalesce(k.stueck_g, kp.stueck_g)) / 1000, 3) end as gewicht_kg,
       coalesce(bool_or(k.lager_tk), false) as tk, min(coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis)) as verbrauchen_bis
from kiste ki
join lagereinheit e on e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht')
join charge c on c.id = e.charge_id
join produkt p on p.id = c.produkt_id
join komponente k on k.id = c.komponente_id
left join lateral (select max(x.stueck_g) as stueck_g from komponente x where x.produkt_id = c.produkt_id) kp on true
where ki.lieferung_id is not null and ki.zustand <> 'aufgeloest'
group by ki.lieferung_id, ki.id, c.produkt_id, p.name, e.einheit
union all
select ki.lieferung_id, ki.id, 'a:' || z.komponente_id || ':' || z.einheit, 'abhaken', k.name,
       null, z.menge, z.einheit,
       case when z.einheit in ('kg', 'l') then z.menge else round(z.menge * k.stueck_g / 1000, 3) end,
       coalesce(k.lager_tk, false), null
from kiste ki
join kiste_zukauf z on z.kiste_id = ki.id and z.menge > 0
join komponente k on k.id = z.komponente_id
where ki.lieferung_id is not null and ki.zustand <> 'aufgeloest';
comment on view public.lieferung_inhalt is 'Inhalt pro Kiste oder Rollwagen einer Lieferung, Beutel und Zukauf. gewicht_kg: 1 l = 1 kg angenommen, Stück über das Stückgewicht, sonst leer.';

create view public.lieferung_kiste with (security_invoker = true) as
with i as (
  select x.kiste_id, coalesce(sum(x.gewicht_kg), 0) as netto_kg, coalesce(sum(x.gewicht_kg) filter (where x.tk), 0) as tk_kg,
         count(*)::integer as positionen, count(*) filter (where x.gewicht_kg is null)::integer as ohne_gewicht,
         bool_or(x.einheit = 'l') as liter, bool_or(x.tk) as mit_tk, bool_or(not x.tk) as mit_kuehl
  from lieferung_inhalt x group by 1
), k as (
  select ki.id as kiste_id, ki.lieferung_id, ki.code, ki.laufnummer as nummer, coalesce(g.art, 'ifco') as art, kiste_titel(coalesce(g.art, 'ifco'), ki.laufnummer) as titel,
         ki.traeger, ki.auf_traeger_id, ki.zustand, ki.voll_am, ki.eingerollt_am as fertig_am, ki.erstellt_am, ki.gebinde_id, g.name as gebinde,
         et.lagerung as etikett_lagerung, round(g.tara_g / 1000.0, 3) as tara_kg, ki.empfang_token,
         coalesce(i.netto_kg, 0) as netto_kg, coalesce(i.tk_kg, 0) as tk_netto, coalesce(i.positionen, 0) as positionen, coalesce(i.ohne_gewicht, 0) as ohne_gewicht,
         coalesce(i.liter, false) as liter, coalesce(i.mit_tk, false) as mit_tk, coalesce(i.mit_kuehl, false) as mit_kuehl
  from kiste ki
  left join gebinde g on g.id = ki.gebinde_id
  left join kistenetikett et on et.nummer = ki.etikett_nummer
  left join i on i.kiste_id = ki.id
  where ki.lieferung_id is not null and ki.zustand <> 'aufgeloest'
), auf as (
  select k.auf_traeger_id as kiste_id, count(*)::integer as kisten, sum(k.netto_kg + coalesce(k.tara_kg, 0)) as kg,
         -- Kiste mit TK-Etikett zählt ganz zu TK, sonst nach Inhalt (Tara zum grösseren Teil).
         sum(case when k.etikett_lagerung = 'tk' or (k.etikett_lagerung is null and k.tk_netto > k.netto_kg / 2) then k.netto_kg + coalesce(k.tara_kg, 0) else 0 end) as tk_kg,
         sum(k.ohne_gewicht)::integer as ohne_gewicht, count(*) filter (where k.tara_kg is null)::integer as ohne_tara, bool_or(k.liter) as liter
  from k where k.auf_traeger_id is not null group by 1
)
select k.kiste_id, k.lieferung_id, k.code, k.nummer, k.art, k.titel, k.traeger, k.auf_traeger_id, k.zustand, k.voll_am, k.fertig_am, k.erstellt_am,
       k.gebinde_id, k.gebinde, coalesce(k.etikett_lagerung, case when k.mit_tk and not k.mit_kuehl then 'tk' when k.mit_kuehl then 'gekuehlt' end) as lagerung,
       k.positionen, coalesce(a.kisten, 0) as kisten, k.tara_kg, k.empfang_token,
       k.netto_kg as lose_kg,
       round(k.netto_kg + coalesce(a.kg, 0), 3) as ladung_kg,
       round(k.netto_kg + coalesce(a.kg, 0) + coalesce(k.tara_kg, 0), 3) as gesamt_kg,
       case when k.traeger then round(k.tk_netto + coalesce(a.tk_kg, 0), 3) end as tk_kg,
       case when k.traeger then round(k.netto_kg - k.tk_netto + coalesce(a.kg - a.tk_kg, 0), 3) end as gekuehlt_kg,
       k.tara_kg is null as tara_fehlt,
       k.ohne_gewicht + coalesce(a.ohne_gewicht, 0) as ohne_gewicht,
       k.mit_tk and k.mit_kuehl and not k.traeger as gemischt_tk,
       concat_ws('; ',
         case when a.kisten > 0 then a.kisten || case when a.kisten = 1 then ' Kiste ' else ' Kisten ' end || trim_scale(round(a.kg, 3)) || ' kg (Inhalt und Kiste)' end,
         case when k.positionen > 0 then case when k.traeger then 'lose ' else 'Inhalt ' end || trim_scale(round(k.netto_kg, 3)) || ' kg' end,
         case when k.tara_kg is not null then k.gebinde || ' ' || trim_scale(k.tara_kg) || ' kg' else '+ ' || coalesce(k.gebinde, 'Gebinde') || ' [Tara]' end,
         case when a.ohne_tara > 0 then a.ohne_tara || ' Kisten ohne Tara' end,
         case when k.ohne_gewicht + coalesce(a.ohne_gewicht, 0) > 0 then k.ohne_gewicht + coalesce(a.ohne_gewicht, 0) || ' Positionen in Stück ohne Gewicht [Gewicht]' end,
         case when k.liter or coalesce(a.liter, false) then 'Annahme: 1 l = 1 kg' end) as herleitung
from k left join auf a on a.kiste_id = k.kiste_id;
comment on view public.lieferung_kiste is 'Kisten und Ladungsträger einer Lieferung mit Gewicht: Inhalt samt Zukauf + Tara; Ladungsträger = Kisten + lose Ware + eigene Tara. gesamt_kg enthält eine fehlende Tara nicht (tara_fehlt).';

create view public.lieferung_summe with (security_invoker = true) as
select k.lieferung_id, count(*) filter (where k.traeger)::integer as traeger, count(*) filter (where not k.traeger)::integer as kisten_ohne_traeger,
       sum(k.gesamt_kg) as gesamt_kg, count(*) filter (where k.tara_fehlt)::integer as ohne_tara, sum(k.ohne_gewicht)::integer as ohne_gewicht
from lieferung_kiste k where k.auf_traeger_id is null group by 1;
comment on view public.lieferung_summe is 'Gesamtgewicht der Lieferung: Ladungsträger samt Kisten und Kisten ohne Ladungsträger. Fehlende Tara ist nicht enthalten (ohne_tara).';

-- Was es zu packen gibt: angelegte Lieferungen und Vorschläge aus den Services (gleicher Tag, gleicher Ort).
create view public.lieferung_auswahl with (security_invoker = true) as
with s as (
  select ls.lieferung_id, sv.id as service_id, sv.name, sv.reihenfolge, sv.datum, a.id as anlass_id, a.name as anlass,
         coalesce(sv.abfahrt_am, sv.datum) as tag, nullif(btrim(a.ort), '') as ort
  from service sv join anlass a on a.id = sv.anlass_id
  left join lieferung_service ls on ls.service_id = sv.id
  where ls.lieferung_id is not null
     or (a.status = 'bestaetigt' and sv.abgeschlossen_am is null and coalesce(sv.abfahrt_am, sv.datum) >= (now() at time zone 'Europe/Zurich')::date)
)
select s.lieferung_id, coalesce(l.datum, min(s.tag)) as datum, coalesce(l.ort, (array_agg(s.ort order by s.datum, s.reihenfolge, s.service_id) filter (where s.ort is not null))[1]) as ort,
       string_agg(distinct s.anlass, ', ') as anlaesse,
       array_agg(s.service_id order by s.datum, s.reihenfolge, s.service_id) as service_ids,
       array_agg(s.name order by s.datum, s.reihenfolge, s.service_id) as services
from s left join lieferung l on l.id = s.lieferung_id
where s.lieferung_id is null or l.datum >= (now() at time zone 'Europe/Zurich')::date - 2
group by s.lieferung_id, l.datum, l.ort, case when s.lieferung_id is null then s.tag end, case when s.lieferung_id is null then coalesce(lower(s.ort), s.anlass_id::text) end;
comment on view public.lieferung_auswahl is 'Lieferungen zum Packen. lieferung_id leer = Vorschlag: bestätigte, nicht abgeschlossene Services mit gleichem Transporttag und gleichem Ort (ohne Ort: gleicher Anlass).';

create function public.lieferung_positionen(p_lieferung uuid)
returns table (position_id text, art text, produkt_id uuid, komponente_id uuid, name text, einheit text, soll numeric, ist numeric, beutel integer, beutel_noetig integer,
               status text, erledigt boolean, zaehlt boolean, grund text, tk boolean, abteilung text, abteilung_sortierung integer, lager_beutel integer, lager_fehlt numeric, services integer, herleitung text)
language sql stable
set search_path = public
as $$
  with sv as materialized (
    select ls.service_id from lieferung_service ls where ls.lieferung_id = p_lieferung
  ), ab as (
    select greatest(max(coalesce(s.datum, current_date)), (now() at time zone 'Europe/Zurich')::date) as tag from service s where s.id in (select service_id from sv)
  ), z as (
    select p.position, p.art, p.produkt_id, p.komponente_id, min(p.name) as name, p.einheit, sum(p.soll) as soll, coalesce(sum(p.ist), 0) as ist,
           bool_or(p.soll is null and p.zaehlt) as ohne_menge, bool_and(p.erledigt) as alle_erledigt, bool_or(p.zaehlt) as zaehlt, min(p.grund) as grund,
           min(p.abteilung) as abteilung, min(p.abteilung_sortierung)::integer as abteilung_sortierung, count(*) filter (where p.zaehlt)::integer as services
    from packliste_position p where p.service_id = any (array(select service_id from sv))
    group by 1, 2, 3, 4, 6
  ), gepackt as (
    select 'b:' || c.produkt_id || ':' || e.einheit as position, count(*)::integer as beutel
    from kiste ki join lagereinheit e on e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht') join charge c on c.id = e.charge_id
    where ki.lieferung_id = p_lieferung or (ki.lieferung_id is null and ki.service_id in (select service_id from sv))
    group by 1
  )
  select z.position, z.art, z.produkt_id, z.komponente_id, z.name, z.einheit, z.soll, z.ist, coalesce(g.beutel, 0),
         case when z.art = 'beutel' then coalesce(l.noetig, 0) end,
         case when not z.zaehlt then 'zusaetzlich' when f.fertig then 'erreicht' when z.soll is null then 'ohne_soll' else 'offen' end,
         f.fertig, z.zaehlt, z.grund,
         coalesce((select bool_or(k.lager_tk) from komponente k where case when z.art = 'beutel' then k.produkt_id = z.produkt_id else k.id = z.komponente_id end), false),
         z.abteilung, z.abteilung_sortierung, coalesce(l.beutel, 0),
         case when z.art = 'beutel' and z.zaehlt then greatest(z.soll - z.ist - coalesce(l.menge, 0), 0) end, z.services,
         concat_ws('; ', 'Bedarf ' || coalesce(trim_scale(z.soll)::text, '[Menge]') || ' ' || z.einheit || ' aus ' || z.services || case when z.services = 1 then ' Service' else ' Services' end,
                   case when z.ohne_menge then 'bei einem Service fehlt die Menge' end,
                   'gepackt ' || trim_scale(z.ist) || ' ' || z.einheit || case when z.art = 'beutel' then ' in ' || coalesce(g.beutel, 0) || ' Beuteln' else '' end,
                   case when z.art = 'beutel' then 'im Lager ' || coalesce(l.beutel, 0) || ' Beutel, haltbar bis mindestens ' || to_char((select tag from ab), 'DD.MM.YYYY') end)
  from z
  left join gepackt g on g.position = z.position
  cross join lateral (select case when z.art = 'abhaken' then z.alle_erledigt else z.zaehlt and coalesce(z.ist >= z.soll, false) end as fertig) f
  -- Nötige Beutel für den Rest, älteste zuerst (gleiche Reihenfolge wie lieferung_packen).
  left join lateral (
    select count(*)::integer as beutel, sum(y.menge) as menge, count(*) filter (where y.vorher < z.soll - z.ist)::integer as noetig
    from (
      select e.menge, sum(e.menge) over (order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), c.produziert_am, e.seriennummer rows unbounded preceding) - e.menge as vorher
      from lagereinheit e join charge c on c.id = e.charge_id
      where c.produkt_id = z.produkt_id and e.einheit = z.einheit and e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= (select tag from ab)
    ) y
  ) l on z.art = 'beutel'
  order by z.abteilung_sortierung, z.name, z.einheit;
$$;
comment on function public.lieferung_positionen(uuid) is 'Alles, was mit einer Lieferung mitmuss: Soll und Ist über alle Services, nötige Beutel für den Rest (älteste zuerst, haltbar bis zum letzten Service), Lagerort.';

-- 4. Packen ----------------------------------------------------------------------------------------------------------------
create function public.kistencode_neu() returns text
language plpgsql volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v text;
begin
  for i in 1 .. 20 loop
    select 'K-' || string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') into v from generate_series(1, 6);
    if not exists (select 1 from kiste k where k.code = v) and not exists (select 1 from kistenetikett e where e.code = v) then return v; end if;
  end loop;
  raise exception 'Kein freier Kistencode gefunden, bitte nochmals versuchen.' using errcode = '40001';
end $$;

create function public.lieferung_oeffnen(p_services uuid[])
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_tag date;
  v_ort text;
  v_n integer;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  perform 1 from service s where s.id = any (p_services) order by s.id for update;
  -- Zwei Geräte gleichzeitig: das zweite bekommt dieselbe Lieferung.
  select ls.lieferung_id into v_id from lieferung_service ls where ls.service_id = any (p_services) limit 1;
  if v_id is null then
    select min(coalesce(s.abfahrt_am, s.datum)), (array_agg(btrim(a.ort) order by s.datum, s.reihenfolge, s.id) filter (where btrim(a.ort) <> ''))[1], count(*) into v_tag, v_ort, v_n
    from service s join anlass a on a.id = s.anlass_id where s.id = any (p_services);
    if v_n = 0 or v_tag is null then raise exception 'Service nicht gefunden oder ohne Datum.' using errcode = 'P0002'; end if;
    -- Später erfasster Service am gleichen Tag und Ort: kommt in die bestehende Lieferung.
    select l.id into v_id from lieferung l where l.datum = v_tag and lower(l.ort) = lower(v_ort) order by l.erstellt_am limit 1;
  end if;
  if v_id is null then
    insert into lieferung (datum, ort, erstellt_von) values (v_tag, v_ort, auth.uid()) returning id into v_id;
  end if;
  insert into lieferung_service (service_id, lieferung_id) select x, v_id from unnest(p_services) x on conflict (service_id) do nothing;
  -- Kisten aus dem bisherigen Ablauf: leere (z. B. vorbereitete Rollwagen) fallen weg, angefangene kommen mit.
  update kiste k set zustand = 'aufgeloest'
  where k.service_id = any (p_services) and k.lieferung_id is null and k.zustand = 'offen'
    and not exists (select 1 from lagereinheit e where e.kiste_id = k.id)
    and not exists (select 1 from kiste x where (x.auf_traeger_id = k.id or x.beipack_zu_id = k.id) and x.zustand <> 'aufgeloest')
    and not exists (select 1 from packliste_abgehakt pa where pa.kiste_id = k.id);
  update kiste k set lieferung_id = v_id, gemischt = true
  where k.service_id = any (p_services) and k.lieferung_id is null and k.zustand = 'offen';
  return v_id;
end $$;
comment on function public.lieferung_oeffnen(uuid[]) is 'Legt die Lieferung für diese Services an oder gibt die bestehende zurück; neue Services kommen dazu.';

create function public.lieferung_kiste_intern(p_lieferung uuid, p_gebinde uuid, p_code text, p_nummer integer, p_traeger boolean)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into kiste (service_id, lieferung_id, code, laufnummer, gebinde_id, traeger, etikett_nummer, gemischt, erstellt_von)
  select s.id, p_lieferung, p_code, p_nummer, p_gebinde, p_traeger, case when not p_traeger then p_nummer end, true, auth.uid()
  from lieferung_service ls join service s on s.id = ls.service_id where ls.lieferung_id = p_lieferung
  order by s.datum nulls last, s.reihenfolge, s.id limit 1
  returning id into v_id;
  if v_id is null then raise exception 'Lieferung nicht gefunden.' using errcode = 'P0002'; end if;
  return v_id;
end $$;

create function public.lieferung_kiste_scannen(p_lieferung uuid, p_code text, p_gebinde uuid default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_e kistenetikett%rowtype;
  v_k kiste%rowtype;
  v_gebinde uuid := p_gebinde;
  v_id uuid;
  v_wo text;
  v_eingabe text := upper(btrim(coalesce(p_code, '')));
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  perform 1 from lieferung l where l.id = p_lieferung for update;
  if not found then raise exception 'Lieferung nicht gefunden.' using errcode = 'P0002'; end if;
  -- QR-Code oder die grosse Nummer von Hand.
  if v_eingabe ~ '^\d{1,7}$' then
    select * into v_e from kistenetikett e where e.nummer = v_eingabe::integer for update;
  else
    select * into v_e from kistenetikett e where e.code = substring(v_eingabe from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  end if;
  if v_e.nummer is null then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'meldung', 'Das ist kein Kisten-Etikett vom Vorrat.');
  end if;
  select * into v_k from kiste k where k.code = v_e.code for update;
  if v_k.id is not null then
    if v_k.lieferung_id = p_lieferung and v_k.zustand = 'offen' then
      if (select t.eingerollt_am from kiste t where t.id = v_k.auf_traeger_id) is not null then
        return jsonb_build_object('ergebnis', 'traeger_fertig', 'farbe', 'rot', 'meldung', 'Kiste ' || v_e.nummer || ' steht auf einem fertigen Ladungsträger. Zuerst diesen öffnen.');
      end if;
      update kiste set voll_am = null, gebinde_id = coalesce(p_gebinde, gebinde_id) where id = v_k.id;
      return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'kiste_id', v_k.id, 'meldung', 'Kiste ' || v_e.nummer || ' ist wieder offen.');
    end if;
    -- Kiste ist noch unterwegs. Zurück ist sie, wenn sie angekommen, abgeschlossen oder ihre Lieferung vorbei ist.
    if v_k.zustand in ('offen', 'verladen') and coalesce((select l.datum from lieferung l where l.id = v_k.lieferung_id), current_date) >= (now() at time zone 'Europe/Zurich')::date
       and (exists (select 1 from lagereinheit x where x.kiste_id = v_k.id) or exists (select 1 from kiste_zukauf z where z.kiste_id = v_k.id and z.menge > 0)) then
      select concat_ws(', ', to_char(l.datum, 'DD.MM.'), l.ort) into v_wo from lieferung l where l.id = v_k.lieferung_id;
      return jsonb_build_object('ergebnis', 'andere_lieferung', 'farbe', 'rot', 'meldung', 'Kiste ' || v_e.nummer || ' ist schon für eine andere Lieferung gepackt (' || coalesce(v_wo, '') || ').');
    end if;
    update kiste set code = kistencode_neu(),
                     zustand = case when zustand = 'offen' and not exists (select 1 from lagereinheit x where x.kiste_id = v_k.id)
                                         and not exists (select 1 from kiste_zukauf z where z.kiste_id = v_k.id and z.menge > 0) then 'aufgeloest' else zustand end
    where id = v_k.id;
  end if;
  if v_gebinde is null then
    -- Kistentyp: zuletzt in dieser Lieferung gebraucht, sonst zuletzt überhaupt.
    select g.id into v_gebinde
    from gebinde g left join lateral (select max(k.erstellt_am) filter (where k.lieferung_id = p_lieferung) as hier, max(k.erstellt_am) as je from kiste k where k.gebinde_id = g.id) z on true
    where g.aktiv and g.art = 'ifco' order by z.hier desc nulls last, z.je desc nulls last, g.name limit 1;
  end if;
  v_id := lieferung_kiste_intern(p_lieferung, v_gebinde, v_e.code, v_e.nummer, false);
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'kiste_id', v_id, 'neu', true,
                            'meldung', 'Kiste ' || v_e.nummer || case v_e.lagerung when 'tk' then ' · TK' else ' · gekühlt' end || ' ist bereit.');
end $$;
comment on function public.lieferung_kiste_scannen(uuid, text, uuid) is 'Vorrats-Etikett scannen (oder Nummer eingeben): öffnet die Kiste für diese Lieferung. Nach der Rückkehr der Kiste gilt das Etikett wieder.';

create function public.lieferung_traeger_neu(p_lieferung uuid, p_art text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_g gebinde%rowtype;
  v_nr integer;
  v_id uuid;
  v_n integer;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  if p_art is null or p_art not in ('palette', 'rollwagen') then raise exception 'Ladungsträger: palette oder rollwagen.' using errcode = '22023'; end if;
  perform 1 from lieferung l where l.id = p_lieferung for update;
  select * into v_g from gebinde g where g.art = p_art and g.aktiv order by g.name limit 1;
  if v_g.id is null then raise exception 'Kein aktives Gebinde «%» in den Stammdaten.', p_art using errcode = 'P0002'; end if;
  select coalesce(max(k.laufnummer), 0) + 1 into v_nr from kiste k where k.lieferung_id = p_lieferung and k.gebinde_id = v_g.id and k.zustand <> 'aufgeloest';
  v_id := lieferung_kiste_intern(p_lieferung, v_g.id, kistencode_neu(), v_nr, true);
  -- Volle Kisten, die noch nirgends stehen, kommen gleich darauf.
  update kiste set auf_traeger_id = v_id where lieferung_id = p_lieferung and not traeger and voll_am is not null and auf_traeger_id is null and zustand = 'offen';
  get diagnostics v_n = row_count;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'kiste_id', v_id, 'meldung', kiste_titel(p_art, v_nr) || ' ist offen' || case when v_n > 0 then ', ' || v_n || case when v_n = 1 then ' Kiste steht darauf.' else ' Kisten stehen darauf.' end else '.' end);
end $$;
comment on function public.lieferung_traeger_neu(uuid, text) is 'Neue Palette oder neuer Rollwagen für die Lieferung; volle Kisten ohne Ladungsträger kommen darauf.';

create function public.lieferung_packen(p_kiste uuid, p_position text, p_anzahl integer default null, p_menge numeric default null)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_art text := split_part(p_position, ':', 1);
  v_ref uuid := split_part(p_position, ':', 2)::uuid;
  v_einheit text := split_part(p_position, ':', 3);
  v_p record;
  v_ab date;
  v_rest numeric;
  v_ziel integer;
  v_drin integer;
  v_menge numeric;
  v_hinweis text;
  v_traeger_titel text;
  b record;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  select * into v_k from kiste k where k.id = p_kiste;
  if v_k.lieferung_id is null then raise exception 'Kiste nicht gefunden.' using errcode = 'P0002'; end if;
  -- Ein Gerät nach dem anderen pro Lieferung: ein doppelter Tipp findet dann nichts mehr offen.
  perform 1 from lieferung l where l.id = v_k.lieferung_id for update;
  select * into v_k from kiste k where k.id = p_kiste for update;
  if v_k.zustand <> 'offen' or v_k.eingerollt_am is not null or (select t.eingerollt_am from kiste t where t.id = v_k.auf_traeger_id) is not null then
    return jsonb_build_object('ergebnis', 'nicht_offen', 'farbe', 'rot', 'meldung', 'Nicht mehr offen. Zuerst öffnen.');
  end if;
  if exists (select 1 from gebinde g where g.id = v_k.gebinde_id and g.art = 'palette') then
    return jsonb_build_object('ergebnis', 'palette', 'farbe', 'rot', 'meldung', 'Auf eine Palette kommen nur Kisten.');
  end if;
  select * into v_p from lieferung_positionen(v_k.lieferung_id) x where x.position_id = p_position;
  if not found then raise exception 'Position nicht in dieser Lieferung.' using errcode = 'P0002'; end if;

  if v_art = 'a' then
    select coalesce((select z.menge from kiste_zukauf z where z.kiste_id = p_kiste and z.komponente_id = v_ref and z.einheit = v_einheit), 0) into v_menge;
    if p_menge is null and v_p.soll is null then
      return jsonb_build_object('ergebnis', 'menge_fehlt', 'farbe', 'gelb', 'meldung', 'Im Bedarf fehlt die Menge. Bitte die Menge eingeben.');
    end if;
    v_menge := coalesce(p_menge, v_menge + greatest(v_p.soll - v_p.ist, 0));
    if v_menge < 0 then raise exception 'Menge darf nicht negativ sein.' using errcode = '22023'; end if;
    insert into kiste_zukauf (kiste_id, komponente_id, einheit, menge, geaendert_von) values (p_kiste, v_ref, v_einheit, v_menge, auth.uid())
    on conflict (kiste_id, komponente_id, einheit) do update set menge = excluded.menge, geaendert_am = now(), geaendert_von = excluded.geaendert_von;
  else
    select greatest(max(coalesce(s.datum, current_date)), (now() at time zone 'Europe/Zurich')::date) into v_ab
    from lieferung_service ls join service s on s.id = ls.service_id where ls.lieferung_id = v_k.lieferung_id;
    select count(*) into v_drin from lagereinheit e join charge c on c.id = e.charge_id
    where e.kiste_id = p_kiste and e.zustand = 'in_kiste' and c.produkt_id = v_ref and e.einheit = v_einheit;
    v_ziel := coalesce(p_anzahl, v_drin + v_p.beutel_noetig);
    if v_ziel < 0 then raise exception 'Anzahl darf nicht negativ sein.' using errcode = '22023'; end if;
    if v_ziel > v_drin then
      for b in
        select e.id from lagereinheit e join charge c on c.id = e.charge_id
        where c.produkt_id = v_ref and e.einheit = v_einheit and e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= v_ab
        order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis), c.produziert_am, e.seriennummer
        limit v_ziel - v_drin for update of e
      loop
        update lagereinheit set zustand = 'in_kiste', kiste_id = p_kiste, klaeren = null where id = b.id;
        insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, kiste_id) values (b.id, 'eingepackt', 'ohne Scan gepackt', auth.uid(), p_kiste);
        v_drin := v_drin + 1;
      end loop;
      if v_drin < v_ziel then v_hinweis := 'Im Lager sind nicht genug Beutel: ' || v_drin || ' statt ' || v_ziel || '.'; end if;
    else
      -- Zurück: die jüngsten zuerst, damit die ältesten in der Kiste bleiben.
      for b in
        select e.id from lagereinheit e join charge c on c.id = e.charge_id
        where e.kiste_id = p_kiste and e.zustand = 'in_kiste' and c.produkt_id = v_ref and e.einheit = v_einheit
        order by coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) desc, c.produziert_am desc, e.seriennummer desc
        limit v_drin - v_ziel for update of e
      loop
        update lagereinheit set zustand = 'im_lager', kiste_id = null, klaeren = null where id = b.id;
        insert into lagerbewegung (lagereinheit_id, art, grund, benutzer, kiste_id) values (b.id, 'ausgepackt', 'beim Packen herausgenommen', auth.uid(), p_kiste);
        v_drin := v_drin - 1;
      end loop;
    end if;
  end if;

  if v_hinweis is null and coalesce(v_drin, 1) > 0 and coalesce(v_menge, 1) > 0
     and v_p.tk is distinct from (select case e.lagerung when 'tk' then true when 'gekuehlt' then false end from kistenetikett e where e.nummer = v_k.etikett_nummer)
     and v_k.etikett_nummer is not null then
    v_hinweis := v_p.name || case when v_p.tk then ' ist TK, die Kiste ist gekühlt.' else ' ist nicht TK, die Kiste ist TK.' end;
  end if;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', case when v_hinweis is null then 'gruen' else 'gelb' end, 'beutel', v_drin, 'menge', trim_scale(v_menge),
                            'meldung', coalesce(v_hinweis, v_p.name || case when coalesce(v_drin, 1) = 0 or coalesce(v_menge, 1) = 0 then ' herausgenommen.' else ' gepackt.' end));
end $$;
comment on function public.lieferung_packen(uuid, text, integer, numeric) is 'Setzt, wie viel von einer Position in dieser Kiste (oder direkt auf dem Rollwagen) ist. Ohne Zahl: alles, was noch fehlt. Beutel älteste zuerst, haltbar bis zum letzten Service; TK in gekühlter Kiste warnt nur.';

create function public.lieferung_alles_packen(p_kiste uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_l uuid;
  r record;
  a jsonb;
  v_n integer := 0;
  v_fehlt jsonb;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  select k.lieferung_id into v_l from kiste k where k.id = p_kiste and k.traeger;
  if v_l is null then raise exception 'Rollwagen nicht gefunden.' using errcode = 'P0002'; end if;
  for r in select x.position_id, x.art, x.soll, x.beutel_noetig from lieferung_positionen(v_l) x where x.zaehlt and not x.erledigt loop
    if (r.art = 'beutel' and r.beutel_noetig > 0) or (r.art = 'abhaken' and r.soll is not null) then
      a := lieferung_packen(p_kiste, r.position_id);
      if a ->> 'farbe' = 'rot' then return a; end if;
      v_n := v_n + 1;
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'menge', x.soll - x.ist, 'einheit', x.einheit) order by x.name), '[]') into v_fehlt
  from lieferung_positionen(v_l) x where x.zaehlt and not x.erledigt;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', case when v_fehlt = '[]' then 'gruen' else 'gelb' end, 'fehlt', v_fehlt,
    'meldung', v_n || case when v_n = 1 then ' Position' else ' Positionen' end || ' auf den Rollwagen gebucht.' || case when v_fehlt <> '[]' then ' ' || jsonb_array_length(v_fehlt) || ' noch offen.' else '' end);
end $$;
comment on function public.lieferung_alles_packen(uuid) is 'Alles, was noch fehlt und da ist, auf diesen Rollwagen (kleine Anlässe ohne Kisten).';

create function public.lieferung_kiste_voll(p_kiste uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_t kiste%rowtype;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  select * into v_k from kiste k where k.id = p_kiste and k.lieferung_id is not null and not k.traeger for update;
  if v_k.id is null then raise exception 'Kiste nicht gefunden.' using errcode = 'P0002'; end if;
  if v_k.zustand <> 'offen' then return jsonb_build_object('ergebnis', 'nicht_offen', 'farbe', 'rot', 'meldung', 'Kiste ist nicht mehr offen.'); end if;
  if not exists (select 1 from lieferung_inhalt i where i.kiste_id = p_kiste) then
    update kiste set zustand = 'aufgeloest', auf_traeger_id = null where id = p_kiste;
    return jsonb_build_object('ergebnis', 'leer', 'farbe', 'gelb', 'meldung', 'Kiste ' || v_k.laufnummer || ' ist leer. Das Etikett ist wieder frei.');
  end if;
  if v_k.auf_traeger_id is null then
    select * into v_t from kiste t where t.lieferung_id = v_k.lieferung_id and t.traeger and t.zustand = 'offen' and t.eingerollt_am is null order by t.erstellt_am desc, t.laufnummer desc limit 1;
  else
    select * into v_t from kiste t where t.id = v_k.auf_traeger_id;
  end if;
  update kiste set voll_am = coalesce(voll_am, now()), auf_traeger_id = v_t.id where id = p_kiste;
  if v_t.id is null then
    return jsonb_build_object('ergebnis', 'traeger_fehlt', 'farbe', 'gelb', 'meldung', 'Kiste ' || v_k.laufnummer || ' ist voll. Kommt sie auf eine Palette oder einen Rollwagen?');
  end if;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'meldung', 'Kiste ' || v_k.laufnummer || ' steht auf ' || kiste_titel((select g.art from gebinde g where g.id = v_t.gebinde_id), v_t.laufnummer) || '.');
end $$;
comment on function public.lieferung_kiste_voll(uuid) is 'Kiste voll: kommt auf die offene Palette oder den offenen Rollwagen der Lieferung. Leer: Etikett wird wieder frei.';

create function public.lieferung_traeger_fertig(p_traeger uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_t kiste%rowtype;
  v_titel text;
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  select * into v_t from kiste k where k.id = p_traeger and k.lieferung_id is not null and k.traeger for update;
  if v_t.id is null then raise exception 'Ladungsträger nicht gefunden.' using errcode = 'P0002'; end if;
  v_titel := kiste_titel((select g.art from gebinde g where g.id = v_t.gebinde_id), v_t.laufnummer);
  if v_t.zustand <> 'offen' then return jsonb_build_object('ergebnis', 'nicht_offen', 'farbe', 'rot', 'meldung', v_titel || ' ist nicht mehr offen.'); end if;
  if v_t.eingerollt_am is not null then return jsonb_build_object('ergebnis', 'schon_fertig', 'farbe', 'gelb', 'meldung', v_titel || ' ist schon fertig.'); end if;
  if not exists (select 1 from kiste k where k.auf_traeger_id = p_traeger and k.zustand <> 'aufgeloest') and not exists (select 1 from lieferung_inhalt i where i.kiste_id = p_traeger) then
    return jsonb_build_object('ergebnis', 'leer', 'farbe', 'rot', 'meldung', v_titel || ' ist leer.');
  end if;
  if exists (select 1 from kiste k where k.auf_traeger_id = p_traeger and k.zustand = 'offen' and k.voll_am is null) then
    return jsonb_build_object('ergebnis', 'kiste_offen', 'farbe', 'rot', 'meldung', 'Auf ' || v_titel || ' ist noch eine Kiste offen. Zuerst «Kiste voll» tippen.');
  end if;
  update kiste set eingerollt_am = now(), eingerollt_von = auth.uid(), voll_am = now(),
                   empfang_token = coalesce(empfang_token, replace(gen_random_uuid()::text, '-', ''))
  where id = p_traeger;
  insert into druckauftrag (kiste_id, erstellt_von) values (p_traeger, auth.uid());
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'meldung', v_titel || ' ist fertig. Das Etikett geht an den Drucker.');
end $$;
comment on function public.lieferung_traeger_fertig(uuid) is 'Palette oder Rollwagen fertig: Etikett mit QR-Code für den Empfang drucken; die Packliste zeigt die App.';

create function public.lieferung_traeger_oeffnen(p_traeger uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  update kiste set eingerollt_am = null, eingerollt_von = null where id = p_traeger and lieferung_id is not null and traeger and zustand = 'offen';
  if not found then return jsonb_build_object('ergebnis', 'nicht_offen', 'farbe', 'rot', 'meldung', 'Lässt sich nicht mehr öffnen: schon angekommen oder abgeschlossen.'); end if;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'meldung', 'Wieder offen. Nach «fertig» kommen Etikett und Packliste neu.');
end $$;

create function public.lieferung_kiste_gebinde(p_kiste uuid, p_gebinde uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  update kiste k set gebinde_id = p_gebinde
  where k.id = p_kiste and k.lieferung_id is not null and k.zustand = 'offen'
    and exists (select 1 from gebinde alt join gebinde neu on neu.id = p_gebinde and neu.art = alt.art where alt.id = k.gebinde_id);
  if not found then raise exception 'Kistentyp lässt sich nicht ändern.' using errcode = '23514'; end if;
end $$;
comment on function public.lieferung_kiste_gebinde(uuid, uuid) is 'Kistentyp ändern (andere Tara), solange die Kiste offen ist.';

-- 5. Etiketten ----------------------------------------------------------------------------------------------------------------
-- Schlaufe um den Griff: 104 × 50 mm, beide Hälften gleich und zur Mitte gedreht; die Mitte (12 mm) bleibt leer.
create function public.zpl_kistenetikett(p_nummer integer)
returns text
language sql stable
set search_path = public
as $$
  select '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || case e.lagerung
         when 'tk' then '^FO0,140^GB46,120,46^FS^FO5,0^FB400,1,0,C^A0R,40,40^FR^FDTK^FS' || E'\n' || '^FO754,140^GB46,120,46^FS^FO759,0^FB400,1,0,C^A0B,40,40^FR^FDTK^FS'
         else '^FO0,95^GB46,210,4^FS^FO6,0^FB400,1,0,C^A0R,36,36^FDGEKÜHLT^FS' || E'\n' || '^FO754,95^GB46,210,4^FS^FO758,0^FB400,1,0,C^A0B,36,36^FDGEKÜHLT^FS'
       end || E'\n'
    || '^FO52,91^BQN,2,6^FDQA,' || q.text || '^FS^FO550,91^BQN,2,6^FDQA,' || q.text || '^FS' || E'\n'
    || '^FO252,0^FB400,1,0,C^A0R,' || h.h || ',' || h.h || '^FD' || e.nummer || '^FS^FO' || 548 - h.h || ',0^FB400,1,0,C^A0B,' || h.h || ',' || h.h || '^FD' || e.nummer || '^FS' || E'\n'
    || '^PQ1^XZ'
  from kistenetikett e
  cross join lateral (select 'https://gamma.atoll-os.com/e/?k=' || e.code as text) q
  cross join lateral (select 100 as h) h
  where e.nummer = p_nummer;
$$;

create function public.kistenetiketten_drucken(p_lagerung text, p_anzahl integer)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_nummern integer[];
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  if p_lagerung is null or p_lagerung not in ('tk', 'gekuehlt') then raise exception 'TK oder gekühlt wählen.' using errcode = '22023'; end if;
  if p_anzahl is null or p_anzahl not between 1 and 100 then raise exception 'Anzahl: 1 bis 100.' using errcode = '22023'; end if;
  with neu as (
    insert into kistenetikett (code, lagerung, erstellt_von) select kistencode_neu(), p_lagerung, auth.uid() from generate_series(1, p_anzahl) returning nummer
  ) select array_agg(nummer order by nummer) into v_nummern from neu;
  insert into druckauftrag (vorrat_anzahl, zpl, erstellt_von)
  select p_anzahl, string_agg(zpl_kistenetikett(n), E'\n' order by n), auth.uid() from unnest(v_nummern) n;
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'von', v_nummern[1], 'bis', v_nummern[p_anzahl],
    'meldung', p_anzahl || case when p_anzahl = 1 then ' Etikett' else ' Etiketten' end || ' (' || v_nummern[1] || case when p_anzahl > 1 then ' bis ' || v_nummern[p_anzahl] else '' end || ') gehen an den Drucker.');
end $$;
comment on function public.kistenetiketten_drucken(text, integer) is 'Stapel neutraler Kisten-Etiketten auf Vorrat anlegen und drucken.';

create function public.kistenetikett_nochmals(p_nummer integer)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
begin
  if not lager_recht('packen') then raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501'; end if;
  if not exists (select 1 from kistenetikett e where e.nummer = p_nummer) then
    return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'meldung', 'Die Nummer ' || p_nummer || ' gibt es nicht.');
  end if;
  insert into druckauftrag (vorrat_anzahl, zpl, erstellt_von) values (1, zpl_kistenetikett(p_nummer), auth.uid());
  return jsonb_build_object('ergebnis', 'ok', 'farbe', 'gruen', 'meldung', 'Etikett ' || p_nummer || ' geht nochmals an den Drucker.');
end $$;

create function public.zpl_lieferung_traeger(p_traeger uuid)
returns text
language sql stable
set search_path = public
as $$
  select '^XA^CI28^PW832^LL400^LH16,0' || E'\n'
    || '^FO24,24^A0N,90,90^FD' || upper(zpl_feld(k.titel)) || '^FS' || E'\n'
    || '^FO24,128^A0N,36,36^FD' || zpl_feld(coalesce(l.ort, '[Ort]'), 28) || '^FS' || E'\n'
    || '^FO24,172^A0N,36,36^FD' || (array['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'])[extract(dow from l.datum)::int + 1] || ' ' || to_char(l.datum, 'DD.MM.YYYY') || '^FS' || E'\n'
    || '^FO24,226^GB500,3,3^FS' || E'\n'
    || '^FO24,244^A0N,60,60^FD' || trim_scale(round(k.gesamt_kg, 1)) || ' kg' || case when k.tara_fehlt then ' + [Tara]' else '' end || '^FS' || E'\n'
    || '^FO24,312^A0N,28,28^FD' || zpl_feld(concat_ws(' · ', case when k.kisten > 0 then k.kisten || case when k.kisten = 1 then ' Kiste' else ' Kisten' end end,
                                                       case when k.positionen > 0 then k.positionen || ' lose' end,
                                                       case when k.tk_kg > 0 then 'TK ' || trim_scale(round(k.tk_kg, 1)) || ' kg' end,
                                                       case when k.gekuehlt_kg > 0 then 'gekühlt ' || trim_scale(round(k.gekuehlt_kg, 1)) || ' kg' end), 44) || '^FS' || E'\n'
    || '^FO24,350^A0N,24,24^FD' || k.code || '^FS' || E'\n'
    || '^FO556,60^BQN,2,6^FDQA,https://gamma.atoll-os.com/empfang/#' || k.empfang_token || '^FS' || E'\n'
    || '^FO540,310^FB250,2,0,C^A0N,26,26^FDBeim Empfang scannen^FS' || E'\n'
    || '^PQ1^XZ'
  from lieferung_kiste k join lieferung l on l.id = k.lieferung_id where k.kiste_id = p_traeger;
$$;

do $$
declare
  r record;
  d text;
begin
  for r in
    select * from (values
      -- Fertiger Ladungsträger einer Lieferung: neues Etikett mit Gewicht und QR-Code für den Empfang.
      ('zpl_kiste(uuid)', E'\nbegin\n', E'\nbegin\n  if exists (select 1 from kiste x where x.id = p_kiste and x.traeger and x.empfang_token is not null) then\n    return zpl_lieferung_traeger(p_kiste);\n  end if;\n'),
      ('druckauftrag_nochmals(uuid)', 'insert into druckauftrag (lagereinheit_id, kiste_id, variante, zpl, erstellt_von)', 'insert into druckauftrag (lagereinheit_id, kiste_id, vorrat_anzahl, variante, zpl, erstellt_von)'),
      ('druckauftrag_nochmals(uuid)', 'values (a.lagereinheit_id, a.kiste_id, a.variante, case when a.lagereinheit_id is not null then a.zpl end', 'values (a.lagereinheit_id, a.kiste_id, a.vorrat_anzahl, a.variante, case when a.kiste_id is null then a.zpl end'),
      -- Für Services einer Lieferung keinen Rollwagen mehr im Voraus anlegen.
      ('rollwagen_bereitstellen(date,date,uuid)', '      and not exists (select 1 from kiste k join gebinde g', E'      and not exists (select 1 from lieferung_service ls where ls.service_id = sv.id)\n      and not exists (select 1 from kiste k join gebinde g'),
      -- Kontrolle (Röntgen) bei einer Lieferung über mehrere Services: jeder davon darf gewählt sein.
      ('scan_erfassen(text,uuid,text,uuid,text,timestamp with time zone)', E'  if v_kiste.id is not null then\n    select g.art into v_art',
       E'  if v_kiste.id is not null and exists (select 1 from lieferung_service ls where ls.lieferung_id = v_kiste.lieferung_id and ls.service_id = p_service) then\n    p_service := v_kiste.service_id;\n    v_anlass := (select s.anlass_id from service s where s.id = p_service);\n  end if;\n  if v_kiste.id is not null then\n    select g.art into v_art')
    ) v(name, alt, neu)
  loop
    d := pg_get_functiondef(('public.' || r.name)::regprocedure);
    if (length(d) - length(replace(d, r.alt, ''))) / length(r.alt) <> 1 then
      raise exception '%: Stelle «%» kommt nicht genau einmal vor', r.name, left(r.alt, 60);
    end if;
    execute replace(d, r.alt, r.neu);
  end loop;
end $$;

-- 6. Rechte: nur angemeldete Benutzer, interne Funktionen niemand ----------------------------------------------------------
revoke all on public.gepackt_pro_service, public.zukauf_pro_service, public.lieferung_inhalt, public.lieferung_kiste, public.lieferung_auswahl, public.lieferung_summe from anon;
do $$
declare
  f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
           and p.proname in ('kistencode_neu', 'lieferung_kiste_intern', 'zpl_kistenetikett', 'zpl_lieferung_traeger', 'lieferung_positionen', 'lieferung_oeffnen', 'lieferung_kiste_scannen',
                             'lieferung_traeger_neu', 'lieferung_packen', 'lieferung_alles_packen', 'lieferung_kiste_voll', 'lieferung_traeger_fertig', 'lieferung_traeger_oeffnen',
                             'lieferung_kiste_gebinde', 'kistenetiketten_drucken', 'kistenetikett_nochmals') loop
    execute format('revoke all on function %s from public, anon', f);
    if (select p.proname from pg_proc p where p.oid = f) in ('kistencode_neu', 'lieferung_kiste_intern') then
      execute format('revoke all on function %s from authenticated', f);
    else
      execute format('grant execute on function %s to authenticated', f);
    end if;
  end loop;
end $$;
