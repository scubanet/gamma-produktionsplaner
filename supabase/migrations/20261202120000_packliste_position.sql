-- Packliste wie eine Einkaufsliste (02.12.2026).
-- Wunsch Dominik (02.12.2026): «In der Scan-App müssten wir pro Anlass eine Packliste kriegen. Ziel sollte sein wie
-- einkaufen im Migros mit Einkaufsliste und dann die entsprechenden QR-Codes scannen und in Kisten packen.»
--
-- Bisher kannte das Packen nur Positionen mit Etikett (Beutel, packliste). Die meisten Positionen eines Anlasses haben
-- aber keines (Zukauf, nur vor Ort, Systemzuteilung offen: packliste_ohne_etikett) und tauchten beim Packen nicht auf.
-- Neu stehen beide Arten auf einer Liste:
--   * Beutel: wie bisher per Scan, erledigt sobald das Soll erreicht ist (status «erreicht» aus packliste).
--   * Ohne Etikett: von Hand abhaken, wahlweise in eine offene Kiste oder Kühlbox des Services.
-- Gruppiert wird nach Lagerung (0–2 °C, TK, Economat), wie die Regale im Laden.
--
-- Entscheid Dominik (02.12.2026): Alle Positionen ohne Etikett zählen zum Fortschritt, auch «nur vor Ort» und «Status offen»
-- (wie beim Einkaufen: was auf der Liste steht, muss mit). Das steht nur in der Spalte packliste_position.zaehlt.
-- Eine IFCO-Kiste bleibt sortenrein für Beutel; eine abgehakte Position darf trotzdem hinein, mit gelbem Hinweis.
--
--  1. Tabelle packliste_abgehakt
--  2. Funktionen position_abhaken, position_zuruecknehmen
--  3. Views packliste_position, packliste_fortschritt

-- 1. Abgehakte Positionen ohne Etikett ----------------------------------------------------------------------------
create table public.packliste_abgehakt (
  id            uuid primary key default gen_random_uuid(),
  service_id    uuid not null references public.service(id) on delete cascade,
  komponente_id uuid not null references public.komponente(id) on delete cascade,
  einheit       text not null,
  kiste_id      uuid references public.kiste(id) on delete set null,
  abgehakt_am   timestamptz not null default now(),
  abgehakt_von  uuid references auth.users(id) on delete set null,
  unique (service_id, komponente_id, einheit)
);
comment on table public.packliste_abgehakt is 'Packliste: Position ohne Etikett (Zukauf, nur vor Ort, offen) beim Packen abgehakt, optional mit Kiste. Wird nur von position_abhaken und position_zuruecknehmen geschrieben.';
comment on column public.packliste_abgehakt.kiste_id is 'Kiste oder Kühlbox des Services, in die die Position gepackt wurde. Leer: abgehakt ohne Kiste (z.B. eigener Karton).';
create index on public.packliste_abgehakt (komponente_id);
create index on public.packliste_abgehakt (kiste_id);
create index on public.packliste_abgehakt (abgehakt_von);

alter table public.packliste_abgehakt enable row level security;
create policy lesen on public.packliste_abgehakt for select to authenticated using (true);
revoke all on public.packliste_abgehakt from anon;
revoke insert, update, delete, truncate on public.packliste_abgehakt from authenticated;

