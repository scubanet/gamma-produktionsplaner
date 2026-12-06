-- Vollständigkeit eines Anlasses (Etappe 4 von «Anlässe in der App erstellen und bearbeiten», Dominik «gerne» 06.12.2026).
-- Prüfhinweise wie komponente_pruefhinweis: gelb, sperren nichts (Dominik: lieber Toleranz als starre Regeln).
-- Die Seite «Anlass bearbeiten» zeigt sie gruppiert über dem Kopf.

insert into pruefregel (code, farbe, text) values
  ('anlass_ohne_service', 'gelb', 'Kein Service: ohne Service rechnen Produktion, Einkauf und Packliste nichts'),
  ('service_ohne_datum', 'gelb', 'Service ohne Datum: fehlt in Produktionstag, Heute und Packliste'),
  ('service_ohne_gaeste', 'gelb', 'Service ohne Gäste: Mengen werden mit 0 gerechnet'),
  ('service_ohne_menue', 'gelb', 'Service ohne Menülinie: es wird nichts produziert'),
  ('menue_ohne_gerichte', 'gelb', 'Menülinie ohne Gerichte'),
  ('gericht_ohne_komponenten', 'gelb', 'Gericht ohne Komponenten: nicht in Produktion und Einkauf'),
  ('komponente_ohne_menge', 'gelb', 'Komponente ohne Menge pro Gast [Menge]: nicht in Produktion und Einkauf'),
  ('zuteilung_offen', 'gelb', 'Systemzuteilung offen: Produktionssystem, Lagerung und Haltbarkeit fehlen (keine Beutel in der Packliste)')
on conflict (code) do nothing;

create view public.anlass_pruefhinweis
with (security_invoker = true) as
with gerichte as (
  select l.anlass_id, l.id as linie_id, l.name as linie, mg.id as linie_gericht_id, mg.bezeichnung
  from menuelinie l join menuelinie_gericht mg on mg.menuelinie_id = l.id
),
treffer as (
  select a.id as anlass_id, 'anlass_ohne_service' as code, 1 as rang, null::text as bezug,
         null::uuid as service_id, null::uuid as linie_gericht_id, null::uuid as komponente_id
  from anlass a
  where not exists (select 1 from service s where s.anlass_id = a.id)
  union all
  select s.anlass_id, 'service_ohne_datum', 2, s.name, s.id, null, null from service s where s.datum is null
  union all
  select s.anlass_id, 'service_ohne_gaeste', 3, s.name, s.id, null, null from service s where coalesce(s.gaeste, 0) = 0
  union all
  select s.anlass_id, 'service_ohne_menue', 4, s.name, s.id, null, null from service s where s.menuelinie_id is null
  union all
  select l.anlass_id, 'menue_ohne_gerichte', 5, l.name, null, null, null
  from menuelinie l
  where exists (select 1 from service s where s.menuelinie_id = l.id)
    and not exists (select 1 from menuelinie_gericht mg where mg.menuelinie_id = l.id)
  union all
  select g.anlass_id, 'gericht_ohne_komponenten', 6, g.linie || ': ' || g.bezeichnung, null, g.linie_gericht_id, null
  from gerichte g
  where not exists (select 1 from menuelinie_komponente mk where mk.linie_gericht_id = g.linie_gericht_id)
  union all
  select g.anlass_id, 'komponente_ohne_menge', 7, g.bezeichnung || ': ' || coalesce(mk.bezeichnung, k.name, '[Komponente]'),
         null, g.linie_gericht_id, mk.komponente_id
  from gerichte g
  join menuelinie_komponente mk on mk.linie_gericht_id = g.linie_gericht_id
  left join komponente k on k.id = mk.komponente_id
  where mk.menge_pro_gast is null
  union all
  -- Je Komponente einmal pro Anlass, auch wenn sie in mehreren Gerichten steht.
  select distinct g.anlass_id, 'zuteilung_offen', 8, kz.name, null::uuid, null::uuid, kz.id
  from gerichte g
  join menuelinie_komponente mk on mk.linie_gericht_id = g.linie_gericht_id
  join komponente_zuteilung kz on kz.id = mk.komponente_id
  where kz.status = 'offen'
)
select t.anlass_id, t.code, r.farbe, r.text, t.bezug, t.service_id, t.linie_gericht_id, t.komponente_id, t.rang
from treffer t join pruefregel r on r.code = t.code;

comment on view public.anlass_pruefhinweis is
  'Vollständigkeit eines Anlasses (Etappe 4, 06.12.2026): Service ohne Datum/Gäste/Menülinie, Menülinie ohne Gerichte, Gericht ohne Komponenten, Komponente ohne Menge, Systemzuteilung offen. Prüfhinweise, sperren nichts.';
grant select on public.anlass_pruefhinweis to authenticated;
revoke all on public.anlass_pruefhinweis from anon;
