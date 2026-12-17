-- Regeln aus CLAUDE.md, die für jede neue Tabelle, View und Funktion gelten. Ein neuer Fehler fällt hier sofort auf.
begin;
select plan(5);

select is(
  (select string_agg(c.relname, ', ' order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity),
  null, 'Jede Tabelle in public hat Row Level Security');

select is(
  (select string_agg(c.relname, ', ' order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
     and not coalesce(c.reloptions::text[] && array['security_invoker=true', 'security_invoker=on'], false)),
  null, 'Jede View in public hat security_invoker = true');

select is(
  (select string_agg(co.conrelid::regclass || '.' || co.conname, ', ' order by 1) from pg_constraint co
   where co.contype = 'f' and co.connamespace = 'public'::regnamespace
     and not exists (
       select 1 from pg_index i
       where i.indrelid = co.conrelid
         and (i.indkey::int2[])[0:array_length(co.conkey, 1) - 1] @> co.conkey
         and co.conkey @> (i.indkey::int2[])[0:array_length(co.conkey, 1) - 1])),
  null, 'Jeder Fremdschlüssel hat einen Index');

select is(
  (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null, 'Jede SECURITY-DEFINER-Funktion hat einen festen search_path');

select ok(
  not has_schema_privilege('anon', 'importer', 'USAGE') and not has_schema_privilege('authenticated', 'importer', 'USAGE'),
  'Import-Funktionen (Schema importer) sind über die API nicht erreichbar');

select * from finish();
rollback;
