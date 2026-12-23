-- Produktion geht immer ans Lager (Wunsch Dominik 23.12.2026): «Sämtliche Produkte werden nicht direkt auf einen Anlass
-- geplant und gebucht, sondern gehen immer an Lager.» Der Bedarf kommt weiterhin aus den Anlässen.
--
-- Die App legt beim Einplanen und Verschieben neu eine Lagerproduktion an (Tabelle lagerproduktion) statt eines Termins
-- pro Welle oder Anlass (produktion_termin). Bestehende Termine, Häkchen und Beutel bleiben, wie sie sind.
-- Damit die Listen dazu passen:
--
--  1. vorausplanung, vorausplanung_produkt: eine abgehakte Lagerproduktion ohne Beutel zählt 7 Tage lang als Bestand
--     (Annahme; gleiche Frist wie die Erinnerung «Etiketten» auf Heute). Sonst stünde der Bedarf zwischen Abhaken und
--     Etikettieren wieder als offen da und würde doppelt produziert.
--  2. lager_deckung(p_heute): pro Bedarf, ob er aus dem Lager oder durch offene Lagerproduktion gedeckt ist. Geplante
--     Mengen gehen wie der Bestand an den zeitlich ersten Bedarf (Regel Dominik 16.12.2026).
--  3. bedarf_zeilen(p_heute), View bedarf_zeilen_heute: dasselbe pro Zeile des Küchenpasses (Welle oder Kleinanlass).
--  4. einplanen_vorschlag(...): Menge für den Dialog «Einplanen».
--  5. kontrolle_produktion: Lagerproduktion zählt nach Menge. Bisher galt mit einer einzigen Lagerproduktion jeder
--     Bedarf des Produkts als eingeplant, egal wie viel; das hätte ab jetzt Fehlmengen verdeckt.
--  6. tagesliste, einkauf_tag: Zeilen von Wellen und Kleinanlässen, die gedeckt sind, fallen weg (sonst doppelt).
--     tagesliste erinnert auch bei Lagerproduktion an fehlende Etiketten; Summen auf Heute zählen sie mit.
--  7. anlass_produktionsstand: gedeckt = «lager», eingeplant_am kennt die Lagerproduktion.
--  8. beutel_einpacken: der Hinweis auf ältere Beutel (FIFO) gilt für alle Beutel im Lager, auch wenn sie für einen
--     anderen Anlass produziert wurden. Die Herkunft auf der Charge ist nur noch Nachweis, keine Reservation.

-- 0. Tempo --------------------------------------------------------------------------------------------------------------
-- bedarf_service_welle rechnete den Wellenplan für jede Zeile neu (rund 0.12 s, mehrmals pro Aufruf von Heute). Einmal
-- gerechnet reicht; gleiche Werte. Das gleicht den Aufwand der neuen Abfragen unten aus.
do $do$
declare
  d text := pg_get_viewdef('public.bedarf_service_welle'::regclass, true);
  neu text;
begin
  neu := replace(d, ' termine AS (', ' termine AS MATERIALIZED (');
  if neu = d then raise exception 'bedarf_service_welle: Stelle «termine» nicht gefunden'; end if;
  execute 'create or replace view public.bedarf_service_welle with (security_invoker = true) as ' || neu;
end
$do$;

-- 1. Vorausplanung ------------------------------------------------------------------------------------------------------
do $do$
declare
  d text := pg_get_functiondef('public.vorausplanung(date)'::regprocedure);
  neu text;
begin
  neu := replace(d, $a$coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis, sum(e.menge) as menge
  from lagereinheit e
  join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= p_heute
  group by 1, 2, 3
)$a$, $a$coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as verbrauchen_bis, sum(e.menge) as menge, false as ohne_etikett
  from lagereinheit e
  join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= p_heute
  group by 1, 2, 3
  union all
  select o.produkt_id, o.gruppe, o.verbrauchen_bis, o.menge, true from lagerproduktion_ohne_etikett(p_heute) o
)$a$);
  if neu = d then raise exception 'vorausplanung: Stelle «lager» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$ and n.gruppe = 'kg|l') as kg_l
  from netto n$a$, $a$ and n.gruppe = 'kg|l') as kg_l,
         exists (select 1 from lager l where l.ohne_etikett and l.produkt_id = n.produkt_id and l.gruppe = n.gruppe
                   and l.verbrauchen_bis >= n.datum) as mit_ohne_etikett
  from netto n$a$);
  if neu = d then raise exception 'vorausplanung: Stelle «reihenfolge» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$         case when f.kg_l then '1 l = 1 kg angenommen' end,$a$,
    $a$         case when f.mit_ohne_etikett then 'abgehakte Lagerproduktion ohne Etikett zählt mit (Annahme: 7 Tage lang)' end,
         case when f.kg_l then '1 l = 1 kg angenommen' end,$a$);
  if neu = d then raise exception 'vorausplanung: Stelle «herleitung» nicht gefunden'; end if;

  -- Die Hilfsfunktion zuerst, weil vorausplanung sie aufruft.
  execute $f$
