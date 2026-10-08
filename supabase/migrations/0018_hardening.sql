-- Reforços apontados pelo verificador de segurança do Supabase (nada muda para o app).

-- Funções sem caminho de busca fixo: alguém com permissão de criar objetos poderia pôr uma
-- tabela/função falsa num esquema que viesse antes de "public". Fixamos em public.
alter function _key_hash(text) set search_path = public;
alter function new_access_key() set search_path = public;
alter function _liga_name(text) set search_path = public;
alter function _card_name_key(text) set search_path = public;
alter function _condition_rank(text) set search_path = public;
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('_variant_exists', '_sell_copies', '_add_copies', '_allocate')
  loop
    execute format('alter function %s set search_path = public', f);
  end loop;
end $$;

-- rls_auto_enable é criada pelo Supabase (liga a proteção em toda tabela nova). Ninguém de fora
-- precisa chamá-la; o gatilho continua funcionando sem essa permissão.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
