export const DRIFT_SQL = `
select 'f:' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as k,
       md5(regexp_replace(pg_get_functiondef(p.oid), '\\s+', ' ', 'g')) as v
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
where n.nspname = 'public' and d.objid is null
union all
select 'c:' || table_name || '.' || column_name, data_type || coalesce(column_default, '') || is_nullable
from information_schema.columns where table_schema = 'public'
union all
select 'g:' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
       has_function_privilege('anon', p.oid, 'execute')::text || has_function_privilege('authenticated', p.oid, 'execute')::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
where n.nspname = 'public' and d.objid is null
union all
select 't:' || c.relname, c.relrowsecurity::text || has_table_privilege('anon', c.oid, 'select')::text || has_table_privilege('anon', c.oid, 'insert')::text
from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'v')
order by 1`