create function public.lagerproduktion_ohne_etikett(p_heute date)
returns table (produkt_id uuid, gruppe text, verbrauchen_bis date, menge numeric)
language sql
stable
security invoker
set search_path = public
as $$
  select k.produkt_id, case when l.einheit in ('kg', 'l') then 'kg|l' else l.einheit end,
         l.produziert_am + z.haltbarkeit_tage, sum(l.menge)
  from lagerproduktion l
  join komponente k on k.id = l.komponente_id
  join komponente_zuteilung z on z.id = l.komponente_id
  where l.erledigt_am is not null and l.produziert_am between p_heute - 7 and p_heute and k.produkt_id is not null
    and l.produziert_am + z.haltbarkeit_tage >= p_heute
    and not exists (select 1 from lagereinheit e where e.lagerproduktion_id = l.id)
  group by 1, 2, 3
$$;
$f$;
  execute neu;

  d := pg_get_functiondef('public.vorausplanung_produkt(date)'::regprocedure);
  neu := replace(d, $a$lager as materialized (
  select c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe, sum(e.menge) as menge
  from lagereinheit e
  join charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= p_heute
  group by 1, 2
)$a$, $a$lager as materialized (
  select x.produkt_id, x.gruppe, sum(x.menge) as menge
  from (select c.produkt_id, (case when e.einheit in ('kg', 'l') then 'kg|l' else e.einheit end) as gruppe, e.menge
        from lagereinheit e
        join charge c on c.id = e.charge_id
        where e.zustand = 'im_lager' and coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) >= p_heute
        union all
        select o.produkt_id, o.gruppe, o.menge from lagerproduktion_ohne_etikett(p_heute) o) x
  group by 1, 2
)$a$);
  if neu = d then raise exception 'vorausplanung_produkt: Stelle «lager» nicht gefunden'; end if;
  execute neu;
end
$do$;
comment on function public.lagerproduktion_ohne_etikett(date) is 'Abgehakte Lagerproduktion der letzten 7 Tage, zu der es noch keine Beutel gibt: zählt in der Vorausplanung als Bestand (Annahme).';
revoke execute on function public.lagerproduktion_ohne_etikett(date) from public, anon;
grant execute on function public.lagerproduktion_ohne_etikett(date) to authenticated;

-- 2. Deckung pro Bedarf ---------------------------------------------------------------------------------------------------
-- Schleife statt Fensterfunktion, weil jede geplante Menge ein eigenes Zeitfenster hat (Produktionstag bis haltbar bis):
-- der erste Bedarf nimmt zuerst, aus der zuerst produzierten Menge, die an seinem Tag noch haltbar ist.
create function public.lager_deckung(p_heute date)
returns table (
  produkt_id uuid, gruppe text, einheit text, anlass_id uuid, service_id uuid, datum date, zustand text,
  menge_fehlt numeric,      -- fehlt nach dem Lager
  eigener_termin boolean,   -- alter Termin direkt auf diese Welle bzw. diesen Anlass: gilt als eingeplant, nimmt nichts
  menge_geplant numeric,    -- davon durch offene Lagerproduktion gedeckt
  menge_offen numeric,      -- noch nicht eingeplant
  geplant_am date,          -- Tag, an dem die geplante Menge reicht; leer = nicht gedeckt
  menge_vorschlag numeric   -- noch nicht Eingeplantes bis und mit diesem Bedarf, soweit eine Produktion für ihn es abdecken kann; leer = frisch
)
language plpgsql
stable
security invoker
set search_path = public
as $$
#variable_conflict use_column
declare
  r record;
  l_produkt uuid[]; l_gruppe text[]; l_tag date[]; l_bis date[]; l_rest numeric[];
  b_datum date[]; b_offen numeric[];   -- offene Bedarfe des laufenden Produkts
  v_produkt uuid; v_gruppe text;
  v_nimmt numeric; v_offen numeric; v_am date; v_vorschlag numeric;