-- 2. Abhaken und zurücknehmen -------------------------------------------------------------------------------------
-- Antwort wie bei den Scan-Funktionen: ergebnis, farbe (gruen, gelb, rot), meldung, hinweise. Abgelehntes kommt als Antwort,
-- nicht als Fehler. Nochmals abhaken ändert nur die Kiste.
create function public.position_abhaken(p_service uuid, p_komponente uuid, p_einheit text, p_kiste text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_kiste kiste%rowtype;
  v_art text;
  v_titel text;
  v_hinweise jsonb := '[]'::jsonb;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;

  select o.komponente into v_name from packliste_ohne_etikett o
  where o.service_id = p_service and o.komponente_id = p_komponente and o.einheit = p_einheit;
  if not found then
    return jsonb_build_object('ergebnis', 'nicht_auf_liste', 'farbe', 'rot', 'abgehakt', false,
                              'meldung', 'Diese Position steht nicht auf der Packliste dieses Services.');
  end if;

  if nullif(btrim(p_kiste), '') is not null then
    select * into v_kiste from kiste k where k.code = upper(btrim(p_kiste));
    if not found then
      return jsonb_build_object('ergebnis', 'unbekannt', 'farbe', 'rot', 'abgehakt', false, 'meldung', 'Unbekannte Kiste.');
    end if;
    select g.art into v_art from gebinde g where g.id = v_kiste.gebinde_id;
    v_titel := case when v_art = 'kuehlbox' then 'Kühlbox ' else 'Kiste ' end || v_kiste.laufnummer;
    if v_kiste.service_id <> p_service then
      return jsonb_build_object('ergebnis', 'anderes_spiel', 'farbe', 'rot', 'abgehakt', false,
                                'meldung', 'Kiste ' || v_kiste.code || ' gehört nicht zu diesem Service.');
    end if;
    if v_kiste.zustand <> 'offen' then
      return jsonb_build_object('ergebnis', 'kiste_nicht_offen', 'farbe', 'rot', 'abgehakt', false,
                                'meldung', v_titel || ' ist nicht mehr offen: abhaken geht nur in offene Kisten.');
    end if;
    if v_kiste.produkt_id is not null then
      v_hinweise := v_hinweise || jsonb_build_object('code', 'ifco_mit_produkt',
        'text', v_titel || ' enthält schon Beutel von ' || (select p.name from produkt p where p.id = v_kiste.produkt_id) || '.');
    end if;
  end if;

  insert into packliste_abgehakt (service_id, komponente_id, einheit, kiste_id, abgehakt_von)
  values (p_service, p_komponente, p_einheit, v_kiste.id, auth.uid())
  on conflict (service_id, komponente_id, einheit)
  do update set kiste_id = excluded.kiste_id, abgehakt_am = now(), abgehakt_von = excluded.abgehakt_von;

  return jsonb_build_object('ergebnis', 'abgehakt', 'farbe', case when jsonb_array_length(v_hinweise) > 0 then 'gelb' else 'gruen' end,
                            'abgehakt', true, 'hinweise', v_hinweise,
                            'meldung', v_name || ' abgehakt' || coalesce(', in ' || v_titel, '') || '.');
end
$$;
comment on function public.position_abhaken(uuid, uuid, text, text) is 'Packliste: Position ohne Etikett abhaken, optional in eine offene Kiste oder Kühlbox des Services (Kistencode).';
revoke execute on function public.position_abhaken(uuid, uuid, text, text) from public, anon;
grant execute on function public.position_abhaken(uuid, uuid, text, text) to authenticated;

create function public.position_zuruecknehmen(p_service uuid, p_komponente uuid, p_einheit text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kiste uuid;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select a.kiste_id into v_kiste from packliste_abgehakt a
  where a.service_id = p_service and a.komponente_id = p_komponente and a.einheit = p_einheit;
  if not found then
    return jsonb_build_object('ergebnis', 'nicht_abgehakt', 'farbe', 'gelb', 'abgehakt', false, 'meldung', 'War nicht abgehakt.');
  end if;
  if v_kiste is not null and exists (select 1 from kiste k where k.id = v_kiste and k.zustand <> 'offen') then
    return jsonb_build_object('ergebnis', 'kiste_nicht_offen', 'farbe', 'rot', 'abgehakt', true,
                              'meldung', 'Die Kiste ist schon verladen: zurücknehmen geht nur, solange sie offen ist.');
  end if;
  delete from packliste_abgehakt a where a.service_id = p_service and a.komponente_id = p_komponente and a.einheit = p_einheit;
  return jsonb_build_object('ergebnis', 'zurueckgenommen', 'farbe', 'gruen', 'abgehakt', false, 'meldung', 'Abhaken zurückgenommen.');
end
$$;
comment on function public.position_zuruecknehmen(uuid, uuid, text) is 'Packliste: Abhaken einer Position ohne Etikett zurücknehmen, solange ihre Kiste offen ist.';
revoke execute on function public.position_zuruecknehmen(uuid, uuid, text) from public, anon;
grant execute on function public.position_zuruecknehmen(uuid, uuid, text) to authenticated;

-- 3. Packliste als Einkaufsliste ----------------------------------------------------------------------------------
-- Eine Zeile pro Position eines Services: art 'beutel' (aus packliste, per Scan) oder 'abhaken' (aus packliste_ohne_etikett).
-- position: stabiler Schlüssel für die App. abteilung: Lagerung als Regal. im Lager: Beutel des Produkts im Lager, deren
-- Verbrauchsdatum nicht vor dem Service-Datum liegt (sonst lehnt beutel_einpacken sie ab).
create view public.packliste_position with (security_invoker = true) as
with lagerung as (
  select k.produkt_id,
         min(case when k.lager_0_2 then 1 when k.lager_tk then 2 when k.lager_trocken then 3 else 9 end) as sortierung
  from komponente k where k.produkt_id is not null
  group by k.produkt_id
), beutel as (
  select p.service_id, p.anlass_id, p.produkt_id, p.produkt_code, p.produkt, p.einheit, p.soll, p.ist, p.beutel, p.kisten, p.status,
         p.zu_klaeren, p.herleitung, p.datum,
         coalesce(l.sortierung, 9) as sortierung,
         (select string_agg(case when g.art = 'kuehlbox' then 'Kühlbox ' else 'Kiste ' end || ki.laufnummer, ', ' order by ki.laufnummer)
          from kiste ki left join gebinde g on g.id = ki.gebinde_id
          where ki.service_id = p.service_id and ki.zustand <> 'aufgeloest'
            and exists (select 1 from lagereinheit e join charge c on c.id = e.charge_id
                        where e.kiste_id = ki.id and e.zustand in ('in_kiste', 'verbraucht') and c.produkt_id = p.produkt_id and e.einheit = p.einheit)) as kisten_text,
         -- Aus lager_einheit, damit ein eigenes Verbrauchsdatum des Beutels (z.B. nach dem Rückschub) mitzählt.
         (select count(*)::int from lager_einheit e
          where e.zustand = 'im_lager' and e.produkt_id = p.produkt_id and e.einheit = p.einheit
            and e.verbrauchen_bis >= coalesce(p.datum, (now() at time zone 'Europe/Zurich')::date)) as lager_beutel,
         (select sum(e.menge) from lager_einheit e
          where e.zustand = 'im_lager' and e.produkt_id = p.produkt_id and e.einheit = p.einheit
            and e.verbrauchen_bis >= coalesce(p.datum, (now() at time zone 'Europe/Zurich')::date)) as lager_menge
  from packliste p
  left join lagerung l on l.produkt_id = p.produkt_id
), abhaken as (
  select o.service_id, sv.anlass_id, o.komponente_id, k.produkt_id, o.komponente, o.einheit, o.menge, o.grund,
         case when k.lager_0_2 then 1 when k.lager_tk then 2 when k.lager_trocken then 3 else 9 end as sortierung,
         a.id is not null as erledigt, a.abgehakt_am, ki.code as kiste_code,
         case when ki.id is not null then case when g.art = 'kuehlbox' then 'Kühlbox ' else 'Kiste ' end || ki.laufnummer end as kisten_text
  from packliste_ohne_etikett o
  join service sv on sv.id = o.service_id
  join komponente k on k.id = o.komponente_id
  left join packliste_abgehakt a on a.service_id = o.service_id and a.komponente_id = o.komponente_id and a.einheit = o.einheit
  left join kiste ki on ki.id = a.kiste_id
  left join gebinde g on g.id = ki.gebinde_id
)
select 'b:' || b.produkt_id || ':' || b.einheit as position, 'beutel' as art,
       b.service_id, b.anlass_id, b.produkt_id, null::uuid as komponente_id,
       b.produkt as name, b.produkt_code as code, b.einheit, b.soll, b.ist, b.beutel, b.zu_klaeren,
       b.status, null::text as grund,
       b.status = 'erreicht' as erledigt,
       b.status <> 'zusaetzlich' as zaehlt,
       case when b.soll > 0 then least(100, round(100 * b.ist / b.soll))::int when b.status = 'erreicht' then 100 else 0 end as prozent,
       b.sortierung as abteilung_sortierung,
       case b.sortierung when 1 then '0–2 °C' when 2 then 'TK −18 °C' when 3 then 'Economat' else 'Ohne Lagerung' end as abteilung,
       b.kisten_text, null::text as kiste_code, null::timestamptz as abgehakt_am,
       coalesce(b.lager_beutel, 0) as lager_beutel, b.lager_menge,
       concat_ws('; ', b.herleitung,
                 'im Lager ' || coalesce(b.lager_beutel, 0) || ' Beutel' || coalesce(' (' || trim_scale(round(b.lager_menge, 3))::text || ' ' || b.einheit || ')', '')
                 || ' mit Verbrauchsdatum ab ' || coalesce(to_char(b.datum, 'DD.MM.YYYY'), 'heute')) as herleitung
from beutel b
union all
select 'a:' || a.komponente_id || ':' || a.einheit, 'abhaken',
       a.service_id, a.anlass_id, a.produkt_id, a.komponente_id,
       a.komponente, null::text, a.einheit, a.menge, case when a.erledigt then a.menge else 0 end, 0, 0,
       case when a.erledigt then 'erreicht' else 'offen' end, a.grund,
       a.erledigt,
       true,
       case when a.erledigt then 100 else 0 end,
       a.sortierung,
       case a.sortierung when 1 then '0–2 °C' when 2 then 'TK −18 °C' when 3 then 'Economat' else 'Ohne Lagerung' end,
       a.kisten_text, a.kiste_code, a.abgehakt_am,
       0, null::numeric,
       concat_ws('; ',
         'Menge ' || coalesce(trim_scale(a.menge)::text, '[Menge]') || ' ' || a.einheit || ' aus dem Bedarf des Services',
         'ohne Etikett (' || a.grund || '): von Hand abhaken',
         case when a.erledigt then 'abgehakt ' || to_char(a.abgehakt_am at time zone 'Europe/Zurich', 'DD.MM.YYYY HH24:MI') || coalesce(', in ' || a.kisten_text, '') end)
from abhaken a;

comment on view public.packliste_position is 'Packliste als Einkaufsliste: jede Position eines Services. art beutel (per Scan, erledigt bei erreichtem Soll) oder abhaken (ohne Etikett, von Hand). zaehlt: zählt zum Fortschritt (Entscheid Dominik 02.12.2026: alle ausser «zusätzlich»). abteilung: Lagerung.';

-- Fortschritt pro Service: Positionen, die zählen, und davon erledigte.
create view public.packliste_fortschritt with (security_invoker = true) as
select sv.id as service_id, sv.anlass_id, a.name as anlass, a.produktion, sv.name as service, sv.datum, sv.reihenfolge,
       count(p.position) filter (where p.zaehlt)::int as positionen,
       count(p.position) filter (where p.zaehlt and p.erledigt)::int as erledigt,
       count(p.position) filter (where p.zaehlt and p.art = 'beutel')::int as beutel_positionen,
       count(p.position) filter (where p.zaehlt and p.art = 'beutel' and p.erledigt)::int as beutel_erledigt,
       count(p.position) filter (where p.zaehlt and p.art = 'abhaken')::int as abhaken_positionen,
       count(p.position) filter (where p.zaehlt and p.art = 'abhaken' and p.erledigt)::int as abhaken_erledigt,
       case when count(p.position) filter (where p.zaehlt) > 0
            then round(100.0 * count(p.position) filter (where p.zaehlt and p.erledigt) / count(p.position) filter (where p.zaehlt))::int end as prozent,
       count(p.position) filter (where p.zaehlt and p.erledigt) || ' von ' || count(p.position) filter (where p.zaehlt) || ' Positionen erledigt: '
         || count(p.position) filter (where p.zaehlt and p.art = 'beutel' and p.erledigt) || ' von ' || count(p.position) filter (where p.zaehlt and p.art = 'beutel')
         || ' mit Etikett (Soll erreicht), '
         || count(p.position) filter (where p.zaehlt and p.art = 'abhaken' and p.erledigt) || ' von ' || count(p.position) filter (where p.zaehlt and p.art = 'abhaken')
         || ' ohne Etikett (abgehakt)' as herleitung
from service sv
join anlass a on a.id = sv.anlass_id
left join packliste_position p on p.service_id = sv.id
where a.status <> 'offerte'
group by sv.id, a.id;

comment on view public.packliste_fortschritt is 'Packliste: Fortschritt pro Service (Positionen, die zählen, und davon erledigte), für die Auswahl in der Scan-App.';

grant select on public.packliste_position, public.packliste_fortschritt to authenticated;
