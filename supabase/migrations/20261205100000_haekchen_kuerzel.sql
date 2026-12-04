-- Kürzel beim Abhaken (Durchsicht 04.12.2026, Punkt S6; Auftrag Dominik 04.12.2026).
--
-- Auf geteilten iPads mit einem Küchen-Zugang steht in erledigt_von immer derselbe Benutzer. Neu trägt jedes Häkchen
-- auf «Heute» und im Küchenpass das Kürzel der Person, die abgehakt hat (wie das Visum bei der Temperaturkontrolle).
-- Das Kürzel ist freiwillig in der Datenbank (alte Häkchen haben keines); die App verlangt es beim Abhaken.
--
--  1. Spalte kuerzel an produktion_aufgabe, produktion_aufgabe_anlass, tagesaufgabe_erledigt, produktion_termin
--  2. Kürzel leeren, wenn ein Häkchen zurückgenommen wird
--  3. termin_erledigen(termin, kuerzel): wie termin_erledigen(termin), mit Kürzel am Termin und an der abgehakten Zeile

-- 1. Spalten ---------------------------------------------------------------------------------------------------------
alter table public.produktion_aufgabe add column kuerzel text check (kuerzel is null or char_length(kuerzel) between 1 and 6);
alter table public.produktion_aufgabe_anlass add column kuerzel text check (kuerzel is null or char_length(kuerzel) between 1 and 6);
alter table public.tagesaufgabe_erledigt add column kuerzel text check (kuerzel is null or char_length(kuerzel) between 1 and 6);
alter table public.produktion_termin add column kuerzel text check (kuerzel is null or char_length(kuerzel) between 1 and 6);
comment on column public.produktion_aufgabe.kuerzel is 'Kürzel der Person, die abgehakt hat (geteilte iPads). Leer bei alten Häkchen und wenn zurückgenommen.';
comment on column public.produktion_aufgabe_anlass.kuerzel is 'Kürzel der Person, die abgehakt hat (geteilte iPads).';
comment on column public.tagesaufgabe_erledigt.kuerzel is 'Kürzel der Person, die abgehakt hat (geteilte iPads).';
comment on column public.produktion_termin.kuerzel is 'Kürzel der Person, die den Termin erledigt hat (geteilte iPads).';

-- 2. Zurücknehmen leert das Kürzel -----------------------------------------------------------------------------------
-- Trigger feuern in der Reihenfolge ihrer Namen: «zz» läuft nach «kueche» und «stempel».
create function public.haekchen_kuerzel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.erledigt_am is null then
    new.kuerzel := null;
  elsif new.kuerzel is not null then
    new.kuerzel := upper(btrim(new.kuerzel));
    if new.kuerzel = '' then new.kuerzel := null; end if;
  end if;
  return new;
end;
$$;
comment on function public.haekchen_kuerzel() is 'Kürzel gross und ohne Leerzeichen; leer, sobald erledigt_am leer ist.';
revoke execute on function public.haekchen_kuerzel() from public, anon, authenticated;

create trigger zz_kuerzel before insert or update on public.produktion_aufgabe
  for each row execute function public.haekchen_kuerzel();
create trigger zz_kuerzel before insert or update on public.produktion_aufgabe_anlass
  for each row execute function public.haekchen_kuerzel();
create trigger zz_kuerzel before insert or update on public.produktion_termin
  for each row execute function public.haekchen_kuerzel();

-- tagesaufgabe_erledigt hat kein erledigt_am (die Zeile ist das Häkchen): nur gross schreiben.
create function public.tagesaufgabe_kuerzel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.kuerzel := nullif(upper(btrim(coalesce(new.kuerzel, ''))), '');
  return new;
end;
$$;
revoke execute on function public.tagesaufgabe_kuerzel() from public, anon, authenticated;
create trigger zz_kuerzel before insert or update on public.tagesaufgabe_erledigt
  for each row execute function public.tagesaufgabe_kuerzel();

-- 3. termin_erledigen mit Kürzel -------------------------------------------------------------------------------------
-- Ruft die bestehende Funktion auf (gleiche Rechte und Regeln) und trägt danach das Kürzel ein. Die Funktion ohne
-- Kürzel bleibt für ältere Stände der App.
create function public.termin_erledigen(p_termin uuid, p_kuerzel text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
  t produktion_termin%rowtype;
begin
  v := termin_erledigen(p_termin);
  if coalesce(btrim(p_kuerzel), '') = '' or (v ->> 'schon_erledigt') = 'true' then
    return v;
  end if;
  update produktion_termin set kuerzel = p_kuerzel where id = p_termin returning * into t;
  if t.zeile_abgehakt then
    if t.anlass_id is not null then
      update produktion_aufgabe_anlass set kuerzel = p_kuerzel where anlass_id = t.anlass_id and komponente_id = t.komponente_id and erledigt_am is not null;
    else
      update produktion_aufgabe set kuerzel = p_kuerzel where saison_id = t.saison_id and komponente_id = t.komponente_id and welle_nr = t.welle_nr and erledigt_am is not null;
    end if;
  end if;
  return v;
end
$$;
comment on function public.termin_erledigen(uuid, text) is 'Wie termin_erledigen(termin), dazu das Kürzel der Person am Termin und an der abgehakten Zeile.';
revoke execute on function public.termin_erledigen(uuid, text) from public, anon;
grant execute on function public.termin_erledigen(uuid, text) to authenticated;