begin
  -- Eine offene Lagerproduktion von früher steht noch auf Heute: zählt als heute.
  select array_agg(x.produkt_id order by x.tag, x.id), array_agg(x.gruppe order by x.tag, x.id), array_agg(x.tag order by x.tag, x.id),
         array_agg(x.tag + coalesce(x.haltbarkeit_tage, 3650) order by x.tag, x.id), array_agg(x.menge order by x.tag, x.id)
    into l_produkt, l_gruppe, l_tag, l_bis, l_rest
  from (select k.produkt_id, case when l.einheit in ('kg', 'l') then 'kg|l' else l.einheit end as gruppe,
               greatest(l.tag, p_heute) as tag, z.haltbarkeit_tage, l.menge, l.id
        from lagerproduktion l
        join komponente k on k.id = l.komponente_id
        join komponente_zuteilung z on z.id = l.komponente_id
        where l.erledigt_am is null and k.produkt_id is not null) x;

  for r in
    with t as materialized (
      select distinct k.produkt_id, pt.anlass_id, null::uuid as service_id
      from produktion_termin pt join komponente k on k.id = pt.komponente_id
      where pt.erledigt_am is null and pt.tag >= p_heute and pt.anlass_id is not null
      union
      select k.produkt_id, null::uuid, w.service_id
      from produktion_termin pt
      join komponente k on k.id = pt.komponente_id
      join bedarf_service_welle w on w.saison_id = pt.saison_id and w.welle_nr = pt.welle_nr and w.komponente_id = pt.komponente_id
      where pt.erledigt_am is null and pt.tag >= p_heute and pt.anlass_id is null
        -- Nur für Tempo: die Welle nur für Komponenten mit offenem Termin rechnen
        and w.komponente_id = any (array(select x.komponente_id from produktion_termin x where x.erledigt_am is null and x.tag >= p_heute and x.anlass_id is null))
    )
    select v.produkt_id, v.gruppe, v.einheit, v.anlass_id, v.service_id, v.datum, v.zustand, v.menge_fehlt, v.fruehestens, v.frisch,
           exists (select 1 from t where t.produkt_id = v.produkt_id and (t.service_id = v.service_id or (v.service_id is null and t.anlass_id = v.anlass_id))) as eigen
    from vorausplanung(p_heute) v
    order by v.produkt_id, v.gruppe, v.datum, (v.service_id is not null), v.anlass_id, v.service_id
  loop
    if r.produkt_id is distinct from v_produkt or r.gruppe is distinct from v_gruppe then
      v_produkt := r.produkt_id; v_gruppe := r.gruppe; b_datum := '{}'; b_offen := '{}';
    end if;
    v_offen := 0; v_am := null; v_vorschlag := 0;
    if r.frisch then
      -- Für diesen Anlass bewusst frisch (anlass_quelle): kommt nie aus dem Lager, also auch nicht aus der Lagerproduktion.
      v_vorschlag := null;
      if not r.eigen then v_offen := coalesce(r.menge_fehlt, 0); end if;
    elsif not r.eigen and r.zustand in ('jetzt', 'spaeter', 'ohne_haltbarkeit') and r.menge_fehlt > 0 then
      v_offen := r.menge_fehlt;
      for i in 1 .. coalesce(array_length(l_produkt, 1), 0) loop
        exit when v_offen <= 0;
        if l_produkt[i] = r.produkt_id and l_gruppe[i] = r.gruppe and l_rest[i] > 0 and l_tag[i] <= r.datum and l_bis[i] >= r.datum then
          v_nimmt := least(l_rest[i], v_offen);
          l_rest[i] := l_rest[i] - v_nimmt;
          v_offen := v_offen - v_nimmt;
          v_am := l_tag[i];
        end if;
      end loop;
      -- 2 % Toleranz (Annahme): 38 statt 38.25 kg geplant ist nicht «zu wenig».
      if v_offen > r.menge_fehlt * 0.02 then v_am := null; end if;
      b_datum := b_datum || r.datum; b_offen := b_offen || v_offen;
      for i in reverse array_length(b_datum, 1) .. 1 loop
        exit when r.fruehestens is not null and b_datum[i] < r.fruehestens;
        v_vorschlag := v_vorschlag + b_offen[i];
      end loop;
    end if;
    produkt_id := r.produkt_id; gruppe := r.gruppe; einheit := r.einheit; anlass_id := r.anlass_id; service_id := r.service_id;
    datum := r.datum; zustand := r.zustand; menge_fehlt := r.menge_fehlt; eigener_termin := r.eigen;
    menge_geplant := case when r.eigen then 0 else greatest(coalesce(r.menge_fehlt, 0) - v_offen, 0) end;
    menge_offen := v_offen; geplant_am := v_am; menge_vorschlag := v_vorschlag;
    return next;
  end loop;
