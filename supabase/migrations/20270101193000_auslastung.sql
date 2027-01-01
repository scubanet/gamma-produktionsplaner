-- Auslastung der Produktion (Auftrag Dominik 01.01.2027): «Wir müssen sicherstellen, dass wir diese Mengen auch produzieren können. Aber
-- immer mit dem Hintergedanken, nicht wieder tonnenweise Foodwaste zu produzieren, und auch die Qualität muss sehr gut sein.»
-- «Unser limitierender Faktor in der Küche ist, wie bringen wir alle Lebensmittel schnell genug kalt, um HACCP einzuhalten.»
--   1. Kühlweg pro Produkt (Blastfreezer oder Hot-Fill in Eiswasser) und Leistung der Kühlgeräte
--   2. produktion_vorschlag: fehlende Mengen auf Tage verteilt, so frisch wie möglich, vorgezogen nur, wo der Tag sonst zu voll wäre
--   3. produktion_auslastung: Kühlen, Menge und Anzahl Produkte pro Tag gegen die Grenze
--   4. lager_frei: was an Lager liegt und kein bestätigter Anlass braucht, bevor es abläuft
--   5. rezept_pruefung: Rezepte der kommenden Anlässe, die noch Entwurf sind, fehlen oder nie produziert wurden

-- 1. Kühlen ------------------------------------------------------------------------------------------------------------------------
create table public.kuehlgeraet (
  code text primary key,
  name text not null,
  weg text not null check (weg in ('blast', 'eiswasser')),
  kg_kuehlen numeric check (kg_kuehlen > 0),
  min_kuehlen integer not null default 90 check (min_kuehlen > 0),
  kg_frosten numeric check (kg_frosten > 0),
  min_frosten integer not null default 90 check (min_frosten > 0),
  stunden_pro_tag numeric not null default 7.5 check (stunden_pro_tag > 0 and stunden_pro_tag <= 24),
  annahme boolean not null default true,
  herleitung text,
  reihenfolge integer not null default 0
);
comment on table public.kuehlgeraet is 'Womit heisse Ware in Hünenberg kalt wird. kühlen = heiss auf 5 °C, frosten = kalt auf gefroren. kg pro Durchgang, Minuten pro Durchgang, Betriebsstunden pro Tag. kg leer = [Menge]: dieser Weg begrenzt dann noch nichts.';
alter table public.kuehlgeraet enable row level security;
create policy lesen on public.kuehlgeraet for select to authenticated using (true);
create policy aendern on public.kuehlgeraet for update to authenticated using ((select ist_planer())) with check ((select ist_planer()));
revoke all on public.kuehlgeraet from anon;
grant select, update on public.kuehlgeraet to authenticated;
insert into public.kuehlgeraet (code, name, weg, kg_kuehlen, kg_frosten, stunden_pro_tag, annahme, herleitung, reihenfolge) values
  ('blast_klein', 'Kleiner Blastfreezer', 'blast', 100, 85, 7.5, true, '10 × GN 2/1, je etwa 90 Minuten von heiss auf 5 °C und von kalt auf gefroren (Dominik 01.01.2027). Annahmen: 10 kg gekühlt bzw. 8.5 kg gefrostet pro GN 2/1 (Herstellerangaben), 5 Ladungen pro Tag (7.5 Stunden, erste Ladung gegen 10 Uhr)', 1),
  ('blast_gross', 'Grosser Blastfreezer', 'blast', 200, 170, 7.5, true, 'ein Hordenwagen GN 2/1, je etwa 90 Minuten von heiss auf 5 °C und von kalt auf gefroren (Dominik 01.01.2027). Annahmen: 20 Einschübe, 10 kg gekühlt bzw. 8.5 kg gefrostet pro GN 2/1 (Herstellerangaben), 5 Ladungen pro Tag (7.5 Stunden, erste Ladung gegen 10 Uhr)', 2),
  ('eiswasser', '2 Tonnen mit Eiswasser', 'eiswasser', 180, null, 3, false, '2 Tonnen kühlen 180 l in Beuteln zu 2 bis 2.5 l in 90 Minuten (gemessen mit Kartoffel-Lauch-Suppe am 30.12.2026), höchstens 2 Durchgänge pro Tag (Dominik 01.01.2027): 360 l', 3);

alter table public.produkt add column if not exists kuehlweg text check (kuehlweg in ('blast_kuehlen', 'blast_frosten', 'blast_kuehlen_frosten', 'eiswasser', 'keiner'));
comment on column public.produkt.kuehlweg is 'Wie das Produkt kalt wird, von Hand gesetzt. Leer = Regel aus Systemzuteilung und Rezept (View produkt_kuehlung).';

create view public.produkt_kuehlung with (security_invoker = true) as
with k as (
  select distinct on (k.produkt_id) k.produkt_id, k.rezept_id, coalesce(z.produktion, '{}') as produktion
  from komponente k join komponente_zuteilung z on z.id = k.id
  where k.produkt_id is not null
  order by k.produkt_id, (z.status = 'ok') desc, (k.rezept_id is not null) desc, k.id
), heiss as (
  select g.rezept_id from schritt s join zutatengruppe g on g.id = s.gruppe_id
  where s.temperatur_c >= 60
     or s.text ~* '(koch|köchel|brat|garen|gegart|schmor|dämpf|back|röst|blanch|sied|grill|sautier|anschwitz)'
  group by g.rezept_id
), kalt as (
  select g.rezept_id from schritt s join zutatengruppe g on g.id = s.gruppe_id
  where s.text ~* '(kühl|blast|schock|eiswasser)'
  group by g.rezept_id
)
select p.id as produkt_id,
       coalesce(p.kuehlweg, r.weg) as kuehlweg,
       p.kuehlweg is null as annahme,
       case when p.kuehlweg is not null then 'von Hand gesetzt' else 'Regel (Annahme): ' || r.grund end as herleitung
