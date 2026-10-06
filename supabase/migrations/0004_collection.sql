-- Coleção pessoal (Etapa 6).
--
-- A coleção é privada: a chave pública do app (anon) NÃO lê nem escreve na tabela.
-- O app só fala com ela por funções que conferem a chave pessoal do dono.
-- Para criar (ou trocar) a chave, rode no SQL Editor:
--   select new_access_key();
-- O resultado é a sua chave (aparece só uma vez): guarde-a e digite-a no app.

-- Guarda só o "resumo" (hash) da chave pessoal, nunca a chave em si.
create table app_access (
  id boolean primary key default true check (id),
  key_hash text not null,
  updated_at timestamptz not null default now()
);

create table collection_items (
  id uuid primary key default gen_random_uuid(),
  card_id text not null references cards(id),
  variant text not null check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo')),
  condition text not null check (condition in ('NM', 'SP', 'MP', 'HP', 'D')),
  quantity integer not null check (quantity between 1 and 9999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_id, variant, condition)
);

create index collection_items_card_id on collection_items (card_id);

alter table app_access enable row level security;
alter table collection_items enable row level security;
revoke all on app_access, collection_items from anon, authenticated;

create function _key_hash(p_key text) returns text
language sql immutable
as $$ select encode(sha256(convert_to(p_key, 'UTF8')), 'hex') $$;

-- Gera uma chave aleatória (ex.: 3f9a2-c81d0-77be4-1a6f9), guarda só o hash e devolve a chave.
-- Aleatória e longa porque check_access fica aberta ao público: uma chave fácil seria adivinhável.
create function new_access_key() returns text
language plpgsql
as $$
declare
  v_hex text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_key text := concat_ws('-', substr(v_hex, 1, 5), substr(v_hex, 6, 5), substr(v_hex, 33, 5), substr(v_hex, 38, 5));
begin
  insert into app_access (id, key_hash) values (true, _key_hash(v_key))
  on conflict (id) do update set key_hash = excluded.key_hash, updated_at = now();
  return v_key;
end $$;

create function check_access(p_key text) returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from app_access where key_hash = _key_hash(p_key)) $$;

create function _require_access(p_key text) returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if not check_access(p_key) then
    raise exception 'Chave inválida' using errcode = '28000';
  end if;
end $$;

-- Um item da coleção + os dados da carta (nome, coleção, imagem...), em JSON.
create function _item_json(p_item collection_items) returns jsonb
language sql stable security definer set search_path = public
as $$
  select to_jsonb(p_item) || jsonb_build_object('card', to_jsonb(cs))
  from card_search cs
  where cs.id = p_item.card_id
$$;

create function collection_list(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce(
    (select jsonb_agg(j order by created_at desc, id)
     from (select _item_json(ci) as j, ci.created_at, ci.id from collection_items ci) items
     where j is not null),
    '[]'::jsonb
  );
end $$;

-- Adiciona cópias. Se já existe a mesma carta + versão + condição, soma a quantidade.
-- Só aceita versões que existem para a carta.
create function collection_add(
  p_key text, p_card_id text, p_variant text, p_condition text, p_quantity integer default 1
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_card cards;
  v_exists boolean;
  v_item collection_items;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 1 and 9999 then
    raise exception 'Quantidade inválida';
  end if;
  if p_condition is null or p_condition not in ('NM', 'SP', 'MP', 'HP', 'D') then
    raise exception 'Condição inválida';
  end if;
  select * into v_card from cards where id = p_card_id;
  if not found then
    raise exception 'Carta não encontrada';
  end if;
  v_exists := case p_variant
    when 'normal' then v_card.has_normal
    when 'holo' then v_card.has_holo
    when 'reverse' then v_card.has_reverse
    when 'first_edition' then v_card.has_first_edition
    when 'w_promo' then v_card.has_w_promo
    else false
  end;
  if not v_exists then
    raise exception 'Essa versão não existe para esta carta';
  end if;

  insert into collection_items (card_id, variant, condition, quantity)
  values (p_card_id, p_variant, p_condition, p_quantity)
  on conflict (card_id, variant, condition)
  do update set quantity = least(collection_items.quantity + excluded.quantity, 9999), updated_at = now()
  returning * into v_item;
  return _item_json(v_item);
end $$;

-- Muda a quantidade de um item. Quantidade 0 remove o item.
create function collection_set_quantity(p_key text, p_id uuid, p_quantity integer) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_item collection_items;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 0 and 9999 then
    raise exception 'Quantidade inválida';
  end if;
  if p_quantity = 0 then
    delete from collection_items where id = p_id;
    if not found then
      raise exception 'Item não encontrado';
    end if;
    return null;
  end if;
  update collection_items set quantity = p_quantity, updated_at = now()
  where id = p_id
  returning * into v_item;
  if not found then
    raise exception 'Item não encontrado';
  end if;
  return _item_json(v_item);
end $$;

-- Por padrão o Postgres (e o Supabase) deixa qualquer um executar funções; liberamos só as
-- do app. ATENÇÃO: toda função nova numa migração futura precisa repetir este revoke.
revoke execute on function
  _key_hash(text), new_access_key(), check_access(text), _require_access(text),
  _item_json(collection_items), collection_list(text),
  collection_add(text, text, text, text, integer), collection_set_quantity(text, uuid, integer)
  from public, anon, authenticated;
grant execute on function check_access(text) to anon;
grant execute on function collection_list(text) to anon;
grant execute on function collection_add(text, text, text, text, integer) to anon;
grant execute on function collection_set_quantity(text, uuid, integer) to anon;