end
$$;
comment on function public.lager_deckung(date) is 'Pro Bedarf (Service eines Wellen-Anlasses oder Kleinanlass): fehlt nach dem Lager noch etwas, und deckt die offene Lagerproduktion es? Erstes Event zuerst, 2 % Toleranz.';
revoke execute on function public.lager_deckung(date) from public, anon;
grant execute on function public.lager_deckung(date) to authenticated;

-- 3. Deckung pro Zeile des Küchenpasses ---------------------------------------------------------------------------------------
-- p_nur_gedeckt: nur Produkte, bei denen mindestens ein Bedarf gedeckt ist (für Heute und Einkauf, schneller).
create function public.bedarf_zeilen(p_heute date, p_nur_gedeckt boolean default false)
returns table (
  saison_id uuid, welle_nr integer, anlass_id uuid, komponente_id uuid, einheit text,
  deckung text,             -- lager | eingeplant | leer = noch zu produzieren
  eingeplant_am date, menge_fehlt numeric, menge_vorschlag numeric, eigener_termin boolean, herleitung text
)
language sql
stable
security invoker
set search_path = public
as $$
with d as materialized (
  select * from lager_deckung(p_heute)
), z as (
  select w.saison_id, w.welle_nr, null::uuid as anlass_id, w.komponente_id, d.einheit, d.gruppe, d.datum, d.zustand, d.menge_fehlt, d.eigener_termin, d.menge_offen, d.menge_vorschlag, d.geplant_am
  from bedarf_service_welle w
  join komponente k on k.id = w.komponente_id
  join d on d.service_id = w.service_id and d.produkt_id = k.produkt_id
        and d.gruppe = case when w.einheit_total in ('kg', 'l') then 'kg|l' else w.einheit_total end
  where w.welle_nr is not null
    and w.komponente_id = any (array(
      select kk.id from komponente kk
      where kk.produkt_id in (select x.produkt_id from d x where not p_nur_gedeckt or x.zustand = 'gedeckt' or x.geplant_am is not null)))
  union all
  select null::uuid, null::integer, p.anlass_id, p.komponente_id, d.einheit, d.gruppe, d.datum, d.zustand, d.menge_fehlt, d.eigener_termin, d.menge_offen, d.menge_vorschlag, d.geplant_am
  from (select distinct pl.anlass_id, pl.komponente_id, pl.einheit_total from produktionsliste_anlass pl) p
  join komponente k on k.id = p.komponente_id
  join d on d.service_id is null and d.anlass_id = p.anlass_id and d.produkt_id = k.produkt_id
        and d.gruppe = case when p.einheit_total in ('kg', 'l') then 'kg|l' else p.einheit_total end
), g as (
  select z.saison_id, z.welle_nr, z.anlass_id, z.komponente_id, min(z.einheit) as einheit,
         count(distinct z.gruppe) as gruppen,
         bool_and(z.zustand = 'gedeckt') as gedeckt,
         bool_and(z.zustand = 'gedeckt' or z.geplant_am is not null) as geplant,
         bool_or(z.zustand = 'ohne_menge') as ohne_menge,
         bool_or(z.menge_vorschlag is null) as frisch,
         bool_or(z.eigener_termin) as eigen,
         max(z.geplant_am) as geplant_am,
         sum(z.menge_fehlt) as fehlt,
         sum(z.menge_offen) as offen,
         greatest(max(z.menge_vorschlag), sum(z.menge_offen)) as vorschlag,
         max(z.datum) filter (where z.menge_offen > 0) as bis_datum
  from z
  group by z.saison_id, z.welle_nr, z.anlass_id, z.komponente_id
)
select g.saison_id, g.welle_nr, g.anlass_id, g.komponente_id, g.einheit,
       case when g.gedeckt then 'lager' when g.geplant then 'eingeplant' end,
       g.geplant_am, round(g.fehlt, 3),
       case when g.gruppen = 1 and not g.ohne_menge and not g.frisch then round(coalesce(g.vorschlag, 0), 3) end,
       g.eigen,
       case when g.gedeckt then 'ganz aus dem Lager gedeckt'
            when g.geplant then 'gedeckt durch Lagerproduktion bis ' || to_char(g.geplant_am, 'DD.MM.YYYY') || ' (erstes Event zuerst)'
            when g.ohne_menge then 'Menge pro Gast fehlt: [Menge]'
            when g.frisch then 'für diesen Anlass frisch produziert, nicht aus dem Lager'
            when g.offen = 0 then 'schon eingeplant'
            else 'fehlt für diese Zeile ' || trim_scale(round(g.fehlt, 3)) || ' ' || g.einheit
                 || case when g.offen < g.fehlt then ', davon noch nicht eingeplant ' || trim_scale(round(g.offen, 3)) || ' ' || g.einheit else '' end
                 || case when g.vorschlag > g.offen then '; Vorschlag ' || trim_scale(round(g.vorschlag, 3)) || ' ' || g.einheit
                      || ' = mit den früheren Bedarfen, die auch noch fehlen (bis ' || to_char(g.bis_datum, 'DD.MM.YYYY') || ', das Lager geht an den ersten Bedarf zuerst)' else '' end
       end