from produkt p
left join k on k.produkt_id = p.id
left join heiss h on h.rezept_id = k.rezept_id
left join kalt c on c.rezept_id = k.rezept_id
cross join lateral (
  select x.weg, x.grund from (values
    (1, k.produktion && array['HF', 'Past.'], 'eiswasser', 'Hot-Fill oder Pasteurisieren im Beutel, in Eiswasser gekühlt'),
    -- Ohne Rezept gilt der längere Weg: lieber zu viel Kühlzeit rechnen als zu wenig
    (2, k.produktion && array['SF'] and (h.rezept_id is not null or k.rezept_id is null), 'blast_kuehlen_frosten', 'Schockfrosten: zuerst von heiss auf 5 °C, dann gefroren'),
    (2, k.produktion && array['SF'], 'blast_frosten', 'Schockfrosten, kalt verarbeitet'),
    (3, k.produktion && array['SV'], 'eiswasser', 'Sous-vide im Beutel, in Eiswasser gekühlt'),
    (4, k.produktion && array['FNG', 'NTG', 'ÜNG'], 'blast_kuehlen', 'gegart und gedeckt gekühlt'),
    (5, h.rezept_id is not null and c.rezept_id is not null, 'blast_kuehlen', 'Rezept erhitzt und kühlt danach'),
    (6, true, 'keiner', 'kalt verarbeitet')
  ) x(nr, gilt, weg, grund)
  where x.gilt order by x.nr limit 1
) r;
comment on view public.produkt_kuehlung is 'Kühlweg pro Produkt: blast_kuehlen, blast_frosten, blast_kuehlen_frosten (heiss bis gefroren), eiswasser oder keiner. Von Hand gesetzt (produkt.kuehlweg) oder nach Regel, dann annahme = true.';

-- 2. Vorschlag ---------------------------------------------------------------------------------------------------------------------
create function public.produktion_richtwert(p_heute date)
returns table(kg numeric, produkte numeric, kg_max numeric, produkte_max integer, tage integer)
language sql stable
set search_path = public
as $$
  with t as (
    select c.produziert_am, count(distinct c.produkt_id)::integer as produkte,
           coalesce(sum(e.menge) filter (where e.einheit in ('kg', 'l')), 0) as kg
    from lagereinheit e join charge c on c.id = e.charge_id
    where c.produziert_am between p_heute - 90 and p_heute
      and not exists (select 1 from lagerbewegung b where b.lagereinheit_id = e.id and b.grund = 'nicht produziert')
      and not exists (select 1 from komponente k where k.produkt_id = c.produkt_id and k.posten = 'Patisserie')
    group by c.produziert_am
  )
  select (select round(percentile_cont(0.5) within group (order by x.kg)::numeric, 0) from (select t.kg from t order by t.kg desc limit 10) x),
         (select round(percentile_cont(0.5) within group (order by x.produkte)::numeric, 0) from (select t.produkte from t order by t.produkte desc limit 10) x),
         round(max(t.kg), 0), max(t.produkte), count(*)::integer
  from t
$$;
comment on function public.produktion_richtwert(date) is 'Was die Küche an einem starken Tag geschafft hat: Median der 10 stärksten Tage der letzten 90 Tage, aus den etikettierten Beuteln, ohne Patisserie und ohne «nicht produziert».';

-- Blastfreezer-Stunden und Eiswasser-kg für eine Menge. Alle Blastfreezer laufen gleichzeitig.
create function public.kuehl_stunden(p_weg text, p_kg numeric)
returns numeric language sql stable
set search_path = public
as $$
  select case p_weg
    when 'blast_kuehlen' then (select p_kg / nullif(sum(g.kg_kuehlen * 60 / g.min_kuehlen), 0) from kuehlgeraet g where g.weg = 'blast')
    when 'blast_frosten' then (select p_kg / nullif(sum(g.kg_frosten * 60 / g.min_frosten), 0) from kuehlgeraet g where g.weg = 'blast')
    when 'blast_kuehlen_frosten' then (select p_kg / nullif(sum(g.kg_kuehlen * 60 / g.min_kuehlen), 0) + p_kg / nullif(sum(g.kg_frosten * 60 / g.min_frosten), 0) from kuehlgeraet g where g.weg = 'blast')
    when 'eiswasser' then (select p_kg / nullif(sum(g.kg_kuehlen * 60 / g.min_kuehlen), 0) from kuehlgeraet g where g.weg = 'eiswasser')
    else 0 end
$$;
comment on function public.kuehl_stunden(text, numeric) is 'Stunden, die der Kühlweg für diese kg belegt (kg geteilt durch kg pro Stunde aller Geräte). Leer, wenn die Leistung fehlt.';

