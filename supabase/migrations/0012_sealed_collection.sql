-- Lacrados na coleção e na carteira: cada produto por idioma (EN/PT, que na Liga são produtos e
-- preços diferentes), com quantidade e custo (preço médio, como nas cartas). Um preço só: o menor
-- da Liga daquele idioma (pelo favorito "Salvar preço") ou, sem ele, o TCGplayer convertido.

create table product_items (
  id uuid primary key default gen_random_uuid(),
  product_id integer not null references products (id),
  language text not null check (language in ('EN', 'PT')),
  quantity integer not null check (quantity between 1 and 9999),
  cost_cents integer not null default 0 check (cost_cents >= 0),
  cost_quantity integer not null default 0 check (cost_quantity >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, language)
);

-- Compras, vendas e entradas sem custo, para o histórico do produto.
create table product_movements (
  id bigint generated always as identity primary key,
  product_id integer not null references products (id),
  language text not null check (language in ('EN', 'PT')),
  kind text not null check (kind in ('add', 'buy', 'sell')),
  quantity integer not null check (quantity > 0),
  total_cents integer not null default 0 check (total_cents >= 0),
  realized_pl_cents integer,
  happened_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  place text,
  created_at timestamptz not null default now()
);

-- Menor preço da Liga do produto num idioma (histórico: a última linha vale).
create table product_liga_prices (
  id bigint generated always as identity primary key,
  product_id integer not null references products (id),
  language text not null check (language in ('EN', 'PT')),
  price_cents integer not null check (price_cents > 0),
  url text,
  collected_at timestamptz not null default now()
);
create index product_liga_prices_latest on product_liga_prices (product_id, language, collected_at desc);

alter table product_items enable row level security;
alter table product_movements enable row level security;
alter table product_liga_prices enable row level security;
revoke all on product_items, product_movements, product_liga_prices from anon, authenticated;

-- Valor de um produto num idioma: Liga primeiro, TCGplayer convertido no lugar dela.
create function _product_price(p_product_id integer, p_language text) returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select price_cents from product_liga_prices
     where product_id = p_product_id and language = p_language order by collected_at desc, id desc limit 1),
    (select price_cents from products where id = p_product_id)
  )
$$;

create function _product_item_json(p_item product_items) returns jsonb
language sql stable security definer set search_path = public
as $$
  select to_jsonb(p_item) || jsonb_build_object(
    'product', (select to_jsonb(p) from products p where p.id = p_item.product_id),
    'liga', (select jsonb_build_object('price_cents', l.price_cents, 'collected_at', l.collected_at, 'url', l.url)
             from product_liga_prices l
             where l.product_id = p_item.product_id and l.language = p_item.language
             order by l.collected_at desc, l.id desc limit 1))
$$;

create function product_collection_list(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(_product_item_json(i) order by i.created_at desc) from product_items i), '[]'::jsonb);
end $$;

-- Entrada (sem custo: "já tinha") ou compra (com o total pago, que vira custo).
create function product_add(p_key text, p_product_id integer, p_language text, p_quantity integer,
                            p_total_cents integer default null, p_happened_on date default null, p_place text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_item product_items;
  v_paid boolean := p_total_cents is not null;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 1 and 9999 then raise exception 'Quantidade inválida'; end if;
  if v_paid and p_total_cents < 0 then raise exception 'Valor inválido'; end if;
  insert into product_items (product_id, language, quantity, cost_cents, cost_quantity)
  values (p_product_id, p_language, p_quantity, coalesce(p_total_cents, 0), case when v_paid then p_quantity else 0 end)
  on conflict (product_id, language) do update set
    quantity = product_items.quantity + excluded.quantity,
    cost_cents = product_items.cost_cents + excluded.cost_cents,
    cost_quantity = product_items.cost_quantity + excluded.cost_quantity,
    updated_at = now()
  returning * into v_item;
  insert into product_movements (product_id, language, kind, quantity, total_cents, happened_on, place)
  values (p_product_id, p_language, case when v_paid then 'buy' else 'add' end, p_quantity, coalesce(p_total_cents, 0),
          coalesce(p_happened_on, (now() at time zone 'America/Sao_Paulo')::date), nullif(trim(p_place), ''));
  return _product_item_json(v_item);
end $$;

-- Venda: baixa na coleção e lucro realizado pelo preço médio das unidades com custo.
create function product_sell(p_key text, p_item_id uuid, p_quantity integer, p_total_cents integer,
                             p_happened_on date default null, p_place text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_item product_items;
  v_with_cost integer;
  v_base integer;
  v_pl integer;
begin
  perform _require_access(p_key);
  select * into v_item from product_items where id = p_item_id for update;
  if not found then raise exception 'Item não encontrado'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > v_item.quantity then
    raise exception 'Você tem % unidade(s) para vender', v_item.quantity;
  end if;
  if p_total_cents is null or p_total_cents < 0 then raise exception 'Valor inválido'; end if;
  -- Units without cost go first (they have no profit to count); the rest at average cost.
  v_with_cost := greatest(0, p_quantity - (v_item.quantity - v_item.cost_quantity));
  v_base := case when v_item.cost_quantity > 0 then round(v_item.cost_cents::numeric * v_with_cost / v_item.cost_quantity) else 0 end;
  v_pl := case when v_with_cost > 0 then round(p_total_cents::numeric * v_with_cost / p_quantity) - v_base end;
  insert into product_movements (product_id, language, kind, quantity, total_cents, realized_pl_cents, happened_on, place)
  values (v_item.product_id, v_item.language, 'sell', p_quantity, p_total_cents, v_pl,
          coalesce(p_happened_on, (now() at time zone 'America/Sao_Paulo')::date), nullif(trim(p_place), ''));
  if p_quantity = v_item.quantity then
    delete from product_items where id = v_item.id;
    return null;
  end if;
  update product_items set quantity = quantity - p_quantity, cost_cents = cost_cents - v_base,
    cost_quantity = cost_quantity - v_with_cost, updated_at = now()
  where id = v_item.id returning * into v_item;
  return _product_item_json(v_item);
end $$;

-- −/+ na lista (sem dinheiro): tirar a última unidade remove o produto.
create function product_set_quantity(p_key text, p_item_id uuid, p_quantity integer) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_item product_items;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 0 and 9999 then raise exception 'Quantidade inválida'; end if;
  if p_quantity = 0 then
    delete from product_items where id = p_item_id;
    if not found then raise exception 'Item não encontrado'; end if;
    return null;
  end if;
  update product_items set quantity = p_quantity, cost_quantity = least(cost_quantity, p_quantity), updated_at = now()
  where id = p_item_id returning * into v_item;
  if not found then raise exception 'Item não encontrado'; end if;
  return _product_item_json(v_item);
end $$;

create function product_movements_list(p_key text, p_product_id integer) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(to_jsonb(m) order by m.happened_on desc, m.id desc)
                   from product_movements m where m.product_id = p_product_id), '[]'::jsonb);
