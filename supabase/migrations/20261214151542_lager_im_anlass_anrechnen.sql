-- Lagerbestand im Anlass anrechnen (Wunsch Dominik 14.12.2026): «Wenn in einem Anlass ein Produkt bei uns an Lager ist,
-- soll das direkt so gebucht werden.» Entscheid 14.12. (Karte): Punkte 1–3 und 5, «mitproduzieren» kommt später.
--
--  1. Pro Zeile eines Kleinanlasses prüft die Datenbank, ob genug FREIER und bis zum Anlass HALTBARER Bestand im Lager
--     liegt. Frei = Beutel im Lager minus das, was ihre Herkunft noch braucht: eine Welle den Bedarf ihrer Services ab
--     heute, ein Kleinanlass seinen eigenen Bedarf (jeweils minus schon Gepacktes). Beutel aus Lagerproduktion und
--     Anfangsbestand sind frei. Frühere Kleinanlässe greifen zuerst zu. Gerechnet wird mit dem Datum jedes Anlasses.
--  2. Reicht der freie Bestand, ist die Zeile «aus dem Lager» (art = 'lager'): keine Produktion auf Heute, kein Einkauf.
--  3. Reicht er nur teilweise, wird der Rest produziert und eingekauft (Menge = Rest).
--  5. Tabelle anlass_quelle: pro Zeile von Hand «aus dem Lager» oder «frisch produzieren»; ohne Eintrag automatisch.
--     Toleranz statt Warnung (Dominik 05.12.): keine Sperre, keine Meldung, wenn von Hand übersteuert wird.
--
-- Nur Kleinanlässe (Produktion pro Anlass). Wellen der Saison bleiben, wie sie sind.
-- Views und Funktionen werden wie in früheren Migrationen per Textersatz angepasst; trifft ein Ersatz nicht, bricht die
-- Migration ab.

-- 1. Wahl von Hand -------------------------------------------------------------------------------------------------------
create table public.anlass_quelle (
  anlass_id     uuid not null references public.anlass(id) on delete cascade,
  komponente_id uuid not null references public.komponente(id) on delete cascade,
  quelle        text check (quelle in ('lager', 'frisch')),
  geaendert_am  timestamptz not null default now(),
  geaendert_von uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (anlass_id, komponente_id)
);
comment on table public.anlass_quelle is 'Woher eine Komponente eines Kleinanlasses kommt, von Hand übersteuert: lager = aus dem Lager, frisch = frisch produzieren, leer = automatisch (anlass_lager_anrechnung).';
create index on public.anlass_quelle (komponente_id);
create index on public.anlass_quelle (geaendert_von);

create function public.anlass_quelle_stempel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.geaendert_am := now();
  new.geaendert_von := auth.uid();
  return new;
end;
$$;
revoke execute on function public.anlass_quelle_stempel() from public, anon, authenticated;
create trigger anlass_quelle_stempel before insert or update on public.anlass_quelle
  for each row execute function public.anlass_quelle_stempel();

alter table public.anlass_quelle enable row level security;
create policy lesen on public.anlass_quelle for select to authenticated using (not (select public.ist_scannen()));
create policy anlegen on public.anlass_quelle for insert to authenticated with check ((select public.ist_planer()));
create policy aendern on public.anlass_quelle for update to authenticated using ((select public.ist_planer())) with check ((select public.ist_planer()));
create policy loeschen on public.anlass_quelle for delete to authenticated using ((select public.ist_planer()));
revoke all on public.anlass_quelle from anon;