from g
$$;
comment on function public.bedarf_zeilen(date, boolean) is 'Zeilen des Küchenpasses (Welle oder Kleinanlass) mit Deckung aus Lager und Lagerproduktion. Zeilen ohne Systemzuteilung oder ohne Produkt fehlen.';
revoke execute on function public.bedarf_zeilen(date, boolean) from public, anon;
grant execute on function public.bedarf_zeilen(date, boolean) to authenticated;

create view public.bedarf_zeilen_heute
with (security_invoker = true)
as
select * from public.bedarf_zeilen((now() at time zone 'Europe/Zurich')::date);
comment on view public.bedarf_zeilen_heute is 'bedarf_zeilen mit dem heutigen Tag (Zürich), für den Küchenpass.';
revoke all on public.bedarf_zeilen_heute from anon;
grant select on public.bedarf_zeilen_heute to authenticated;

-- 4. Vorschlag für «Einplanen» ---------------------------------------------------------------------------------------------
-- Keine Zeile = die Menge lässt sich nicht rechnen (keine Systemzuteilung, kein Produkt, vorbei), oder der Anlass will
-- die Komponente frisch: die App plant dann
-- wie bisher einen Termin auf die Zeile, sonst bliebe sie auf Heute doppelt stehen.
create function public.einplanen_vorschlag(p_komponente uuid, p_saison uuid default null, p_welle integer default null, p_anlass uuid default null)
returns table (menge numeric, menge_fehlt numeric, einheit text, deckung text, eingeplant_am date, eigener_termin boolean, herleitung text)
language sql
stable
security invoker
set search_path = public
as $$
  select z.menge_vorschlag, z.menge_fehlt, z.einheit, z.deckung, z.eingeplant_am, z.eigener_termin, z.herleitung
  from bedarf_zeilen((now() at time zone 'Europe/Zurich')::date) z
  where z.komponente_id = p_komponente and z.menge_vorschlag is not null
    and ((p_anlass is not null and z.anlass_id = p_anlass)
         or (p_anlass is null and z.saison_id = p_saison and z.welle_nr = p_welle))
$$;
comment on function public.einplanen_vorschlag(uuid, uuid, integer, uuid) is 'Vorgeschlagene Menge ans Lager für eine Zeile (Welle oder Kleinanlass): was bis und mit diesem Bedarf fehlt, minus schon Geplantes.';
revoke execute on function public.einplanen_vorschlag(uuid, uuid, integer, uuid) from public, anon;
grant execute on function public.einplanen_vorschlag(uuid, uuid, integer, uuid) to authenticated;