-- Schon eingeplant: offene Lagerproduktion und offene Termine; Vergangenes zählt auf den ersten planbaren Tag.
create function public.produktion_eingeplant(p_ab date)
returns table(tag date, produkt_id uuid, patisserie boolean, kg numeric, kuehlweg text)
language sql stable
set search_path = public
as $$
  select greatest(x.tag, p_ab), k.produkt_id, coalesce(k.posten = 'Patisserie', false),
         menge_in_gruppe(x.menge, x.einheit, k.stueck_g, 'kg|l'), q.kuehlweg
  from (select l.tag, l.komponente_id, l.menge, l.einheit from lagerproduktion l where l.erledigt_am is null
        union all
        select t.tag, t.komponente_id, t.menge, t.einheit from produktion_termin t where t.erledigt_am is null and t.tag >= p_ab) x
  join komponente k on k.id = x.komponente_id
  left join produkt_kuehlung q on q.produkt_id = k.produkt_id
$$;
comment on function public.produktion_eingeplant(date) is 'Eingeplante, noch nicht erledigte Produktion pro Tag und Produkt, mit kg und Kühlweg. Termin ohne eigene Menge: kg leer.';

create function public.produktion_vorschlag(p_heute date, p_ab date default null)
returns table(tag date, fruehestens date, spaetestens date, produkt_id uuid, komponente_id uuid, produkt text, kategorie text, patisserie boolean,
              menge numeric, einheit text, gruppe text, kg numeric, kuehlweg text, kuehlweg_annahme boolean, kuehl_stunden numeric,
              bedarfe integer, erster_bedarf date, letzter_bedarf date, anlaesse text, frisch boolean, vorgezogen boolean, zu_spaet boolean,
              haelt_nicht boolean, herleitung text)
language plpgsql stable
set search_path = public
set enable_nestloop = off
as $$
#variable_conflict use_column
declare
  v_ab date := coalesce(p_ab, p_heute);
  c_tage constant integer := 400;
  v_kg numeric[] := array_fill(0::numeric, array[c_tage + 10]);
  v_n integer[] := array_fill(0, array[c_tage + 10]);
  v_blast numeric[] := array_fill(0::numeric, array[c_tage + 10]);
  v_eis numeric[] := array_fill(0::numeric, array[c_tage + 10]);
  g_kg numeric; g_n numeric; g_blast numeric; g_eis numeric;
  b jsonb := '[]';
  d record; r record;
  v_alt text; v_bis date;
  i integer; v_i integer; v_von integer; v_zu integer; v_last numeric; v_best numeric; v_grund text;
  s_kg numeric; s_blast numeric; s_eis numeric;
  v_batch jsonb;
