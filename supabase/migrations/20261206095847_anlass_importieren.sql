-- Anlass aus PDF (Etappe 3 von «Anlässe in der App erstellen und bearbeiten», Entscheid Dominik 05.12.2026: feste
-- Leseregeln für MEP-Sheet und Auftragsbestätigung aus Bp Event, keine KI).
--
-- Die App liest das PDF im Browser (lib/bp-import.ts), der Planer prüft die Gerichte und übergibt das Ergebnis hier.
-- anlass_importieren legt alles in einem Schritt an (ganz oder gar nicht):
--   * Anlass, Menülinie «Menü» und Service über anlass_anlegen (Rechte und Prüfungen von dort);
--   * bemerkung mit der Herkunft («Aus MEP-Sheet (Bp Event); …»);
--   * je Gericht: mit gericht_id über menuelinie_gericht_hinzufuegen (Komponenten und Mengen aus dem Katalog),
--     sonst menuelinie_gericht_eigen (eigenes Gericht, Komponenten danach im Anlass erfassen).
-- p_gerichte: [{ "gericht_id": uuid|null, "bezeichnung": text, "gang": text, "anteil": 0..1 }]

create function public.anlass_importieren(p_kopf jsonb, p_gerichte jsonb default '[]'::jsonb)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_anlass uuid;
  v_linie uuid;
  v_g jsonb;
  v_mg uuid;
begin
  if jsonb_typeof(coalesce(p_gerichte, '[]'::jsonb)) <> 'array' then
    raise exception 'Gerichte als Liste übergeben' using errcode = '22023';
  end if;

  v_anlass := anlass_anlegen(
    p_kopf->>'name',
    nullif(p_kopf->>'datum', '')::date,
    nullif(p_kopf->>'gaeste', '')::integer,
    coalesce(nullif(p_kopf->>'produktion', ''), 'anlass'),
    nullif(p_kopf->>'saison_id', '')::uuid,
    p_kopf->>'kunde',
    p_kopf->>'ort',
    coalesce(nullif(p_kopf->>'status', ''), 'bestaetigt')
  );

  update anlass set bemerkung = nullif(btrim(p_kopf->>'bemerkung'), '') where id = v_anlass;
  select id into v_linie from menuelinie where anlass_id = v_anlass;

  for v_g in select value from jsonb_array_elements(coalesce(p_gerichte, '[]'::jsonb)) loop
    if nullif(v_g->>'gericht_id', '') is not null then
      v_mg := menuelinie_gericht_hinzufuegen(v_linie, (v_g->>'gericht_id')::uuid, coalesce((v_g->>'anteil')::numeric, 1));
      -- Bezeichnung aus dem PDF behalten, wenn sie abweicht (Beschreibung, Geschirr); Gang wie gewählt.
      update menuelinie_gericht
      set bezeichnung = coalesce(nullif(btrim(v_g->>'bezeichnung'), ''), bezeichnung),
          gang = coalesce(nullif(btrim(v_g->>'gang'), ''), gang)
      where id = v_mg;
    else
      perform menuelinie_gericht_eigen(v_linie, v_g->>'bezeichnung', v_g->>'gang', coalesce((v_g->>'anteil')::numeric, 1));
    end if;
  end loop;

  return v_anlass;
end
$$;
comment on function public.anlass_importieren(jsonb, jsonb) is
  'Anlass aus PDF (Bp Event) in einem Schritt: anlass_anlegen, bemerkung, Gerichte aus Katalog oder eigene. Nur Planer/Admin (über anlass_anlegen).';
revoke execute on function public.anlass_importieren(jsonb, jsonb) from public, anon;
grant execute on function public.anlass_importieren(jsonb, jsonb) to authenticated;
