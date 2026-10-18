-- Chave só da extensão "Collé na Liga" (17/10). Serve apenas para guardar páginas da Liga e ler a
-- fila; não abre coleção, carteira nem lojinha. A chave do dono continua valendo nas duas funções.
-- Uma chave errada cai no mesmo limite de tentativas de sempre (check_access).

create table liga_extension_access (
  key_hash text primary key,
  created_at timestamptz not null default now()
);
alter table liga_extension_access enable row level security;
revoke all on liga_extension_access from anon, authenticated;

create function _require_extension_access(p_key text) returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not exists (select 1 from liga_extension_access where key_hash = _key_hash(p_key)) then
    perform _require_access(p_key);
  end if;
end $$;
revoke execute on function _require_extension_access(text) from public, anon, authenticated;

-- Nova chave da extensão (só pelo SQL Editor ou pelo coletor, nunca pelo app).
create function new_extension_key() returns text
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_hex text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_key text := 'ext-' || substr(v_hex, 1, 24);
begin
  insert into liga_extension_access (key_hash) values (_key_hash(v_key));
  return v_key;
end $$;
revoke execute on function new_extension_key() from public, anon, authenticated;

create or replace function liga_capture_save(p_key text, p_url text, p_kind text, p_payload text) returns bigint
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_id bigint;
begin
  perform _require_extension_access(p_key);
  insert into liga_captures (url, kind, payload) values (p_url, p_kind, p_payload) returning id into v_id;
  return v_id;
exception when check_violation then
  raise exception 'Página da Liga em formato inesperado';
end $$;

create or replace function liga_queue_list(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_extension_access(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object('url', q.url, 'kind', q.kind) order by q.rank, q.url)
    from liga_queue q
    where not exists (select 1 from liga_captures c where c.url = q.url and c.captured_at > q.updated_at)), '[]'::jsonb);
end $$;
