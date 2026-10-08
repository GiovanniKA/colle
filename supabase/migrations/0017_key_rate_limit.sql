-- Limite de tentativas com chave errada: no máximo 10 por minuto por endereço de internet (IP).
-- Passou disso, toda conferência de chave daquele IP é recusada até o minuto virar, até com a
-- chave certa (senão o atacante continuaria testando).
--
-- A contagem fica em sequências do Postgres porque setval() não é desfeito quando a função
-- dá erro (uma linha numa tabela seria apagada junto com o erro "Chave inválida").
-- Cada IP cai num de 64 contadores; o valor guarda minuto * 1000 + tentativas nesse minuto.

do $$
begin
  for i in 0..63 loop
    execute format('create sequence key_fail_%s', i);
    execute format('revoke all on sequence key_fail_%s from public, anon, authenticated', i);
  end loop;
end $$;

create or replace function check_access(p_key text) returns boolean
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_ip text := coalesce(
    split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1), '');
  v_seq regclass := format('key_fail_%s', abs(hashtext(v_ip)) % 64)::regclass;
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60);
  v_last bigint := coalesce(pg_sequence_last_value(v_seq), 0);
  v_fails bigint := case when v_last / 1000 = v_minute then v_last % 1000 else 0 end;
begin
  if v_fails >= 10 then
    raise exception 'Muitas tentativas. Espere um minuto e tente de novo.' using errcode = '54000';
  end if;
  if exists (select 1 from app_access where key_hash = _key_hash(p_key)) then
    return true;
  end if;
  perform setval(v_seq, v_minute * 1000 + v_fails + 1);
  return false;
end $$;

-- Funções "só de leitura" (stable) rodam numa transação que não pode gravar nada, nem o
-- contador. Passam a volatile; para quem usa, nada muda.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.provolatile = 's' and 'p_key' = any(p.proargnames)
  loop
    execute format('alter function %s volatile', f);
  end loop;
end $$;

revoke execute on function check_access(text) from public, authenticated;
grant execute on function check_access(text) to anon;