end $$;

-- Favorito "Salvar preço" numa página de produto da Liga: o menor preço (prod_avg.p) do idioma escolhido.
create function product_capture_liga(p_key text, p_product_id integer, p_language text, p_price_cents integer, p_url text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if p_price_cents is null or p_price_cents <= 0 then raise exception 'Preço inválido'; end if;
  if not exists (select 1 from products where id = p_product_id) then raise exception 'Produto não encontrado'; end if;
  insert into product_liga_prices (product_id, language, price_cents, url) values (p_product_id, p_language, p_price_cents, p_url);
  return jsonb_build_object('product_id', p_product_id, 'saved', 1);
end $$;

-- Carteira: cartas + lacrados.
create or replace function wallet_summary(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_invested bigint;
  v_market bigint;
  v_unrealized bigint;
  v_realized bigint;
begin
  perform _require_access(p_key);
  select coalesce(sum(cost_cents), 0), coalesce(sum(coalesce(price, 0)::bigint * quantity), 0),
         coalesce(sum(case when price is not null then price::bigint * cost_quantity - cost_cents else 0 end), 0)
  into v_invested, v_market, v_unrealized
  from (select cost_cents, cost_quantity, quantity, _best_price(card_id, variant, condition) as price from collection_items
        union all
        select cost_cents, cost_quantity, quantity, _product_price(product_id, language) from product_items) items;

  select coalesce(sum(realized_pl_cents), 0) + coalesce((select sum(realized_pl_cents) from product_movements), 0)
  into v_realized
  from transaction_lines where role in ('sold', 'tradein');

  return jsonb_build_object(
    'invested_cents', v_invested,
    'market_cents', v_market,
    'realized_cents', v_realized,
    'unrealized_cents', v_unrealized,
    'cards', (select count(distinct card_id) from collection_items),
    'copies', (select coalesce(sum(quantity), 0) from collection_items),
    'sealed', (select coalesce(sum(quantity), 0) from product_items),
    'without_price', (select count(*) from collection_items where _best_price(card_id, variant, condition) is null)
                     + (select count(*) from product_items where _product_price(product_id, language) is null),
    'without_cost', (select coalesce(sum(quantity - cost_quantity), 0) from collection_items)
                    + (select coalesce(sum(quantity - cost_quantity), 0) from product_items)
  );
end $$;

create or replace function _wallet_take_snapshot() returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_invested bigint;
  v_market bigint;
  v_realized bigint;
begin
  select coalesce(sum(cost_cents), 0), coalesce(sum(coalesce(price, 0)::bigint * quantity), 0)
  into v_invested, v_market
  from (select cost_cents, quantity, _best_price(card_id, variant, condition) as price from collection_items
        union all
        select cost_cents, quantity, _product_price(product_id, language) from product_items) items;
  select coalesce(sum(realized_pl_cents), 0) + coalesce((select sum(realized_pl_cents) from product_movements), 0)
  into v_realized
  from transaction_lines where role in ('sold', 'tradein');
  insert into wallet_snapshots (day, invested_cents, market_cents, realized_cents)
  values ((now() at time zone 'America/Sao_Paulo')::date, v_invested, v_market, v_realized)
  on conflict (day) do update set invested_cents = excluded.invested_cents, market_cents = excluded.market_cents,
    realized_cents = excluded.realized_cents, taken_at = now();
end $$;

-- Toda função nova precisa deste revoke (o Supabase libera funções novas para o público).
revoke execute on function
  _product_price(integer, text), _product_item_json(product_items), product_collection_list(text),
  product_add(text, integer, text, integer, integer, date, text), product_sell(text, uuid, integer, integer, date, text),
  product_set_quantity(text, uuid, integer), product_movements_list(text, integer),
  product_capture_liga(text, integer, text, integer, text)
  from public, anon, authenticated;
grant execute on function
  product_collection_list(text), product_add(text, integer, text, integer, integer, date, text),
  product_sell(text, uuid, integer, integer, date, text), product_set_quantity(text, uuid, integer),
  product_movements_list(text, integer), product_capture_liga(text, integer, text, integer, text)
  to anon;
