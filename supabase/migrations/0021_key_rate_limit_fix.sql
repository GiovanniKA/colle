-- Correções do limite de chaves erradas (0017), achadas pela revisão de segurança:
-- 1. Chamada "só leitura" (GET na API) não deixava gravar o contador: agora é recusada.
-- 2. O IP vinha do primeiro x-forwarded-for, que quem chama escreve como quiser. Agora vem do
--    cf-connecting-ip, que o Cloudflare (na frente do Supabase) preenche e não deixa falsificar.
-- 3. Pedidos ao mesmo tempo liam o mesmo número e contavam a menos: agora nextval soma sem perder.
-- E fecha a função temporária usada para conferir os cabeçalhos (não existe nos testes).

do $$
begin
  if to_regprocedure('_tmp_headers()') is not null then
    revoke execute on function _tmp_headers() from public, anon, authenticated;
  end if;
end $$;

create or replace function check_access(p_key text) returns boolean
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_ip text := coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', '');
  v_seq regclass := format('key_fail_%s', abs(hashtext(v_ip)) % 64)::regclass;
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60);
  v_last bigint := coalesce(pg_sequence_last_value(v_seq), 0);
  v_next bigint;
begin
  if current_setting('transaction_read_only') = 'on' then
    raise exception 'Pedido inválido' using errcode = '42501';
  end if;
  if v_last / 1000 = v_minute and v_last % 1000 >= 10 then
    raise exception 'Muitas tentativas. Espere um minuto e tente de novo.' using errcode = '54000';
  end if;
  if exists (select 1 from app_access where key_hash = _key_hash(p_key)) then
    return true;
  end if;
  v_next := nextval(v_seq);
  if v_next / 1000 <> v_minute then
    perform setval(v_seq, v_minute * 1000 + 1); -- minuto novo: recomeça a contar
  end if;
  return false;
end $$;