begin
  -- erster planbarer Werktag
  v_ab := v_ab + case extract(isodow from v_ab)::integer when 6 then 2 when 7 then 1 else 0 end;
  select nullif(w.kg, 0), nullif(w.produkte, 0) into g_kg, g_n from produktion_richtwert(p_heute) w;
  select max(g.stunden_pro_tag) filter (where g.weg = 'blast'), max(g.stunden_pro_tag) filter (where g.weg = 'eiswasser' and g.kg_kuehlen is not null)
    into g_blast, g_eis from kuehlgeraet g;

  for r in select e.tag, e.patisserie, e.kg, e.kuehlweg, kuehl_stunden(e.kuehlweg, e.kg) as std from produktion_eingeplant(v_ab) e loop
    i := r.tag - v_ab + 1;
    continue when i > c_tage;
    if not r.patisserie then v_kg[i] := v_kg[i] + coalesce(r.kg, 0); v_n[i] := v_n[i] + 1; end if;
    if r.kuehlweg like 'blast%' then v_blast[i] := v_blast[i] + coalesce(r.std, 0);
    elsif r.kuehlweg = 'eiswasser' then v_eis[i] := v_eis[i] + coalesce(r.std, 0); end if;
  end loop;

  -- Pro Produkt Durchgänge bilden: der späteste mögliche Tag des ersten offenen Bedarfs; alles, was dann schon frisch genug ist, kommt mit.
  for d in
    select o.produkt_id, o.gruppe, o.frisch, o.einheit, o.datum, o.anlass, o.offen, o.fr,
           greatest(o.sp, v_ab) as sp, o.sp < v_ab as spaet, o.fr is not null and o.fr > greatest(o.sp, v_ab) as haelt_nicht
    from (
      select v.produkt_id, v.gruppe, v.frisch, v.einheit, v.datum, v.anlass, v.fruehestens as fr, v.spaetestens as sp, l.menge_offen as offen
      from vorausplanung(p_heute) v
      join lager_deckung(p_heute) l on l.produkt_id = v.produkt_id and l.gruppe = v.gruppe and l.anlass_id = v.anlass_id
           and l.service_id is not distinct from v.service_id
      where not l.eigener_termin and l.menge_offen > 0 and v.zustand in ('jetzt', 'spaeter', 'ohne_haltbarkeit')
    ) o
    -- 2 % Toleranz wie in lager_deckung fällt beim Runden auf 3 Stellen nicht ins Gewicht
    order by o.produkt_id, o.gruppe, o.frisch, greatest(o.sp, v_ab), o.datum
  loop
    if v_alt is distinct from concat_ws('|', d.produkt_id, d.gruppe, d.frisch) or d.fr > v_bis or d.frisch then
      if v_batch is not null then b := b || v_batch; end if;
      v_alt := concat_ws('|', d.produkt_id, d.gruppe, d.frisch);
      v_bis := d.sp;
      v_batch := jsonb_build_object('produkt_id', d.produkt_id, 'gruppe', d.gruppe, 'einheit', d.einheit, 'frisch', d.frisch, 'bis', d.sp,
        'von', greatest(d.fr, v_ab), 'menge', d.offen, 'n', 1, 'erster', d.datum, 'letzter', d.datum, 'anlaesse', jsonb_build_array(d.anlass),
        'spaet', d.spaet, 'haelt_nicht', d.haelt_nicht);
    else
      v_batch := v_batch || jsonb_build_object('von', greatest((v_batch ->> 'von')::date, d.fr), 'menge', (v_batch ->> 'menge')::numeric + d.offen,
        'n', (v_batch ->> 'n')::integer + 1, 'erster', least((v_batch ->> 'erster')::date, d.datum), 'letzter', greatest((v_batch ->> 'letzter')::date, d.datum),
        'anlaesse', case when v_batch -> 'anlaesse' ? d.anlass then v_batch -> 'anlaesse' else (v_batch -> 'anlaesse') || to_jsonb(d.anlass) end,
        'spaet', (v_batch ->> 'spaet')::boolean or d.spaet);
    end if;
  end loop;
  if v_batch is not null then b := b || v_batch; end if;

  -- Verteilen: wenig Spielraum zuerst, dann was am längsten kühlt.
  for r in
    select x.produkt_id, x.gruppe, x.einheit, x.frisch, x.bis, x.von, x.n, x.erster, x.letzter, x.anlaesse, x.spaet, x.haelt_nicht,
           p.name, p.kategorie as kat, ko.id as komp, ko.pat, q.kuehlweg as weg, q.annahme as weg_annahme, te.teile, tn.nr as teil, x.menge as total,
           x.menge / te.teile as menge, menge_in_gruppe(x.menge, x.gruppe, ko.stueck_g, 'kg|l') / te.teile as m_kg,
           coalesce(kuehl_stunden(q.kuehlweg, menge_in_gruppe(x.menge, x.gruppe, ko.stueck_g, 'kg|l')), 0) / te.teile as std
    from jsonb_to_recordset(b) x(produkt_id uuid, gruppe text, einheit text, frisch boolean, bis date, von date, menge numeric, n integer, erster date, letzter date, anlaesse jsonb, spaet boolean, haelt_nicht boolean)
    join produkt p on p.id = x.produkt_id
    left join produkt_kuehlung q on q.produkt_id = x.produkt_id
    join lateral (
      select (array_agg(k.id order by (k.rezept_id is not null) desc, k.id))[1] as id, max(k.stueck_g) as stueck_g, bool_or(coalesce(k.posten = 'Patisserie', false)) as pat
      from komponente k join komponente_zuteilung z on z.id = k.id
      where k.produkt_id = x.produkt_id and z.status = 'ok' and not z.ab_lager and not coalesce(z.nur_vor_ort, false)
    ) ko on true
    -- Mehr als an einem Tag kalt wird: in gleiche Teile teilen
    cross join lateral (select greatest(ceil(coalesce(kuehl_stunden(q.kuehlweg, menge_in_gruppe(x.menge, x.gruppe, ko.stueck_g, 'kg|l'))
      / case when q.kuehlweg = 'eiswasser' then g_eis else g_blast end, 0)), 1)::integer as teile) te
    cross join lateral generate_series(1, te.teile) tn(nr)
    order by (x.bis - least(x.von, x.bis)), std desc, x.menge desc, p.name, tn.nr
  loop
    v_zu := r.bis - v_ab + 1;
    continue when v_zu > c_tage;
    v_von := least(r.von - v_ab + 1, v_zu);
    s_kg := case when r.pat then 0 else coalesce(r.m_kg, 0) end;
    s_blast := case when r.weg like 'blast%' then r.std else 0 end;
    s_eis := case when r.weg = 'eiswasser' then r.std else 0 end;
    v_i := null; v_best := null;
    if r.pat or r.frisch then
      v_i := v_zu;  -- Patisserie plant selbst, bewusst Frisches bleibt am letzten Tag
    else
      for i in reverse v_zu .. v_von loop
        continue when extract(isodow from v_ab + i - 1) > 5;
        v_last := greatest(coalesce((v_kg[i] + s_kg) / g_kg, 0), coalesce((v_n[i] + 1) / g_n, 0), coalesce((v_blast[i] + s_blast) / g_blast, 0), coalesce((v_eis[i] + s_eis) / g_eis, 0));
        if v_last <= 1 then v_i := i; exit; end if;
        if v_best is null or v_last < v_best then v_best := v_last; v_i := i; end if;
      end loop;
      v_i := coalesce(v_i, v_zu);
    end if;
    v_grund := null;
    if v_i < v_zu then
      v_grund := 'vorgezogen, weil am ' || to_char(r.bis, 'DD.MM.') || ' sonst '
        || concat_ws(', ',
             case when (v_blast[v_zu] + s_blast) > g_blast then 'die Blastfreezer ' || trim_scale(round(v_blast[v_zu] + s_blast, 1)) || ' von ' || trim_scale(g_blast) || ' Stunden belegt sind' end,
             case when (v_eis[v_zu] + s_eis) > g_eis then 'im Eiswasser ' || round((v_eis[v_zu] + s_eis) / nullif(kuehl_stunden('eiswasser', 1), 0)) || ' kg anfallen (höchstens ' || round(g_eis / nullif(kuehl_stunden('eiswasser', 1), 0)) || ')' end,
             case when (v_kg[v_zu] + s_kg) > g_kg then round(v_kg[v_zu] + s_kg) || ' kg anfallen (Richtwert ' || g_kg || ')' end,
             case when (v_n[v_zu] + 1) > g_n then v_n[v_zu] + 1 || ' Produkte anfallen (Richtwert ' || g_n || ')' end);
    end if;
    v_kg[v_i] := v_kg[v_i] + s_kg;
    if not r.pat then v_n[v_i] := v_n[v_i] + 1; end if;
    v_blast[v_i] := v_blast[v_i] + s_blast;
    v_eis[v_i] := v_eis[v_i] + s_eis;

    tag := v_ab + v_i - 1; fruehestens := least(r.von, r.bis); spaetestens := r.bis; produkt_id := r.produkt_id; komponente_id := r.komp;
    produkt := r.name; kategorie := r.kat; patisserie := r.pat; menge := case when r.gruppe = 'Stk' then ceil(round(r.menge, 3)) else round(r.menge, 3) end; einheit := r.einheit; gruppe := r.gruppe;
    kg := round(r.m_kg, 1); kuehlweg := r.weg; kuehlweg_annahme := r.weg_annahme;
    kuehl_stunden := round(kuehl_stunden(r.weg, r.m_kg), 2);
    bedarfe := r.n; erster_bedarf := r.erster; letzter_bedarf := r.letzter;
    anlaesse := (select string_agg(a.x, ', ' order by a.nr) from jsonb_array_elements_text(r.anlaesse) with ordinality a(x, nr));
    frisch := r.frisch; vorgezogen := v_i < v_zu; zu_spaet := r.spaet; haelt_nicht := r.haelt_nicht;
    herleitung := concat_ws('; ',
      trim_scale(round(r.total, 3)) || ' ' || r.einheit || ' fehlen für ' || r.n || case when r.n = 1 then ' Bedarf am ' || to_char(r.erster, 'DD.MM.') else ' Bedarfe vom ' || to_char(r.erster, 'DD.MM.') || ' bis ' || to_char(r.letzter, 'DD.MM.') end || ' (nach Abzug von Lager und Eingeplantem)',
      'möglich vom ' || to_char(least(r.von, r.bis), 'DD.MM.') || ' (Haltbarkeit) bis ' || to_char(r.bis, 'DD.MM.') || ' (Vorlauf)',
      case when r.teile > 1 then 'Teil ' || r.teil || ' von ' || r.teile || ', weil an einem Tag nicht alles kalt wird' end,
      coalesce(v_grund, 'so spät wie möglich, also so frisch wie möglich'),
      case when r.spaet then 'der letzte sichere Tag ist schon vorbei' end,
      case when r.haelt_nicht then 'die Haltbarkeit ist kürzer als der Abstand vom letzten Werktag zum Anlass' end,
      case when r.m_kg is null then 'Gewicht pro Stück fehlt: zählt ohne kg' end);
    return next;
  end loop;
