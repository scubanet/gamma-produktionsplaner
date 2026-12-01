-- Saison aufräumen (Entscheid Dominik, 01.12.2026): Die Saison bleibt der Schlüssel, der Anlässe zu Produktionswellen
-- zusammenfasst. Ein Kleinanlass (anlass.produktion = 'anlass') hat weiterhin keine Saison (Check anlass_kleinanlass_ohne_saison).
--
--  1. offerte_bestaetigen_produktion (neu) fragt zuerst die Produktion: «wellen» braucht eine Saison, «anlass» (Kleinanlass) bekommt keine.
--     Bisher verlangte das Bestätigen immer eine Saison; eine bestätigte Offerte landete so stets in den Wellen.
--  2. saison_aktuell(): eine Regel für alle Seiten, welche Saison gilt. Bisher nahmen Küchenpass, Wellen, Aufwand, Einkauf,
--     Zutaten, Zuordnen und Systemzuteilung «die jüngste nach Name», die Produktion den ersten Anlass mit Saison und der
--     Leitstand die Saison des nächsten Anlasses. Mit der Saisonpflege würde eine neu angelegte, leere Saison (z.B. «Winter
--     2027/28») sonst sofort alle Seiten übernehmen. Regel: die Saison des nächsten Anlasses, der noch nicht vorbei ist
--     (wie im Leitstand); sind alle vorbei, die Saison des letzten Anlasses; ohne Anlass die jüngste nach Name.
--     Kontrollwert 01.12.2026: Winter 2026/27 (nächster Anlass Spengler Cup, 26.12.2026).
--  3. einkauf_liste ohne Saison nimmt saison_aktuell() statt der jüngsten nach Name.
--  4. Kommentare zur Saison, damit die Bedeutung in der Datenbank steht. Die Saisonpflege in den Stammdaten braucht
--     keine Schemaänderung (Policies «anlegen», «aendern», «loeschen» für Planer bestehen; eine Saison mit Anlässen lässt
--     sich wegen anlass.saison_id nicht löschen).

-- 1. Offerte bestätigen mit Produktion ---------------------------------------------------------------------------------
-- Neue Funktion statt Signaturwechsel: die alte offerte_bestaetigen(uuid, uuid) bleibt und ruft die neue mit «wellen» auf.
create function public.offerte_bestaetigen_produktion(p_anlass uuid, p_produktion text, p_saison uuid default null)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  a anlass%rowtype;
  v_linie uuid;
  p record;
begin
  select * into a from anlass where id = p_anlass for update;
  if not found then
    raise exception 'Offerte nicht gefunden' using errcode = 'P0002';
  end if;
  if a.status <> 'offerte' then
    raise exception 'Nur Offerten können bestätigt werden (Status %)', a.status using errcode = '23514';
  end if;
  if a.gaeste is null or a.gaeste < 1 then
    raise exception 'Gäste fehlen in der Offerte' using errcode = '23514';
  end if;
  if a.datum is null then
    raise exception 'Datum fehlt in der Offerte' using errcode = '23514';
  end if;
  if p_produktion is null or p_produktion not in ('wellen', 'anlass') then
    raise exception 'Produktion wählen: in Wellen oder pro Anlass' using errcode = '23514';
  end if;
  if p_produktion = 'wellen' and not exists (select 1 from saison where id = p_saison) then
    raise exception 'Saison wählen' using errcode = '23514';
  end if;
  if not exists (select 1 from offerte_gericht where anlass_id = p_anlass) then
    raise exception 'Offerte hat keine Gerichte' using errcode = '23514';
  end if;
  select bezeichnung, mengentyp into p from offerte_position where anlass_id = p_anlass and anteil_wirksam <= 0 limit 1;
  if found then
    raise exception 'Anteil von «%» ist 0 %%: Anteile im Mengentyp % prüfen', p.bezeichnung, p.mengentyp using errcode = '23514';
  end if;

  update anlass
     set status = 'bestaetigt',
         produktion = p_produktion,
         saison_id = case when p_produktion = 'wellen' then p_saison end
   where id = p_anlass;

  insert into menuelinie (anlass_id, name, reihenfolge) values (p_anlass, 'Menü', 1) returning id into v_linie;

  for p in
    select op.gericht_id, op.anteil_wirksam
    from offerte_position op
    left join mengentyp mt on mt.code = op.mengentyp
    where op.anlass_id = p_anlass
    order by mt.reihenfolge, op.reihenfolge
  loop
    perform menuelinie_gericht_hinzufuegen(v_linie, p.gericht_id, p.anteil_wirksam);
  end loop;

  insert into service (anlass_id, menuelinie_id, name, datum, gaeste, reihenfolge)
  values (p_anlass, v_linie, 'Service', a.datum, a.gaeste, 1);

  return p_anlass;