-- 5.–8. Ergänzungen an bestehenden Funktionen und Views ----------------------------------------------------------------------
do $do$
declare
  d text;
  neu text;
begin
  -- 5. Kontrolle: Lagerproduktion nach Menge statt pauschal
  d := pg_get_functiondef('public.kontrolle_produktion(date,integer)'::regprocedure);
  neu := replace(d, $a$  union all
  select k.produkt_id, l.tag, null::uuid, null::uuid, true
  from lagerproduktion l join komponente k on k.id = l.komponente_id
  where l.erledigt_am is null and l.tag >= p_heute and k.produkt_id is not null
$a$, $a$  union all
  select ld.produkt_id, ld.geplant_am, ld.anlass_id, ld.service_id, true
  from lager_deckung(p_heute) ld where ld.geplant_am is not null
$a$);
  if neu = d then raise exception 'kontrolle_produktion: Stelle «termin» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$(t.lager or t.anlass_id = b.anlass_id or t.service_id = b.service_id)$a$,
    $a$(case when t.lager then t.anlass_id = b.anlass_id and t.service_id is not distinct from b.service_id else t.anlass_id = b.anlass_id or t.service_id = b.service_id end)$a$);
  if neu = d then raise exception 'kontrolle_produktion: Stelle «prod» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, 'Lagerproduktion: zählt für jeden Bedarf des Produkts (das Lager geht an den ersten Anlass zuerst)',
                    'Lagerproduktion: zählt nach Menge, erstes Event zuerst (lager_deckung)');
  execute neu;

  -- 6a. Heute
  d := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  neu := replace(d, $a$t0 as (
$a$, $a$dk as materialized (
  -- Bedarf, den Lager oder offene Lagerproduktion decken: nicht nochmals als Produktion zeigen
  select saison_id, welle_nr, anlass_id, komponente_id from bedarf_zeilen((now() at time zone 'Europe/Zurich')::date, true) where deckung is not null
),
t0 as (
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «t0» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$  where c.welle_nr > 0
$a$, $a$  where c.welle_nr > 0
    and (c.erledigt_am is not null or not exists (select 1 from dk where dk.saison_id = c.saison_id and dk.welle_nr = c.welle_nr and dk.komponente_id = c.komponente_id))
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «saison» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$  where c.art in ('ok', 'offen')
$a$, $a$  where c.art in ('ok', 'offen')
    and (c.erledigt_am is not null or not exists (select 1 from dk where dk.anlass_id = c.anlass_id and dk.komponente_id = c.komponente_id))
$a$);
  if neu = d then raise exception 'tagesliste: Stelle «kleinanlass» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$    and c.produziert_am between t.tag - 7 and t.tag
),
termine as ($a$, $a$    and c.produziert_am between t.tag - 7 and t.tag
  union all
  select 'etiketten|lager|' || e.lagerproduktion_id,
         e.produkt, e.beutel, e.beutel_vorhanden, e.beutel_rest, null, null, e.komponente_id, null,
         lp.produziert_am, 'ans Lager'
  from lagerproduktion lp
  cross join t
  join etikett_vorschlag_lager e on e.lagerproduktion_id = lp.id
  where e.status = 'gerechnet' and e.beutel_vorhanden = 0 and e.beutel > 0 and lp.erledigt_am is not null
    and lp.produziert_am between t.tag - 7 and t.tag
),
termine as ($a$);
  if neu = d then raise exception 'tagesliste: Stelle «etiketten» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$case when e.anlass_id is not null then '/kueche/?ansicht=anlaesse' else '/kueche/' end$a$,
    $a$case when e.anlass_id is not null then '/kueche/?ansicht=anlaesse' when e.saison_id is null then '/kueche/?ansicht=lager' else '/kueche/' end$a$);
  if neu = d then raise exception 'tagesliste: Stelle «Link Etiketten» nicht gefunden'; end if;
  execute neu;

  -- 6b. Summen auf Heute: Lagerproduktion zählt mit ihrer Menge
  d := pg_get_functiondef('public.tagesliste_mit_summen(date)'::regprocedure);
  neu := replace(d, $a$      where v.einheiten = 1
$a$, $a$      where v.einheiten = 1
      union all
      select lp.menge, lp.einheit, null::numeric, false
      from lagerproduktion lp where z.abhaken = 'lagerproduktion' and z.schluessel = 'lagerproduktion|' || lp.id
$a$);
  if neu = d then raise exception 'tagesliste_mit_summen: Stelle nicht gefunden'; end if;
  execute neu;

  -- 6c. Einkauf morgen
  d := pg_get_functiondef('public.einkauf_tag(date)'::regprocedure);
  neu := replace(d, $a$roh as (
$a$, $a$dk as materialized (
  select saison_id, welle_nr, anlass_id, komponente_id from public.bedarf_zeilen((now() at time zone 'Europe/Zurich')::date, true) where deckung is not null
),
roh as (
$a$);
  if neu = d then raise exception 'einkauf_tag: Stelle «roh» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$                      and x.welle_nr = c.welle_nr and x.komponente_id = c.komponente_id)
$a$, $a$                      and x.welle_nr = c.welle_nr and x.komponente_id = c.komponente_id)
    and not exists (select 1 from dk where dk.saison_id = c.saison_id and dk.welle_nr = c.welle_nr and dk.komponente_id = c.komponente_id)
$a$);
  if neu = d then raise exception 'einkauf_tag: Stelle «welle» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$x.menge is null and x.anlass_id = c.anlass_id and x.komponente_id = c.komponente_id)