end
$$;
comment on function public.produktion_vorschlag(date, date) is 'Fehlende Mengen (lager_deckung) zu Durchgängen zusammengefasst und auf Werktage verteilt: letzter möglicher Tag (frisch), früher nur, wenn dort Kühlen, kg oder Anzahl Produkte über der Grenze liegen und die Haltbarkeit es erlaubt. p_ab: erster planbarer Tag.';

-- Leute: wie viel eine Person an einem Tag schafft, gemessen an den Tagen mit eingetragener Besetzung.
create table public.team_rahmen (
  id boolean primary key default true check (id),
  fest integer not null check (fest > 0),
  hoechstens integer not null,
  herleitung text,
  check (hoechstens >= fest)
);
comment on table public.team_rahmen is 'Küche Hünenberg: festes Team und wie weit es mit Freelancern wächst. Eine Zeile.';
alter table public.team_rahmen enable row level security;
create policy lesen on public.team_rahmen for select to authenticated using (true);
create policy aendern on public.team_rahmen for update to authenticated using ((select ist_planer())) with check ((select ist_planer()));
revoke all on public.team_rahmen from anon;
grant select, update on public.team_rahmen to authenticated;
insert into public.team_rahmen (fest, hoechstens, herleitung) values (6, 12, 'fixes Team von 6 Personen, aufstocken bis 12 (Dominik 01.01.2027)');

create function public.leute_leistung(p_heute date)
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
    select sum(t.kg) as kg, sum(t.n) as n, sum(b.personen)::numeric as p, count(*)::integer as tage
    from t join besetzung_tag_summe b on b.tag = t.tag and b.posten = 'Küche'
    where t.kg > 0
  )
  select nullif(round(x.kg / x.p, 1), 0), nullif(round(x.n / x.p, 2), 0), x.tage,
         round(x.kg) || ' kg in ' || x.n || ' Produkten, geteilt durch ' || x.p || ' Arbeitstage an ' || x.tage || ' Tagen mit eingetragener Besetzung (letzte 90 Tage)'
  from x