-- 2. Anrechnung --------------------------------------------------------------------------------------------------------
create view public.anlass_lager_anrechnung
with (security_invoker = true)
as
with anl as materialized (
  select a.id, (select min(s.datum) from public.service s where s.anlass_id = a.id) as datum
  from public.anlass a
  where a.produktion = 'anlass' and a.status = 'bestaetigt'
), bestand as materialized (
  -- Beutel im Lager (nicht in einer Kiste, nicht abgelaufen) nach Herkunft: Welle, Kleinanlass oder frei
  -- (Lagerproduktion, Anfangsbestand). herkunft = Schlüssel aus Saison, Welle und Anlass der Charge.
  select e.produkt_id, e.einheit, concat_ws('|', c.saison_id, c.welle_nr, c.anlass_id) as herkunft,
         e.verbrauchen_bis, sum(e.menge) as menge
  from public.lager_einheit e
  join public.charge c on c.id = e.charge_id
  where e.zustand = 'im_lager' and not e.abgelaufen and e.menge is not null and e.produkt_id is not null
  group by e.produkt_id, e.einheit, c.saison_id, c.welle_nr, c.anlass_id, e.verbrauchen_bis
), pla as materialized (
  -- Produktionsliste der Kleinanlässe, die noch kommen.
  select p.anlass_id, n.datum, p.komponente_id, k.produkt_id, k.ab_lager, k.produktion = array['Minute'] as nur_vor_ort,
         p.status, p.einheit_total, p.menge_total
  from public.produktionsliste_anlass p
  join anl n on n.id = p.anlass_id
  join public.komponente k on k.id = p.komponente_id
  where n.datum is null or n.datum >= current_date
), verplant_bedarf as materialized (
  -- Wofür der Bestand einer Herkunft noch gebraucht wird: Welle = Bedarf ihrer Services ab heute (oder ohne Datum),
  -- Kleinanlass = sein eigener Bedarf, solange er noch kommt.
  select concat_ws('|', w.saison_id, w.welle_nr) as herkunft, k.produkt_id, w.einheit_total as einheit, sum(w.menge) as bedarf
  from public.bedarf_service_welle w
  join public.komponente k on k.id = w.komponente_id
  where k.produkt_id is not null and (w.datum is null or w.datum >= current_date)
  group by w.saison_id, w.welle_nr, k.produkt_id, w.einheit_total
  union all
  select p.anlass_id::text, p.produkt_id, p.einheit_total, sum(p.menge_total)
  from pla p
  where p.produkt_id is not null
  group by p.anlass_id, p.produkt_id, p.einheit_total
), gepackt as materialized (
  -- Beutel, die schon in einer Kiste liegen, decken einen Teil dieses Bedarfs.
  select c.produkt_id, e.einheit, concat_ws('|', c.saison_id, c.welle_nr, c.anlass_id) as herkunft, sum(e.menge) as menge
  from public.lagereinheit e
  join public.charge c on c.id = e.charge_id
  where e.zustand = 'in_kiste'
  group by c.produkt_id, e.einheit, c.saison_id, c.welle_nr, c.anlass_id
), herkunft as materialized (
  -- Pro Herkunft: Bestand und davon noch verplant (offener Bedarf minus Gepacktes, höchstens der Bestand).
  -- Lagerproduktion und Anfangsbestand (Schlüssel leer) sind nie verplant.
  select h.produkt_id, h.einheit, h.herkunft, h.bestand,
         case when h.herkunft = '' then 0
              else least(h.bestand, greatest(coalesce(v.bedarf, 0) - coalesce(g.menge, 0), 0)) end as verplant
  from (select produkt_id, einheit, herkunft, sum(menge) as bestand from bestand group by produkt_id, einheit, herkunft) h
  left join (select herkunft, produkt_id, einheit, sum(bedarf) as bedarf from verplant_bedarf group by herkunft, produkt_id, einheit) v
    on v.herkunft = h.herkunft and v.produkt_id = h.produkt_id and v.einheit = h.einheit
  left join gepackt g on g.herkunft = h.herkunft and g.produkt_id = h.produkt_id and g.einheit = h.einheit
), kandidat as materialized (
  -- Zeilen eines Kleinanlasses, die aus dem Lager kommen können: Eigenproduktion mit Produkt, nicht nur vor Ort,
  -- noch nicht abgehakt und nicht schon für den Anlass selbst produziert.
  select p.anlass_id, p.datum, p.komponente_id, p.produkt_id, p.einheit_total as einheit, p.menge_total as bedarf, q.quelle as wahl
  from pla p
  left join public.anlass_quelle q on q.anlass_id = p.anlass_id and q.komponente_id = p.komponente_id
  left join public.produktion_aufgabe_anlass t on t.anlass_id = p.anlass_id and t.komponente_id = p.komponente_id
  where p.status = 'ok' and not p.ab_lager and not p.nur_vor_ort and p.produkt_id is not null and p.menge_total > 0 and t.erledigt_am is null
    and not exists (select 1 from public.charge c where c.anlass_id = p.anlass_id and c.komponente_id = p.komponente_id)
), haltbar as materialized (
  -- Pro Zeile und Herkunft: Bestand, der bis zum Anlass haltbar ist.
  select d.anlass_id, d.komponente_id, d.einheit, b.herkunft, sum(b.menge) as menge
  from kandidat d
  join bestand b on b.produkt_id = d.produkt_id and b.einheit = d.einheit and (d.datum is null or b.verbrauchen_bis >= d.datum)
  group by d.anlass_id, d.komponente_id, d.einheit, b.herkunft
), frei as materialized (
  -- Frei am Anlass = haltbarer Bestand minus Verplantes, pro Herkunft nie unter 0. Vorsichtig gerechnet: das Verplante
  -- nimmt zuerst die lange haltbaren Beutel.
  select d.anlass_id, d.datum, d.komponente_id, d.produkt_id, d.einheit, d.bedarf, d.wahl,
         coalesce(sum(h.bestand), 0) as bestand, coalesce(sum(h.verplant), 0) as verplant,
         coalesce(sum(greatest(coalesce(x.menge, 0) - h.verplant, 0)), 0) as frei
  from kandidat d
  left join herkunft h on h.produkt_id = d.produkt_id and h.einheit = d.einheit
  left join haltbar x on x.anlass_id = d.anlass_id and x.komponente_id = d.komponente_id and x.einheit = d.einheit and x.herkunft = h.herkunft
  group by d.anlass_id, d.datum, d.komponente_id, d.produkt_id, d.einheit, d.bedarf, d.wahl
), ergebnis as materialized (
  -- Frühere Kleinanlässe greifen zuerst auf den freien Bestand zu (vorher = ihr Bedarf, ausser «frisch produzieren»).
  select r.*,
         case when r.wahl = 'frisch' then 0
              when r.wahl = 'lager' then r.bedarf
              else greatest(least(r.bedarf, r.frei - r.vorher), 0) end as aus_lager
  from (
    select f.*, coalesce(sum(f.bedarf) filter (where f.wahl is distinct from 'frisch')
             over (partition by f.produkt_id, f.einheit order by f.datum nulls last, f.anlass_id, f.komponente_id
                   rows between unbounded preceding and 1 preceding), 0) as vorher
    from frei f
  ) r
)
select e.anlass_id, e.komponente_id, e.einheit, e.produkt_id,
       round(e.bedarf, 3) as menge_bedarf,
       round(e.aus_lager, 3) as menge_aus_lager,
       round(e.bedarf - e.aus_lager, 3) as menge_rest,
       e.wahl,
       case when e.wahl = 'frisch' then 'frisch'
            when e.wahl = 'lager' or e.aus_lager >= e.bedarf then 'lager'
            when e.aus_lager > 0 then 'teilweise' end as ergebnis,
       round(e.bestand, 3) as menge_im_lager, round(e.verplant, 3) as menge_verplant, round(greatest(e.frei - e.vorher, 0), 3) as menge_frei,
       concat_ws('; ',
         'Bedarf ' || trim_scale(round(e.bedarf, 3)) || ' ' || e.einheit,
         'im Lager ' || trim_scale(round(e.bestand, 3)) || ' ' || e.einheit
           || ', davon für Wellen und andere Anlässe verplant ' || trim_scale(round(e.verplant, 3)) || ' ' || e.einheit,
         'frei und haltbar ' || coalesce('bis mindestens ' || to_char(e.datum, 'DD.MM.YYYY'), '(Anlass ohne Datum)') || ': '
           || trim_scale(round(greatest(e.frei, 0), 3)) || ' ' || e.einheit,
         case when e.vorher > 0 then 'davon gehen ' || trim_scale(round(least(e.vorher, e.frei), 3)) || ' ' || e.einheit || ' an frühere Anlässe' end,
         case when e.wahl = 'frisch' then 'von Hand: frisch produzieren'
              when e.wahl = 'lager' then 'von Hand: aus dem Lager'
              when e.aus_lager >= e.bedarf then 'ganz aus dem Lager'
              when e.aus_lager > 0 then trim_scale(round(e.aus_lager, 3)) || ' ' || e.einheit || ' aus dem Lager, Rest '
                   || trim_scale(round(e.bedarf - e.aus_lager, 3)) || ' ' || e.einheit || ' produzieren'
              else 'nicht genug frei: produzieren' end
       ) as herleitung
