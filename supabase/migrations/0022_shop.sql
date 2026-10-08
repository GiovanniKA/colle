-- Lojinha: o dono marca o que está disponível (carta ou lacrado), com preço fixo, % da Liga ou
-- "a combinar", e gera um link com uma foto congelada da lojinha (válido por 1, 3 ou 7 dias).
-- Desenho em docs/superpowers/specs/2026-10-07-lojinha-design.md.

-- O limite de tentativas (0017/0021) vira duas peças comuns: a chave e o código da lojinha contam
-- juntos, por endereço de internet (Cloudflare), 10 erros por minuto.
create function _attempts_seq() returns regclass
language sql volatile security definer set search_path = public
as $$
  select format('key_fail_%s',
    abs(hashtext(coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', ''))) % 64)::regclass
$$;

create function _attempts_guard() returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60);
  v_last bigint := coalesce(pg_sequence_last_value(_attempts_seq()), 0);
begin
  if current_setting('transaction_read_only') = 'on' then
    raise exception 'Pedido inválido' using errcode = '42501';
  end if;
  if v_last / 1000 = v_minute and v_last % 1000 >= 10 then
    raise exception 'Muitas tentativas. Espere um minuto e tente de novo.' using errcode = '54000';
  end if;
end $$;

create function _attempts_failed() returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_seq regclass := _attempts_seq();
  v_minute bigint := floor(extract(epoch from clock_timestamp()) / 60);
begin
  if nextval(v_seq) / 1000 <> v_minute then
    perform setval(v_seq, v_minute * 1000 + 1); -- minuto novo: recomeça a contar
  end if;
end $$;

create or replace function check_access(p_key text) returns boolean
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _attempts_guard();
  if exists (select 1 from app_access where key_hash = _key_hash(p_key)) then
    return true;
  end if;
  perform _attempts_failed();
  return false;
end $$;

-- Itens à venda/troca. Some junto com o item da coleção (vendido, quantidade zerada).
-- Quantidade 0 = tirado da lojinha (a linha fica, sem aparecer).
create table shop_items (
  id uuid primary key default gen_random_uuid(),
  collection_item_id uuid unique references collection_items (id) on delete cascade,
  product_item_id uuid unique references product_items (id) on delete cascade,
  quantity integer not null check (quantity between 0 and 9999),
  price_mode text not null check (price_mode in ('fixed', 'percent', 'ask')),
  price_cents integer check (price_cents between 0 and 100000000),
  percent integer check (percent between 1 and 500),
  created_at timestamptz not null default now(),
  check (num_nonnulls(collection_item_id, product_item_id) = 1),
  check (price_mode <> 'fixed' or price_cents is not null),
  check (price_mode <> 'percent' or percent is not null)
);

create table shop_settings (
  id boolean primary key default true check (id),
  description text not null default '' check (length(description) <= 500),
  show_liga boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Um link por vez: gerar outro troca esta linha.
create table shop_links (
  id boolean primary key default true check (id),
  token_hash text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

alter table shop_items enable row level security;
alter table shop_settings enable row level security;
alter table shop_links enable row level security;
revoke all on shop_items, shop_settings, shop_links from anon, authenticated;

-- Um item da lojinha com o que a tela precisa: nome, foto, versão, quanto tem, Liga e preço final.
-- Sem custo nem ids de compra.
create function _shop_item_json(p_item shop_items) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_out jsonb;
  v_liga integer;
begin
  if p_item.collection_item_id is not null then
    select jsonb_build_object('kind', 'card', 'card_id', c.id, 'name', c.name, 'set_name', c.set_name,
             'number', c.local_id, 'variant', i.variant, 'condition', i.condition, 'owned', i.quantity,
             'image_url', c.image_url, 'fallback_image_small', c.fallback_image_small,
             'fallback_image_large', c.fallback_image_large),
           _liga_value(i.card_id, i.variant, i.condition)
    into v_out, v_liga
    from collection_items i join card_search c on c.id = i.card_id
    where i.id = p_item.collection_item_id;
  else
    select jsonb_build_object('kind', 'product', 'product_id', p.id, 'name', p.name, 'set_name', p.set_name,
             'kind_name', p.kind, 'language', i.language, 'owned', i.quantity, 'image_url', p.image_url),
           (select l.price_cents from product_liga_prices l
            where l.product_id = i.product_id and l.language = i.language order by l.collected_at desc, l.id desc limit 1)
    into v_out, v_liga
    from product_items i join products p on p.id = i.product_id
    where i.id = p_item.product_item_id;
  end if;
  return v_out || jsonb_build_object(
    'id', p_item.id, 'collection_item_id', p_item.collection_item_id, 'product_item_id', p_item.product_item_id,
    'quantity', least(p_item.quantity, (v_out->>'owned')::integer),
    'price_mode', p_item.price_mode, 'price_cents', p_item.price_cents, 'percent', p_item.percent,
    'liga_cents', v_liga,
    'final_cents', case p_item.price_mode
      when 'fixed' then p_item.price_cents
      when 'percent' then round(v_liga * p_item.percent / 10000.0) * 100 -- reais inteiros
    end);
end $$;

create function shop_get(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return jsonb_build_object(
    'description', coalesce((select description from shop_settings), ''),
    'show_liga', coalesce((select show_liga from shop_settings), false),
    'items', coalesce((select jsonb_agg(_shop_item_json(s) order by s.created_at) from shop_items s where s.quantity > 0), '[]'::jsonb),
    'link', (select jsonb_build_object('created_at', created_at, 'expires_at', expires_at)
             from shop_links where expires_at > now()));
end $$;

-- Põe, muda ou tira (quantidade 0) um item da coleção na lojinha.
create function shop_set_item(p_key text, p_kind text, p_item_id uuid, p_quantity integer,
                              p_price_mode text, p_price_cents integer, p_percent integer) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_owned integer;
  v_row shop_items;
begin
  perform _require_access(p_key);
  if p_kind = 'card' then
    select quantity into v_owned from collection_items where id = p_item_id;
  elsif p_kind = 'product' then
    select quantity into v_owned from product_items where id = p_item_id;
  end if;
  if v_owned is null then raise exception 'Item não encontrado na coleção'; end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > v_owned then
    raise exception 'Quantidade inválida (você tem %)', v_owned;
  end if;
  if p_quantity = 0 then -- tira da lojinha (o item continua na coleção)
    update shop_items set quantity = 0
    where (p_kind = 'card' and collection_item_id = p_item_id) or (p_kind = 'product' and product_item_id = p_item_id);
    return null;
  end if;
  if p_price_mode not in ('fixed', 'percent', 'ask')
     or (p_price_mode = 'fixed' and (p_price_cents is null or p_price_cents not between 0 and 100000000))
     or (p_price_mode = 'percent' and (p_percent is null or p_percent not between 1 and 500)) then
    raise exception 'Preço inválido';
  end if;
  select * into v_row from shop_items
  where (p_kind = 'card' and collection_item_id = p_item_id) or (p_kind = 'product' and product_item_id = p_item_id);
  if found then
    update shop_items set quantity = p_quantity, price_mode = p_price_mode,
      price_cents = case when p_price_mode = 'fixed' then p_price_cents end,
      percent = case when p_price_mode = 'percent' then p_percent end
    where id = v_row.id returning * into v_row;
  else
    insert into shop_items (collection_item_id, product_item_id, quantity, price_mode, price_cents, percent)
    values (case when p_kind = 'card' then p_item_id end, case when p_kind = 'product' then p_item_id end,
            p_quantity, p_price_mode,
            case when p_price_mode = 'fixed' then p_price_cents end, case when p_price_mode = 'percent' then p_percent end)
    returning * into v_row;
  end if;
  return _shop_item_json(v_row);
end $$;

create function shop_set_settings(p_key text, p_description text, p_show_liga boolean) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if length(coalesce(p_description, '')) > 500 then raise exception 'Texto muito longo (até 500 letras)'; end if;
  insert into shop_settings (id, description, show_liga) values (true, btrim(coalesce(p_description, '')), coalesce(p_show_liga, false))
  on conflict (id) do update set description = excluded.description, show_liga = excluded.show_liga, updated_at = now();
  return shop_get(p_key);
end $$;

-- Tira a foto congelada (montada aqui, sem custo nem ids) e gera um código novo; o anterior para.
create function shop_publish(p_key text, p_days integer) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_expires timestamptz;
  v_show_liga boolean := coalesce((select show_liga from shop_settings), false);
  v_snapshot jsonb;
begin
  perform _require_access(p_key);
  if p_days not in (1, 3, 7) then raise exception 'Escolha 1, 3 ou 7 dias'; end if;
  v_expires := now() + make_interval(days => p_days);
  v_snapshot := jsonb_build_object(
    'description', coalesce((select description from shop_settings), ''),
    'priced_at', now(),
    'expires_at', v_expires,
    'items', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'kind', j->>'kind', 'name', j->>'name', 'set_name', j->>'set_name', 'number', j->>'number',
               'variant', j->>'variant', 'condition', j->>'condition', 'language', j->>'language',
               'kind_name', j->>'kind_name', 'quantity', (j->>'quantity')::integer,
               'price_cents', (j->>'final_cents')::integer,
               'liga_cents', case when v_show_liga then (j->>'liga_cents')::integer end,
               'image_url', j->>'image_url', 'fallback_image_small', j->>'fallback_image_small',
               'fallback_image_large', j->>'fallback_image_large'))
             order by j->>'kind', j->>'name')
      from (select _shop_item_json(s) j from shop_items s where s.quantity > 0) x
      where (j->>'quantity')::integer > 0), '[]'::jsonb));
  insert into shop_links (id, token_hash, snapshot, created_at, expires_at)
  values (true, _key_hash(v_token), v_snapshot, now(), v_expires)
  on conflict (id) do update set token_hash = excluded.token_hash, snapshot = excluded.snapshot,
    created_at = excluded.created_at, expires_at = excluded.expires_at;
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end $$;

create function shop_unpublish(p_key text) returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update shop_links set expires_at = now();
end $$;

-- A única função que a página pública chama. Código errado conta no limite de tentativas.
create function shop_public(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_snapshot jsonb;
begin
  perform _attempts_guard();
  select snapshot into v_snapshot from shop_links
  where token_hash = _key_hash(coalesce(p_token, '')) and expires_at > now();
  if v_snapshot is null then
    perform _attempts_failed();
    raise exception 'Este link expirou ou não existe' using errcode = 'P0002';
  end if;
  return v_snapshot;
end $$;

revoke execute on function _attempts_seq(), _attempts_guard(), _attempts_failed(), _shop_item_json(shop_items),
  shop_get(text), shop_set_item(text, text, uuid, integer, text, integer, integer), shop_set_settings(text, text, boolean),
  shop_publish(text, integer), shop_unpublish(text), shop_public(text)
  from public, anon, authenticated;
grant execute on function shop_get(text), shop_set_item(text, text, uuid, integer, text, integer, integer),
  shop_set_settings(text, text, boolean), shop_publish(text, integer), shop_unpublish(text), shop_public(text) to anon;
