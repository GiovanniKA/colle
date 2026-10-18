-- Coleta da Liga pelo navegador do dono (17/10). Desde 16/10 a Cloudflare da Liga recusa o Chrome
-- controlado pelo coletor, mesmo depois de uma pessoa resolver a verificação; no navegador normal
-- ela pede uma vez e libera as páginas seguintes. A extensão "Collé na Liga" guarda aqui o que a
-- página já traz (variáveis e estilo), e o coletor do Mac lê os preços daqui, sem abrir a Liga.

create table liga_captures (
  id bigint generated always as identity primary key,
  url text not null check (url like 'https://www.ligapokemon.com.br/%' and length(url) <= 2000),
  kind text not null check (kind in ('card', 'set', 'sealed', 'editions')),
  payload text not null check (length(payload) <= 3000000),
  captured_at timestamptz not null default now(),
  processed_at timestamptz,
  result text
);
create index liga_captures_pending on liga_captures (id) where processed_at is null;
alter table liga_captures enable row level security;
revoke all on liga_captures from anon, authenticated;

-- Páginas que a extensão abre no botão "Atualizar": o coletor do Mac monta, a extensão lê.
create table liga_queue (
  url text primary key check (url like 'https://www.ligapokemon.com.br/%'),
  kind text not null check (kind in ('card', 'set', 'sealed', 'editions')),
  card_id text,
  rank integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table liga_queue enable row level security;
revoke all on liga_queue from anon, authenticated;

create function liga_capture_save(p_key text, p_url text, p_kind text, p_payload text) returns bigint
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_id bigint;
begin
  perform _require_access(p_key);
  insert into liga_captures (url, kind, payload) values (p_url, p_kind, p_payload) returning id into v_id;
  return v_id;
exception when check_violation then
  raise exception 'Página da Liga em formato inesperado';
end $$;
revoke execute on function liga_capture_save(text, text, text, text) from public, anon, authenticated;
grant execute on function liga_capture_save(text, text, text, text) to anon;

create function liga_queue_list(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  -- Tira da lista o que já foi guardado depois que a fila foi montada.
  return coalesce((
    select jsonb_agg(jsonb_build_object('url', q.url, 'kind', q.kind) order by q.rank, q.url)
    from liga_queue q
    where not exists (select 1 from liga_captures c where c.url = q.url and c.captured_at > q.updated_at)), '[]'::jsonb);
end $$;
revoke execute on function liga_queue_list(text) from public, anon, authenticated;
grant execute on function liga_queue_list(text) to anon;