$$;
comment on function public.leute_leistung(date) is 'kg und Produkte pro Person und Tag, gemessen: etikettierte Beutel geteilt durch die eingetragene Besetzung (Küche). Packen und Vorbereiten stecken mit drin.';

-- 3. Auslastung --------------------------------------------------------------------------------------------------------------------
create function public.produktion_auslastung(p_heute date, p_ab date default null)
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
             || ' pro Person), gerundet und zwischen ' || tr.fest || ' und ' || tr.hoechstens || ' gehalten; Grundlage: ' || coalesce(l.herleitung, 'noch keine Besetzung eingetragen'))
  from a
  left join l on true
  left join tr on true
  left join lateral (select greatest(a.kg / l.kg_pro_person, a.n / l.produkte_pro_person) as noetig) p on true
  left join besetzung_tag_summe be on be.tag = a.tag and be.posten = 'Küche'
  order by a.tag
$$;
comment on function public.produktion_auslastung(date, date) is 'Pro Produktionstag Eingeplantes und Vorschlag zusammen gegen die Grenzen: Blastfreezer, Eiswasser, kg und Anzahl Produkte. engpass = was zuerst voll ist.';

-- 4. Foodwaste ---------------------------------------------------------------------------------------------------------------------
create function public.lager_frei(p_heute date)
returns table(produkt_id uuid, produkt text, kategorie text, patisserie boolean, art text, tag date, verbrauchen_bis date, einheit text,
              menge numeric, menge_frei numeric, ohne_menge boolean, zuteilung_offen boolean, herleitung text)
language plpgsql stable
set search_path = public
set enable_nestloop = off
as $$
#variable_conflict use_column
declare
  p record; l record; n record;
  a_ab date[]; a_bis date[]; a_rest numeric[]; a_menge numeric[]; a_art text[]; a_einheit text[]; a_gruppe text[];
  v_f numeric; v_offen numeric; v_nimmt numeric; i integer; v_bedarf numeric;
begin
  for p in
    with v as materialized (select * from vorausplanung(p_heute)),
    lose as materialized (
      select c.produkt_id, 'lager' as art, null::date as ab, coalesce(e.verbrauchen_bis_neu, c.verbrauchen_bis) as bis, e.einheit, sum(e.menge) as menge
      from lagereinheit e join charge c on c.id = e.charge_id
      where e.zustand = 'im_lager' and c.produkt_id is not null group by 1, 3, 4, 5
      union all
      select k.produkt_id, 'eingeplant', greatest(x.tag, p_heute), greatest(x.tag, p_heute) + coalesce(z.haltbarkeit_tage, 3650), x.einheit, sum(x.menge)
      from lagerproduktion x join komponente k on k.id = x.komponente_id join komponente_zuteilung z on z.id = k.id
      where x.erledigt_am is null and k.produkt_id is not null group by 1, 3, 4, 5
    )
    select o.produkt_id, pr.name, pr.kategorie, s.stueck_g, s.pat,
           jsonb_agg(to_jsonb(o) order by o.art desc, o.bis, o.ab) as lose,
           (select jsonb_agg(jsonb_build_object('datum', v.datum, 'gruppe', v.gruppe, 'offen', greatest(coalesce(v.menge_bedarf, 0) - v.menge_gepackt, 0)) order by v.datum)
            from v where v.produkt_id = o.produkt_id and not v.abgehakt and not v.frisch) as bedarf,
           coalesce((select bool_or(v.ohne_menge) from v where v.produkt_id = o.produkt_id), false) as ohne_menge,
           exists (select 1 from komponente k join komponente_zuteilung z on z.id = k.id join menuelinie_komponente mk on mk.komponente_id = k.id
                   join menuelinie_gericht mg on mg.id = mk.linie_gericht_id join menuelinie li on li.id = mg.menuelinie_id join anlass a on a.id = li.anlass_id
                   where k.produkt_id = o.produkt_id and z.status = 'offen' and a.status = 'bestaetigt'
                     and exists (select 1 from service sv where sv.anlass_id = a.id and sv.datum >= p_heute)) as offen_zuteilung
    from lose o
    join produkt pr on pr.id = o.produkt_id
    join lateral (select max(k.stueck_g) as stueck_g, bool_or(coalesce(k.posten = 'Patisserie', false)) as pat, bool_or(coalesce(z.ab_lager, false) or coalesce(z.nur_vor_ort, false)) as lagerware
                  from komponente k join komponente_zuteilung z on z.id = k.id where k.produkt_id = o.produkt_id) s on true
    -- Lagerware (z. B. Butter) und vor Ort Verarbeitetes: die Vorausplanung kennt ihren Bedarf nicht
    where not coalesce(s.lagerware, false)
    group by o.produkt_id, pr.name, pr.kategorie, s.stueck_g, s.pat
  loop
    a_ab := '{}'; a_bis := '{}'; a_rest := '{}'; a_menge := '{}'; a_art := '{}'; a_einheit := '{}'; a_gruppe := '{}';
    for l in select * from jsonb_to_recordset(p.lose) x(art text, ab date, bis date, einheit text, menge numeric) order by x.art desc, x.bis, x.ab loop
      a_ab := a_ab || l.ab; a_bis := a_bis || l.bis; a_rest := a_rest || l.menge; a_menge := a_menge || l.menge; a_art := a_art || l.art;
      a_einheit := a_einheit || l.einheit; a_gruppe := a_gruppe || case when l.einheit in ('kg', 'l') then 'kg|l' else l.einheit end;
    end loop;
    v_bedarf := 0;
    -- Erstes Event zuerst, daraus die Ware, die zuerst abläuft
    for n in select * from jsonb_to_recordset(coalesce(p.bedarf, '[]')) x(datum date, gruppe text, offen numeric) order by x.datum loop
      v_offen := n.offen; v_bedarf := v_bedarf + n.offen;
      for i in 1 .. array_length(a_bis, 1) loop
        exit when v_offen <= 0;
        continue when a_rest[i] <= 0 or a_bis[i] < n.datum or a_bis[i] < p_heute or a_ab[i] > n.datum;
        v_f := menge_in_gruppe(1, a_gruppe[i], p.stueck_g, n.gruppe);
        continue when v_f is null;
        v_nimmt := least(a_rest[i] * v_f, v_offen);
        a_rest[i] := a_rest[i] - v_nimmt / v_f;
        v_offen := v_offen - v_nimmt;
      end loop;
    end loop;
    for i in 1 .. array_length(a_bis, 1) loop
      continue when round(a_rest[i], 2) <= 0;
      produkt_id := p.produkt_id; produkt := p.name; kategorie := p.kategorie; patisserie := p.pat;
      art := case when a_art[i] = 'lager' and a_bis[i] < p_heute then 'abgelaufen' else a_art[i] end;
      tag := a_ab[i]; verbrauchen_bis := a_bis[i]; einheit := a_einheit[i]; menge := round(a_menge[i], 3); menge_frei := round(a_rest[i], 3);
      ohne_menge := p.ohne_menge; zuteilung_offen := p.offen_zuteilung;
      herleitung := concat_ws('; ',
        case when a_art[i] = 'lager' then 'im Lager ' else 'eingeplant am ' || to_char(a_ab[i], 'DD.MM.') || ' ' end || trim_scale(round(a_menge[i], 3)) || ' ' || a_einheit[i] || ', haltbar bis ' || to_char(a_bis[i], 'DD.MM.YYYY'),
        'davon braucht bis dahin ein bestätigter Anlass ' || trim_scale(round(a_menge[i] - a_rest[i], 3)) || ' ' || a_einheit[i] || ' (erstes Event zuerst, zuerst ablaufende Ware zuerst)',
        case when v_bedarf = 0 then 'kein Bedarf in der Vorausplanung' end,
        case when p.ohne_menge then 'einem Anlass fehlt die Menge pro Gast, der Bedarf ist darum grösser' end,
        case when p.offen_zuteilung then 'bei einem Anlass ist die Systemzuteilung offen, dieser Bedarf fehlt hier' end);
      return next;
    end loop;
  end loop;
