-- Perfis, etapa 1 (17/10): base para uma segunda coleção com chave própria ("Revenda").
-- Desenho em docs/superpowers/specs/2026-10-17-perfis-design.md. Nada muda para o app: a chave de
-- hoje vira o perfil 1 e todos os dados de hoje ficam marcados como perfil 1. As funções passam a
-- filtrar por perfil nas próximas etapas.

create table profiles (
  id smallint primary key,
  name text not null check (length(btrim(name)) between 1 and 40),
  key_hash text not null unique,
  created_at timestamptz not null default now()
);
alter table profiles enable row level security;
revoke all on profiles from anon, authenticated;

-- O perfil 1 é o de hoje, com a chave de hoje (ou uma marca que nenhuma chave alcança, até a primeira).
insert into profiles (id, name, key_hash)
values (1, 'Pessoal', coalesce((select key_hash from app_access where id), 'sem chave ainda'));

-- A chave nova (só pelo SQL Editor) continua sendo a do perfil 1.
create or replace function new_access_key() returns text
language plpgsql set search_path = public
as $$
declare
  v_hex text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_key text := concat_ws('-', substr(v_hex, 1, 5), substr(v_hex, 6, 5), substr(v_hex, 33, 5), substr(v_hex, 38, 5));
begin
  insert into app_access (id, key_hash) values (true, _key_hash(v_key))
  on conflict (id) do update set key_hash = excluded.key_hash, updated_at = now();
  update profiles set key_hash = _key_hash(v_key) where id = 1;
  return v_key;
end $$;

-- Novo perfil, com a chave dele (aparece uma vez). Só pelo SQL Editor ou pelo coletor.
create function new_profile(p_name text) returns text
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_hex text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_key text := concat_ws('-', substr(v_hex, 1, 5), substr(v_hex, 6, 5), substr(v_hex, 33, 5), substr(v_hex, 38, 5));
begin
  insert into profiles (id, name, key_hash)
  values ((select coalesce(max(id), 0) + 1 from profiles), btrim(p_name), _key_hash(v_key));
  return v_key;
end $$;
revoke execute on function new_profile(text) from public, anon, authenticated;

create or replace function check_access(p_key text) returns boolean
language plpgsql volatile security definer set search_path = public
as $$
begin
  if exists (select 1 from profiles where key_hash = _key_hash(p_key)) then
    return true; -- a chave certa nunca é barrada
  end if;
  perform _attempts_guard();
  perform _attempts_failed();
  return false;
end $$;

-- A chave diz o perfil, guardado só até o fim deste pedido.
create or replace function _require_access(p_key text) returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not check_access(p_key) then
    raise exception 'Chave inválida' using errcode = '28000';
  end if;
  perform set_config('app.profile', (select id from profiles where key_hash = _key_hash(p_key))::text, true);
end $$;

-- O perfil deste pedido; sem chave conferida, nada roda.
create function _profile() returns smallint
language plpgsql stable set search_path = public
as $$
declare
  v_profile text := nullif(current_setting('app.profile', true), '');
begin
  if v_profile is null then raise exception 'Perfil não definido'; end if;
  return v_profile::smallint;
end $$;
revoke execute on function _profile() from public, anon, authenticated;

alter table collection_items add column profile_id smallint not null default 1 references profiles (id);
alter table product_items add column profile_id smallint not null default 1 references profiles (id);
alter table product_movements add column profile_id smallint not null default 1 references profiles (id);
alter table transactions add column profile_id smallint not null default 1 references profiles (id);
alter table wishlist_items add column profile_id smallint not null default 1 references profiles (id);
alter table shop_items add column profile_id smallint not null default 1 references profiles (id);
alter table wallet_snapshots add column profile_id smallint not null default 1 references profiles (id);
create index collection_items_profile on collection_items (profile_id);
create index transactions_profile on transactions (profile_id);
