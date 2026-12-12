-- Lagerort pro Produkt und Standort von Kiste, Palette und Rollwagen (12.12.2026).
-- Wunsch Dominik (12.12.2026): «für die Lagerung zusätzlich die Möglichkeit, einen Lagerort jedem Produkt zuzuteilen».
-- Vorschlag freigegeben 12.12.2026 («Die Karte kannst du auch bauen für den Lagerort»). Entscheide dabei:
--   * Ein fester Standard-Lagerort pro Produkt. Einzelne Produkte liegen in der Küche im Anbruch: das ist kein Fehler,
--     das System meldet dazu nichts.
--   * Kein Regal oder Fach, nur der Raum.
--   * Lagerort NICHT auf das Beutel-Etikett: der Ort soll sich ändern lassen, ohne neu zu drucken.
--   * Gepackte Kisten, Paletten und Rollwagen bekommen freiwillig einen Standort aus derselben Liste (Scan-App,
--     «Gerne» Dominik 12.12.2026). Nicht auf das Etikett.
--   * Die Lagerorte sind die Kühlstellen der Temperaturkontrolle: ein Raum wird einmal geführt, fürs Messen und fürs
--     Lagern. Die 10 Orte (Kühlraum Küche, Tiefkühler Küche, 4 Kühlzellen kalte Küche, 3 Container, Economat) wurden
--     am 12.12.2026 auf Wunsch Dominik als Daten erfasst, nicht in dieser Migration.
--   * Ein Ort, der nicht zur Lagerung passt (z.B. TK-Produkt im Kühlraum), ist erlaubt: kein Prüfhinweis, keine Sperre.
--
--  1. kuehlstelle: lesbar auch für «Scannen» (Namen der Orte in der Scan-App)
--  2. produkt.lagerort_id, kiste.lagerort_id
--  3. kiste_standort_setzen (Scan-App)
--  4. Views: komponente_zuteilung, lager_einheit, lager_bestand, ladeliste (neue Spalten am Ende),
--     packliste_position (Abteilung = Lagerort, sonst wie bisher die Lagerung)
--  5. tagesliste: «Aus dem Lager: … · <Lagerort>»

-- 1. Kühlstellen lesbar für alle Angemeldeten --------------------------------------------------------------------------
-- Bisher sah «Scannen» die Kühlstellen nicht. Die Namen der Räume braucht die Scan-App jetzt für Packliste und Standort.
-- Die Messungen (temperaturmessung) bleiben wie sie sind.
alter policy lesen on public.kuehlstelle using (true);

comment on table public.kuehlstelle is 'Raum oder Gerät, dessen Temperatur täglich kontrolliert wird, und zugleich Lagerort der Produkte (produkt.lagerort_id) und Standort von Kisten (kiste.lagerort_id). Grenzwerte gelten für neue Messungen; jede Messung hält die damaligen fest. Mit Messungen nicht löschbar, nur deaktivieren.';

-- 2. Spalten -----------------------------------------------------------------------------------------------------------
alter table public.produkt add column lagerort_id uuid references public.kuehlstelle(id) on delete set null;
comment on column public.produkt.lagerort_id is 'Standard-Lagerort (Kühlstelle) des Produkts. Leer = nicht zugeteilt. Steht nicht auf dem Etikett, damit er sich ohne Neudruck ändern lässt. Muss nicht zur Lagerung passen (kein Prüfhinweis).';
create index on public.produkt (lagerort_id);

alter table public.kiste add column lagerort_id uuid references public.kuehlstelle(id) on delete set null;
comment on column public.kiste.lagerort_id is 'Standort einer gepackten Kiste, Palette oder eines Rollwagens (freiwillig, Scan-App). Nur über kiste_standort_setzen.';
create index on public.kiste (lagerort_id);