$a$, $a$x.menge is null and x.anlass_id = c.anlass_id and x.komponente_id = c.komponente_id)
    and not exists (select 1 from dk where dk.anlass_id = c.anlass_id and dk.komponente_id = c.komponente_id)
$a$);
  if neu = d then raise exception 'einkauf_tag: Stelle «kleinanlass» nicht gefunden'; end if;
  execute neu;

  -- 8. FIFO beim Packen über den ganzen Bestand
  d := pg_get_functiondef('public.beutel_einpacken(text,text,boolean,timestamp with time zone,boolean)'::regprocedure);
  neu := replace(d, $a$      and (c.anlass_id is null or c.anlass_id = v_service.anlass_id)
$a$, '');
  if neu = d then raise exception 'beutel_einpacken: Stelle «FIFO» nicht gefunden'; end if;
  execute neu;
end
$do$;

-- 7. Stand pro Anlass ---------------------------------------------------------------------------------------------------------
do $do$
declare
  d text := pg_get_viewdef('public.anlass_produktionsstand'::regclass, true);
  neu text;
begin
  neu := regexp_replace(d, '^\s*WITH anl AS \(', $a$ WITH dk AS MATERIALIZED (
         SELECT x.anlass_id, x.produkt_id,
            bool_and(x.zustand = 'gedeckt'::text) AS gedeckt,
            bool_and(x.zustand = 'gedeckt'::text OR x.geplant_am IS NOT NULL) AS geplant,
            max(x.geplant_am) AS geplant_am
           FROM lager_deckung((now() AT TIME ZONE 'Europe/Zurich'::text)::date) x
          GROUP BY x.anlass_id, x.produkt_id
        ), anl AS ($a$);
  if neu = d then raise exception 'anlass_produktionsstand: Anfang nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$            WHEN z.teil THEN 'teilweise'::text
$a$, $a$            WHEN dk.gedeckt AND z.art = 'ok'::text THEN 'lager'::text
            WHEN z.teil THEN 'teilweise'::text
$a$);
  if neu = d then raise exception 'anlass_produktionsstand: Stelle «stand» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$    z.eingeplant_am,
    k.produktion AS system$a$, $a$    COALESCE(z.eingeplant_am, CASE WHEN dk.geplant THEN dk.geplant_am END) AS eingeplant_am,
    k.produktion AS system$a$);
  if neu = d then raise exception 'anlass_produktionsstand: Stelle «eingeplant_am» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$LEFT JOIN komponente_zuteilung k ON k.id = z.komponente_id;$a$, $a$LEFT JOIN komponente_zuteilung k ON k.id = z.komponente_id
     LEFT JOIN komponente kp ON kp.id = z.komponente_id
     LEFT JOIN dk ON dk.anlass_id = z.anlass_id AND dk.produkt_id = kp.produkt_id;$a$);
  if neu = d then raise exception 'anlass_produktionsstand: Ende nicht gefunden'; end if;
  execute 'create or replace view public.anlass_produktionsstand with (security_invoker = true) as ' || neu;
end
$do$;