from ergebnis e;

comment on view public.anlass_lager_anrechnung is 'Lager im Kleinanlass anrechnen (14.12.2026): pro Anlass und Komponente Bedarf, freier und bis zum Anlass haltbarer Bestand, Menge aus dem Lager, Rest zum Produzieren. ergebnis: lager, teilweise, frisch (von Hand) oder leer (produzieren).';
grant select on public.anlass_lager_anrechnung to authenticated;
revoke all on public.anlass_lager_anrechnung from anon;

-- 3. Checkliste, Einkauf und Etiketten der Kleinanlässe ----------------------------------------------------------------
do $$
declare
  v_def text;
  v_neu text;
begin
  -- Checkliste: art 'lager', Menge = Rest bei «teilweise», Angaben zum Lager am Ende
  v_def := pg_get_viewdef('public.produktion_checkliste_anlass'::regclass);
  v_neu := replace(v_def, $a$            ELSE 'ok'::text
        END AS art,$a$, $a$            WHEN la.ergebnis = 'lager'::text THEN 'lager'::text
            ELSE 'ok'::text
        END AS art,$a$);
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: art nicht gefunden'; end if;
  v_def := v_neu;
  v_neu := replace(v_def, 'round(p.menge_total, 3) AS menge,', $a$round(
        CASE
            WHEN la.ergebnis = 'teilweise'::text THEN la.menge_rest
            ELSE p.menge_total
        END, 3) AS menge,$a$);
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: menge nicht gefunden'; end if;
  v_def := v_neu;
  v_neu := replace(v_def, 'n.status AS anlass_status' || chr(10) || '   FROM ', $a$n.status AS anlass_status,
    la.menge_bedarf,
    la.menge_aus_lager,
    la.wahl AS lager_wahl,
    la.ergebnis AS lager_ergebnis,
    la.herleitung AS lager_herleitung
   FROM $a$);
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: anlass_status nicht gefunden'; end if;
  v_def := v_neu;
  v_neu := replace(v_def, '(t.komponente_id = p.komponente_id))));', $a$(t.komponente_id = p.komponente_id)))))
     LEFT JOIN anlass_lager_anrechnung la ON (((la.anlass_id = n.id) AND (la.komponente_id = p.komponente_id) AND (la.einheit = p.einheit_total)));$a$);
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: Join nicht gefunden'; end if;
  -- Die äussere Klammer um FROM muss eine mehr haben, weil eine Verknüpfung dazukommt.
  v_def := v_neu;
  v_neu := replace(v_def, '   FROM (((anl n', '   FROM ((((anl n');
  if v_neu = v_def then raise exception 'produktion_checkliste_anlass: FROM nicht gefunden'; end if;
  execute 'create or replace view public.produktion_checkliste_anlass with (security_invoker = true) as ' || v_neu;

  -- Einkauf: «aus dem Lager» fällt weg, «teilweise» nur der Rest
  v_def := pg_get_viewdef('public.einkauf_bedarf'::regclass);
  v_neu := replace(v_def, $a$    b.menge
   FROM (bedarf b
     CROSS JOIN e)
  WHERE (NOT (EXISTS$a$, $a$        CASE
            WHEN la.ergebnis = 'teilweise'::text THEN la.menge_rest
            ELSE b.menge
        END AS menge
   FROM ((bedarf b
     CROSS JOIN e)
     LEFT JOIN anlass_lager_anrechnung la ON (((b.bezug_typ = 'kleinanlass'::text) AND ((la.anlass_id)::text = substr(b.bezug_id, 13)) AND (la.komponente_id = b.komponente_id) AND (la.einheit = b.einheit))))
  WHERE (la.ergebnis IS DISTINCT FROM 'lager'::text) AND (NOT (EXISTS$a$);
  if v_neu = v_def then raise exception 'einkauf_bedarf: Schluss nicht gefunden'; end if;
  execute 'create or replace view public.einkauf_bedarf with (security_invoker = true) as ' || v_neu;

  -- Etiketten: bei «teilweise» nur für den Rest
  v_def := pg_get_viewdef('public.etikett_vorschlag_anlass'::regclass);
  v_neu := replace(v_def, 'FROM (((produktionsliste_anlass p_1', $a$FROM (((( SELECT pl.anlass_id,
                    pl.komponente_id,
                    pl.einheit_total,
                        CASE
                            WHEN la.ergebnis = 'teilweise'::text THEN la.menge_rest
                            ELSE pl.menge_total
                        END AS menge_total,
                    pl.zeilen_ohne_menge
                   FROM (produktionsliste_anlass pl
                     LEFT JOIN anlass_lager_anrechnung la ON (((la.anlass_id = pl.anlass_id) AND (la.komponente_id = pl.komponente_id) AND (la.einheit = pl.einheit_total))))) p_1$a$);
  if v_neu = v_def then raise exception 'etikett_vorschlag_anlass: produktionsliste_anlass nicht gefunden'; end if;
  execute 'create or replace view public.etikett_vorschlag_anlass with (security_invoker = true) as ' || v_neu;
end;
$$;

comment on column public.produktion_checkliste_anlass.menge is 'Zu produzierende Menge: Bedarf des Anlasses, bei «teilweise aus dem Lager» nur der Rest (anlass_lager_anrechnung).';
comment on column public.produktion_checkliste_anlass.menge_bedarf is 'Bedarf des Anlasses, wenn die Zeile auf Lager geprüft wurde (sonst leer, dann gilt menge).';
comment on column public.produktion_checkliste_anlass.menge_aus_lager is 'Menge aus dem Lager (frei und haltbar bis zum Anlass).';
comment on column public.produktion_checkliste_anlass.lager_wahl is 'Von Hand: lager oder frisch (anlass_quelle); leer = automatisch.';
comment on column public.produktion_checkliste_anlass.lager_ergebnis is 'lager, teilweise, frisch oder leer (produzieren).';
comment on column public.produktion_checkliste_anlass.lager_herleitung is 'Herleitung: Bedarf, Bestand, verplant, frei und haltbar, Ergebnis.';