end
$$;
comment on function public.lager_frei(date) is 'Ware im Lager oder eingeplant, die vor ihrem Ablauf kein bestätigter Anlass braucht: Kandidaten für Foodwaste oder für die nächste Karte. Ohne Lagerware und vor Ort Verarbeitetes.';

-- 5. Qualität ----------------------------------------------------------------------------------------------------------------------
create function public.rezept_pruefung(p_heute date)
returns table(produkt_id uuid, produkt text, kategorie text, patisserie boolean, rezept_id uuid, rezept text, slug text, status text, stand text,
              zuletzt_produziert date, menge_bedarf numeric, einheit text, bedarfe integer, anlaesse text, erster_bedarf date, produzieren_bis date, herleitung text)
language sql stable
set search_path = public
set enable_nestloop = off
as $$
  with v as materialized (
    select x.produkt_id, min(x.produkt) as produkt, min(x.kategorie) as kategorie, x.gruppe, min(x.einheit) as einheit, sum(x.menge_bedarf) as bedarf,
           count(*)::integer as n, string_agg(distinct x.anlass, ', ') as anlaesse, min(x.datum) as datum, min(x.spaetestens) as bis
    from vorausplanung(p_heute) x
    where x.menge_fehlt > 0
    group by x.produkt_id, x.gruppe
  ), k as materialized (
    select distinct on (k.produkt_id) k.produkt_id, r.id, r.name, r.slug, r.status
    from komponente k left join rezept r on r.id = k.rezept_id
    where k.produkt_id is not null
    order by k.produkt_id, (r.id is not null) desc, case r.status when 'freigegeben' then 1 when 'geprueft' then 2 else 3 end, k.id
  ), pat as materialized (
    select distinct k.produkt_id from komponente k where k.posten = 'Patisserie'
  ), z as materialized (
    select x.produkt_id, max(x.am) as am from (
      select c.produkt_id, c.produziert_am as am from charge c join lagereinheit e on e.charge_id = c.id
      where not exists (select 1 from lagerbewegung b where b.lagereinheit_id = e.id and b.grund = 'nicht produziert')
      union all
      select k.produkt_id, l.produziert_am from lagerproduktion l join komponente k on k.id = l.komponente_id where l.erledigt_am is not null) x
    where x.am <= p_heute
    group by x.produkt_id
  )
  select v.produkt_id, v.produkt, v.kategorie, pat.produkt_id is not null, k.id, k.name, k.slug, k.status,
         case when k.id is null then 'ohne_rezept' when k.status = 'entwurf' and z.am is null then 'neu' when k.status = 'entwurf' then 'entwurf' else 'geprueft' end,
         z.am, round(v.bedarf, 3), v.einheit, v.n, v.anlaesse, v.datum, v.bis,
         concat_ws('; ',
           case when k.id is null then 'kein Rezept verknüpft' else 'Rezept «' || k.name || '», Status ' || case k.status when 'entwurf' then 'Entwurf' when 'geprueft' then 'geprüft' else 'freigegeben' end end,
           case when z.am is null then 'im Planer noch nie produziert' else 'zuletzt produziert am ' || to_char(z.am, 'DD.MM.YYYY') end,
           'gebraucht ab ' || to_char(v.datum, 'DD.MM.') || ', produzieren bis ' || to_char(v.bis, 'DD.MM.'))
  from v left join k on k.produkt_id = v.produkt_id left join pat on pat.produkt_id = v.produkt_id left join z on z.produkt_id = v.produkt_id
