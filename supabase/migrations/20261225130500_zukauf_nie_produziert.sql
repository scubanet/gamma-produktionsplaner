-- Zukauf ist nie «produziert» (Hinweis Dominik 25.12.2026, Mep-Liste Servicebestellung 2: Milch und Mandelmilch).
-- anlass_produktionsstand prüfte «abgehakt» vor «Zukauf»: wurde eine Zukauf-Zeile im Küchenpass abgehakt, stand sie auf
-- der Mep-Liste und in «Stand pro Anlass» als produziert, samt Produktionsdatum. Neu bleibt sie Zukauf, ohne
-- Produktionsdatum; das Häkchen im Küchenpass bleibt und steht in der Herleitung.
-- Lagerware (ab_lager) bleibt wie bisher: sie kann selbst ans Lager produziert sein, abgehakt heisst dort produziert.
do $do$
declare
  d text := pg_get_viewdef('public.anlass_produktionsstand'::regclass, true);
  neu text;
begin
  neu := replace(d, $a$            WHEN z.erledigt THEN 'produziert'::text
$a$, $a$            WHEN z.art = 'zukauf'::text THEN 'zukauf'::text
            WHEN z.erledigt THEN 'produziert'::text
$a$);
  if neu = d then raise exception 'anlass_produktionsstand: Stelle «stand» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$        END AS stand,
    z.produziert_am,
$a$, $a$        END AS stand,
        CASE
            WHEN z.art = 'zukauf'::text THEN NULL::date
            ELSE z.produziert_am
        END AS produziert_am,
$a$);
  if neu = d then raise exception 'anlass_produktionsstand: Stelle «produziert_am» nicht gefunden'; end if;
  d := neu;
  neu := replace(d, $a$                    WHEN c.erledigt_am IS NOT NULL THEN 'Im Küchenpass abgehakt, produziert am '::text$a$,
    $a$                    WHEN c.erledigt_am IS NOT NULL AND c.art = 'zukauf'::text THEN 'Zukauf, im Küchenpass abgehakt am '::text || to_char(c.produziert_am::timestamp with time zone, 'DD.MM.YYYY'::text)
                    WHEN c.erledigt_am IS NOT NULL THEN 'Im Küchenpass abgehakt, produziert am '::text$a$);
  if neu = d then raise exception 'anlass_produktionsstand: Stelle «herleitung» nicht gefunden'; end if;
  execute 'create or replace view public.anlass_produktionsstand with (security_invoker = true) as ' || neu;
end
$do$;
