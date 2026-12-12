-- «Heute»: Etiketten und Packen auch von Hand abhaken (10.12.2026)
--
-- Wunsch Dominik: Bei kleineren Anlässen und Nachproduktionen sind Etiketten schon gedruckt
-- bzw. alles gepackt, ohne dass der Planer es weiss. Die Zeilen «Etiketten» und «Packen»
-- lassen sich deshalb jetzt auch von Hand abhaken (Tabelle tagesaufgabe_erledigt, gleich wie
-- Routinen). Das automatische Erledigen (alle Beutel mit Etikett, alle Packlisten-Positionen
-- abgehakt) gilt weiterhin.
--
-- Umsetzung per Textersatz der bestehenden Definition.

do $$
declare
  d text := pg_get_functiondef('public.tagesliste(date)'::regprocedure);
  n int := length(d);
begin
  -- Etiketten
  d := replace(d,
    E'       null, null, null, e.produziert_am,\n       ''offen'', null, null, e.saison_id,',
    E'       null, null, null, e.produziert_am,\n       case when te.tag is not null then ''erledigt'' else ''offen'' end, te.erledigt_am, ''tagesaufgabe'', e.saison_id,');
  d := replace(d,
    E'''Beutel laut Etiketten-Vorschlag minus schon erstellte Etiketten''\nfrom etiketten e\n',
    E'''Beutel laut Etiketten-Vorschlag minus schon erstellte Etiketten; von Hand abhaken, wenn die Etiketten anders gedruckt wurden''\nfrom etiketten e\nleft join tagesaufgabe_erledigt te on te.tag = e.produziert_am and te.schluessel = e.schluessel\n');
  -- Packen
  d := replace(d,
    E'       case when p.positionen > 0 and p.erledigt >= p.positionen then ''erledigt'' else ''offen'' end,\n       null, null, null, p.anlass_id, null, null,',
    E'       case when te.tag is not null or (p.positionen > 0 and p.erledigt >= p.positionen) then ''erledigt'' else ''offen'' end,\n       te.erledigt_am, ''tagesaufgabe'', null, p.anlass_id, null, null,');
  d := replace(d,
    E'       p.herleitung\nfrom plf p\njoin services s on s.id = p.service_id\n',
    E'       concat_ws(''; '', p.herleitung, ''von Hand abhaken, wenn ohne Packliste gepackt'')\nfrom plf p\njoin services s on s.id = p.service_id\nleft join tagesaufgabe_erledigt te on te.tag = p.datum and te.schluessel = ''packen|'' || p.service_id\n');
  if (length(d) - length(replace(d, 'tagesaufgabe_erledigt te', ''))) / length('tagesaufgabe_erledigt te') <> 2
     or position('te.erledigt_am, ''tagesaufgabe'', e.saison_id' in d) = 0
     or position('te.erledigt_am, ''tagesaufgabe'', null, p.anlass_id' in d) = 0 then
    raise exception 'tagesliste: Ersatz nicht gefunden';
  end if;
  execute d;
end $$;