$$;
comment on function public.rezept_pruefung(date) is 'Produkte, die noch zu produzieren sind, mit Stand des Rezepts: ohne_rezept, neu (Entwurf und nie produziert), entwurf, geprueft. Zum Probekochen vor dem ersten Produktionstag.';

create function public.produktion_deckung(p_heute date)
returns table(bedarf_kg numeric, aus_lager_kg numeric, gepackt_kg numeric, eingeplant_kg numeric, offen_kg numeric, offen_produkte integer, herleitung text)
language sql stable
set search_path = public
set enable_nestloop = off
as $$
  with l as (
    select sum(d.menge_geplant) filter (where d.gruppe = 'kg|l') as geplant, sum(d.menge_offen) filter (where d.gruppe = 'kg|l' and not d.eigener_termin) as offen,
           sum(d.menge_fehlt) filter (where d.gruppe = 'kg|l' and d.eigener_termin) as termin, count(distinct d.produkt_id) filter (where d.menge_offen > 0 and not d.eigener_termin) as n
    from lager_deckung(p_heute) d
  ), v as (
    select sum(x.menge_bedarf) as bedarf, sum(x.menge_aus_lager) as lager, sum(x.menge_gepackt) as gepackt from vorausplanung(p_heute) x where x.gruppe = 'kg|l' and not x.abgehakt
  )
  select round(coalesce(v.bedarf, 0)), round(coalesce(v.lager, 0)), round(coalesce(v.gepackt, 0)), round(coalesce(l.geplant, 0) + coalesce(l.termin, 0)), round(coalesce(l.offen, 0)), l.n::integer,
         'Bedarf aller bestätigten Anlässe ab ' || to_char(p_heute, 'DD.MM.') || ', davon aus dem Lager (erstes Event zuerst, nur was bis dahin haltbar ist), schon gepackt, eingeplant und noch offen; in kg, 1 l = 1 kg, ohne Stück und ohne Gerichte ohne Komponenten'
  from v cross join l
$$;
comment on function public.produktion_deckung(date) is 'Summe über alle bestätigten Anlässe: Bedarf, aus dem Lager gedeckt, gepackt, eingeplant, noch offen, in kg.';

-- Sichten für die App: Stichtag heute in Zürich; ab Mittag ist der nächste Tag der erste planbare.
create view public.produktion_vorschlag_heute with (security_invoker = true) as
  select v.* from (select now() at time zone 'Europe/Zurich' as jetzt) j cross join lateral produktion_vorschlag(j.jetzt::date, (j.jetzt + interval '12 hours')::date) v;
create view public.produktion_auslastung_heute with (security_invoker = true) as
  select v.* from (select now() at time zone 'Europe/Zurich' as jetzt) j cross join lateral produktion_auslastung(j.jetzt::date, (j.jetzt + interval '12 hours')::date) v;
create view public.produktion_deckung_heute with (security_invoker = true) as
  select v.* from produktion_deckung((now() at time zone 'Europe/Zurich')::date) v;
create view public.lager_frei_heute with (security_invoker = true) as
  select v.* from lager_frei((now() at time zone 'Europe/Zurich')::date) v;
create view public.rezept_pruefung_heute with (security_invoker = true) as
  select v.* from rezept_pruefung((now() at time zone 'Europe/Zurich')::date) v;

revoke all on public.produkt_kuehlung, public.produktion_vorschlag_heute, public.produktion_auslastung_heute, public.produktion_deckung_heute, public.lager_frei_heute, public.rezept_pruefung_heute from anon;
grant select on public.produkt_kuehlung, public.produktion_vorschlag_heute, public.produktion_auslastung_heute, public.produktion_deckung_heute, public.lager_frei_heute, public.rezept_pruefung_heute to authenticated;
revoke execute on function public.produktion_richtwert(date), public.leute_leistung(date), public.kuehl_stunden(text, numeric), public.produktion_eingeplant(date), public.produktion_vorschlag(date, date),
  public.produktion_auslastung(date, date), public.produktion_deckung(date), public.lager_frei(date), public.rezept_pruefung(date) from public, anon;
grant execute on function public.produktion_richtwert(date), public.leute_leistung(date), public.kuehl_stunden(text, numeric), public.produktion_eingeplant(date), public.produktion_vorschlag(date, date),
  public.produktion_auslastung(date, date), public.produktion_deckung(date), public.lager_frei(date), public.rezept_pruefung(date) to authenticated;
