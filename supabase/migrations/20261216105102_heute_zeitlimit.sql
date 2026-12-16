-- «Heute» lädt nicht: Zeitlimit pro Funktion (16.12.2026)
--
-- Befund 16.12.2026 10:44–10:48: 31 von 40 Aufrufen von tagesliste_mit_summen brachen mit «statement timeout» ab.
-- Für die Rolle authenticated gilt 8 s. tagesliste_mit_summen braucht inzwischen allein rund 6 s (mehr Anlässe,
-- WEF-Menülinien, Lounges); sobald mehrere Geräte gleichzeitig laden, kippt es über 8 s, und die App-Wiederholung
-- erhöht die Last zusätzlich.
--
-- Lösung: Nur diese Lesefunktionen dürfen länger laufen (Standard-PostgreSQL «ALTER FUNCTION … SET», PostgREST
-- übernimmt den Wert für RPC-Aufrufe). Alle anderen Abfragen behalten 8 s. Schneller rechnen folgt separat.

alter function public.tagesliste(date) set statement_timeout = '30s';
alter function public.tagesliste_buendel(date) set statement_timeout = '30s';
alter function public.tagesliste_mit_summen(date) set statement_timeout = '30s';
alter function public.einkauf_tag(date) set statement_timeout = '30s';

notify pgrst, 'reload schema';