-- 3. Standort in der Scan-App ------------------------------------------------------------------------------------------
create function public.kiste_standort_setzen(p_kiste text, p_lagerort uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_k kiste%rowtype;
  v_art text;
  v_ort text;
  v_titel text;
begin
  if not lager_recht('packen') then
    raise exception 'Keine Berechtigung zum Packen.' using errcode = '42501';
  end if;
  select * into v_k from kiste k where k.code = substring(upper(btrim(coalesce(p_kiste, ''))) from 'K-[A-HJKMNP-Z2-9]{6}') for update;
  if v_k.id is null then
    return jsonb_build_object('ergebnis', 'keine_kiste', 'farbe', 'rot', 'meldung', 'Kiste, Palette oder Rollwagen nicht gefunden.');
  end if;
  if p_lagerort is not null then
    select s.name into v_ort from kuehlstelle s where s.id = p_lagerort;
    if v_ort is null then
      return jsonb_build_object('ergebnis', 'kein_ort', 'farbe', 'rot', 'meldung', 'Diesen Lagerort gibt es nicht.');
    end if;
  end if;
  select g.art into v_art from gebinde g where g.id = v_k.gebinde_id;
  v_titel := kiste_titel(v_art, v_k.laufnummer);
  update kiste set lagerort_id = p_lagerort where id = v_k.id;
  return jsonb_build_object('ergebnis', 'standort', 'farbe', 'gruen',
                            'meldung', case when v_ort is null then v_titel || ': Standort entfernt.'
                                            else v_titel || ' steht jetzt in: ' || v_ort || '.' end);
end
$$;
comment on function public.kiste_standort_setzen(text, uuid) is 'Standort (Lagerort) einer Kiste, Palette oder eines Rollwagens setzen oder mit null entfernen. Recht «packen».';
revoke all on function public.kiste_standort_setzen(text, uuid) from public, anon;
grant execute on function public.kiste_standort_setzen(text, uuid) to authenticated;

-- 4. Views -------------------------------------------------------------------------------------------------------------
-- Wie in den Migrationen zur Tagesliste: die gespeicherte Definition wird gezielt ergänzt; findet sich eine Stelle
-- nicht, bricht die Migration ab und nichts ist geändert.
do $$
declare
  d text;
  n text;
begin
  -- komponente_zuteilung: Lagerort des Produkts (fürs Formular der Systemzuteilung).
  d := pg_get_viewdef('public.komponente_zuteilung'::regclass);
  n := replace(d, E'    posten\n   FROM komponente k;',
    E'    posten,\n    ( SELECT p.lagerort_id\n           FROM produkt p\n          WHERE (p.id = k.produkt_id)) AS lagerort_id\n   FROM komponente k;');
  if n = d then raise exception 'komponente_zuteilung: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.komponente_zuteilung with (security_invoker = true) as ' || n;

  -- lager_einheit: Lagerort des Produkts.
  d := pg_get_viewdef('public.lager_einheit'::regclass);
  n := replace(d, E'    (e.verbrauchen_bis_neu IS NOT NULL) AS datum_eigen\n   FROM ((((lagereinheit e',
    E'    (e.verbrauchen_bis_neu IS NOT NULL) AS datum_eigen,\n    p.lagerort_id,\n    ( SELECT s.name\n           FROM kuehlstelle s\n          WHERE (s.id = p.lagerort_id)) AS lagerort\n   FROM ((((lagereinheit e');
  if n = d then raise exception 'lager_einheit: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.lager_einheit with (security_invoker = true) as ' || n;

  -- lager_bestand: Lagerort pro Produkt (für Spalte, Filter und «Lagerort ändern»).
  d := pg_get_viewdef('public.lager_bestand'::regclass);
  n := replace(d, E'    string_agg(DISTINCT lagerung, \', \'::text) AS lagerung\n   FROM lager_einheit l',
    E'    string_agg(DISTINCT lagerung, \', \'::text) AS lagerung,\n'
    || E'    ( SELECT p.lagerort_id\n           FROM produkt p\n          WHERE (p.id = l.produkt_id)) AS lagerort_id,\n'
    || E'    ( SELECT s.name\n           FROM (produkt p\n             JOIN kuehlstelle s ON ((s.id = p.lagerort_id)))\n          WHERE (p.id = l.produkt_id)) AS lagerort\n'
    || E'   FROM lager_einheit l');
  if n = d then raise exception 'lager_bestand: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.lager_bestand with (security_invoker = true) as ' || n;

  -- ladeliste: Standort der Kiste, Palette oder des Rollwagens.
  d := pg_get_viewdef('public.ladeliste'::regclass);
  n := replace(d, E'    g.tara_kg\n   FROM ((etikett_kiste k',
    E'    g.tara_kg,\n'
    || E'    ( SELECT kk.lagerort_id\n           FROM kiste kk\n          WHERE (kk.id = k.kiste_id)) AS standort_id,\n'
    || E'    ( SELECT s.name\n           FROM (kiste kk\n             JOIN kuehlstelle s ON ((s.id = kk.lagerort_id)))\n          WHERE (kk.id = k.kiste_id)) AS standort\n'
    || E'   FROM ((etikett_kiste k');
  if n = d then raise exception 'ladeliste: Ersetzung nicht gefunden'; end if;
  execute 'create or replace view public.ladeliste with (security_invoker = true) as ' || n;

  -- packliste_position: Abteilung = Lagerort des Produkts (in der Reihenfolge der Kühlstellen), damit man pro Raum
  -- einmal läuft. Ohne Lagerort wie bisher nach Lagerung (0–2 °C, TK, Economat, ohne), hinter den Lagerorten.
  d := pg_get_viewdef('public.packliste_position'::regclass);
  n := replace(d, E'    b.sortierung AS abteilung_sortierung,',
    E'    COALESCE(( SELECT s.reihenfolge\n           FROM (produkt pp\n             JOIN kuehlstelle s ON ((s.id = pp.lagerort_id)))\n          WHERE (pp.id = b.produkt_id)), (100000 + b.sortierung)) AS abteilung_sortierung,');
  n := replace(n, E'    a.sortierung AS abteilung_sortierung,',
    E'    COALESCE(( SELECT s.reihenfolge\n           FROM (produkt pp\n             JOIN kuehlstelle s ON ((s.id = pp.lagerort_id)))\n          WHERE (pp.id = a.produkt_id)), (100000 + a.sortierung)) AS abteilung_sortierung,');
  n := replace(n, E'        CASE b.sortierung\n',
    E'    COALESCE(( SELECT s.name\n           FROM (produkt pp\n             JOIN kuehlstelle s ON ((s.id = pp.lagerort_id)))\n          WHERE (pp.id = b.produkt_id)),\n        CASE b.sortierung\n');
  n := replace(n, E'        CASE a.sortierung\n',
    E'    COALESCE(( SELECT s.name\n           FROM (produkt pp\n             JOIN kuehlstelle s ON ((s.id = pp.lagerort_id)))\n          WHERE (pp.id = a.produkt_id)),\n        CASE a.sortierung\n');
  n := replace(n, E'        END AS abteilung,', E'        END) AS abteilung,');
  if (length(n) - length(replace(n, 'JOIN kuehlstelle s', ''))) / length('JOIN kuehlstelle s') <> 4
     or (length(n) - length(replace(n, 'END) AS abteilung,', ''))) / length('END) AS abteilung,') <> 2 then
    raise exception 'packliste_position: Ersetzung nicht gefunden';
  end if;
  execute 'create or replace view public.packliste_position with (security_invoker = true) as ' || n;
end $$;

comment on column public.packliste_position.abteilung is 'Lagerort des Produkts (Kühlstelle); ohne Lagerort die Lagerung (0–2 °C, TK −18 °C, Economat, Ohne Lagerung).';
comment on column public.packliste_position.abteilung_sortierung is 'Reihenfolge der Kühlstelle; ohne Lagerort 100001–100009 (nach Lagerung), also hinter den Lagerorten.';

-- 5. Heute: Lagerort bei «Aus dem Lager» -------------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  n text;
begin
  n := replace(d,
    $r$'Aus dem Lager: ' || coalesce(x.produkt, '[Produkt]'),$r$,
    $r$'Aus dem Lager: ' || coalesce(x.produkt, '[Produkt]')
         || coalesce(' · ' || (select lo.name from produkt lp join kuehlstelle lo on lo.id = lp.lagerort_id where lp.id = x.produkt_id), ''),$r$);
  n := replace(n,
    $r$'Aus dem Lager: ' || sk.komponente,$r$,
    $r$'Aus dem Lager: ' || sk.komponente
         || coalesce(' · ' || (select lo.name from produkt lp join kuehlstelle lo on lo.id = lp.lagerort_id where lp.id = kl.produkt_id), ''),$r$);
  if (length(n) - length(replace(n, 'join kuehlstelle lo', ''))) / length('join kuehlstelle lo') <> 2 then
    raise exception 'tagesliste: Ersetzung nicht gefunden, Funktion unverändert';
  end if;
  execute n;
end $$;