end
$$;

revoke execute on function public.offerte_bestaetigen_produktion(uuid, text, uuid) from public, anon;
grant execute on function public.offerte_bestaetigen_produktion(uuid, text, uuid) to authenticated;

create or replace function public.offerte_bestaetigen(p_anlass uuid, p_saison uuid)
returns uuid
language sql
set search_path = public
as $$
  select offerte_bestaetigen_produktion(p_anlass, 'wellen', p_saison);
$$;
comment on function public.offerte_bestaetigen(uuid, uuid) is 'Alte Form: bestätigt in die Wellen der Saison. Neu offerte_bestaetigen_produktion mit Produktion «wellen» oder «anlass».';

-- 2. Aktuelle Saison ---------------------------------------------------------------------------------------------------
create function public.saison_aktuell()
returns uuid
language sql
stable
set search_path = public
as $$
  select coalesce(
    (select a.saison_id from anlass a
      where a.saison_id is not null and a.datum is not null and coalesce(a.datum_bis, a.datum) >= current_date
      order by a.datum, a.id limit 1),
    (select a.saison_id from anlass a
      where a.saison_id is not null and a.datum is not null
      order by coalesce(a.datum_bis, a.datum) desc, a.id limit 1),
    (select s.id from saison s order by s.name desc limit 1)
  );
$$;
comment on function public.saison_aktuell() is 'Saison, die Küchenpass, Wellen, Produktion, Einkauf und Leitstand zeigen: die des nächsten Anlasses, der noch nicht vorbei ist; sonst die des letzten Anlasses; ohne Anlass die jüngste nach Name.';
revoke execute on function public.saison_aktuell() from public, anon;
grant execute on function public.saison_aktuell() to authenticated;

-- 3. Einkaufsliste mit derselben Regel ------------------------------------------------------------------------------------
create or replace function public.einkauf_liste(p_saison uuid default null)
returns jsonb
language sql
stable
set search_path = public
as $$
  with s as (
    select sa.id, sa.name
    from saison sa
    where sa.id = coalesce(p_saison, saison_aktuell())
  ), p as materialized (
    select p as z from einkauf_position p join s on p.saison_id = s.id
  ), a as materialized (
    select a as z from einkauf_artikel a join s on a.saison_id = s.id
  )
  select jsonb_build_object(
    'summe', (select to_jsonb(x) from (
                select s.id as saison_id, s.name as saison, v.*
                from einkauf_summe_von(array(select z from p), array(select z from a)) v) x),
    'artikel', coalesce((select jsonb_agg(to_jsonb(z) order by (z).sortierung, (z).artikel_id) from a), '[]'::jsonb),
    'positionen', coalesce((select jsonb_agg(to_jsonb(z) order by (z).sortierung, (z).komponente_id, (z).einheit) from p), '[]'::jsonb),
    'zutaten', (select jsonb_build_object('zutaten', e.zutaten, 'verknuepft', e.verknuepft)
                from einkauf_zutaten_stand e where e.saison_id = s.id)
  )
  from s;
$$;

-- 4. Bedeutung der Saison ----------------------------------------------------------------------------------------------
comment on table public.saison is 'Fasst Anlässe zusammen, die gemeinsam in Produktionswellen in Hünenberg produziert werden (z.B. Winter 2026/27). Wellen, Küchenpass «Saison», Produktionsliste, Einkauf, Lager und Etiketten laufen pro Saison. Kleinanlässe (anlass.produktion = ''anlass'') haben keine Saison.';
comment on column public.saison.produktion_ab is 'Frühester Produktionstag der Saison; die erste Welle startet nicht davor.';
comment on column public.anlass.saison_id is 'Saison, in deren Wellen der Anlass produziert wird. Leer bei Offerten und bei Kleinanlässen (Check anlass_kleinanlass_ohne_saison).';
