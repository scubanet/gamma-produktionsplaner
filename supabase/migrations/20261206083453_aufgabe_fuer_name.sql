-- Aufgaben für Personen ohne Zugang, z. B. Freelancer (Entscheid Dominik 06.12.2026: «Ja, mit freiem Namen»).
-- Die Aufgabe bleibt bei der Person, die sie notiert (user_id), und erscheint dort als «für David». Abhaken tut sie selbst.
alter table public.persoenliche_aufgabe
  add column fuer_name text check (fuer_name is null or length(btrim(fuer_name)) between 1 and 80);
comment on column public.persoenliche_aufgabe.fuer_name is 'Für eine Person ohne Zugang (z. B. Freelancer). Die Aufgabe bleibt bei user_id, angezeigt als «für <Name>». Entscheid Dominik 06.12.2026.';
