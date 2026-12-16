-- Dominik 16.12.2026: keine Excel-Angaben mehr in der App. Die Bemerkung von «Frisch» erscheint im Bearbeiten-Fenster
-- der Systemzuteilung; Hinweis auf die Excel entfernt, Inhalt bleibt.
update public.produktionssystem
set bemerkung = 'Annahme Dominik 18.11.2026, pro Komponente mit Lagerung Tage anpassen'
where code = 'Frisch' and bemerkung like 'nicht aus der Excel:%';
