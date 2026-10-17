-- Limite de tentativas, decidido com o dono em 15/10 (vistoria):
-- A. A chave certa e o link certo da lojinha sempre entram: o limite só conta e só barra erros.
--    Antes, quem errasse 10 vezes num grupo de IPs trancava o grupo inteiro, até o dono.
-- B. Além dos 10 erros por minuto por grupo de IP, um teto geral de 200 erros por minuto somando
--    todos (freia quem tenta de muitos lugares ao mesmo tempo).
-- C. A mesma regra vale para o código da lojinha (shop_public).
-- Contadores: sequências com minuto * 1000 + erros daquele minuto (como na 0021).

create sequence key_fail_all;
revoke all on sequence key_fail_all from public, anon, authenticated;

create or replace function _attempts_guard() returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60);
  v_group bigint := coalesce(pg_sequence_last_value(_attempts_seq()), 0);
  v_all bigint := coalesce(pg_sequence_last_value('key_fail_all'), 0);
begin
  if current_setting('transaction_read_only') = 'on' then
    raise exception 'Pedido inválido' using errcode = '42501';
  end if;
  if (v_group / 1000 = v_minute and v_group % 1000 >= 10) or (v_all / 1000 = v_minute and v_all % 1000 >= 200) then
    raise exception 'Muitas tentativas. Espere um minuto e tente de novo.' using errcode = '54000';
  end if;
end $$;

create or replace function _attempts_failed() returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60);
  v_seq regclass;
begin
  foreach v_seq in array array[_attempts_seq(), 'key_fail_all'::regclass] loop
    if nextval(v_seq) / 1000 <> v_minute then
      perform setval(v_seq, v_minute * 1000 + 1); -- minuto novo: recomeça a contar
    end if;
  end loop;
end $$;

create or replace function check_access(p_key text) returns boolean
language plpgsql volatile security definer set search_path = public
as $$
begin
  if exists (select 1 from app_access where key_hash = _key_hash(p_key)) then
    return true; -- a chave certa nunca é barrada
  end if;
  perform _attempts_guard();
  perform _attempts_failed();
  return false;
end $$;

create or replace function shop_public(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_snapshot jsonb;
begin
  select snapshot into v_snapshot from shop_links
  where token_hash = _key_hash(coalesce(p_token, '')) and expires_at > now();
  if v_snapshot is null then
    perform _attempts_guard();
    perform _attempts_failed();
    raise exception 'Este link expirou ou não existe' using errcode = 'P0002';
  end if;
  return v_snapshot; -- o link certo nunca é barrado
end $$;
