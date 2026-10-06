-- Movimentações (Etapa 8): compras e vendas, com custo médio, rateio e entrada em cartas.
--
-- Privado como a coleção: a chave pública (anon) não acessa as tabelas; tudo por funções
-- security definer que conferem a chave pessoal. Valores em centavos (inteiros).

-- Custo na coleção: custo total das cópias que têm custo, e quantas são.
alter table collection_items
  add column cost_cents integer not null default 0 check (cost_cents >= 0),
  add column cost_quantity integer not null default 0 check (cost_quantity between 0 and quantity);

create table transactions (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('buy', 'sell')),
  happened_on date not null,
  place text,
  freight_cents integer not null default 0 check (freight_cents >= 0),
  cash_cents integer not null default 0 check (cash_cents >= 0),
  note text,
  split_method text check (split_method in ('proportional', 'equal', 'manual')),
  created_at timestamptz not null default now()
);

create table transaction_lines (
  id bigint generated always as identity primary key,
  transaction_id bigint not null references transactions (id) on delete cascade,
  role text not null check (role in ('acquired', 'sold', 'tradein')),
  card_id text not null references cards (id),
  variant text not null check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo')),
  condition text not null check (condition in ('NM', 'SP', 'MP', 'HP', 'D')),
  quantity integer not null check (quantity between 1 and 9999),
  unit_value_cents integer not null check (unit_value_cents >= 0),
  realized_pl_cents integer
);

create index transaction_lines_tx on transaction_lines (transaction_id);
create index transactions_recent on transactions (happened_on desc, id desc);

alter table transactions enable row level security;
alter table transaction_lines enable row level security;
revoke all on transactions, transaction_lines from anon, authenticated;

-- Preço de mercado da carta/versão: o mais recente na ordem liga>mypcards>manual>tcgplayer.
create function _best_price(p_card_id text, p_variant text) returns integer
language sql stable security definer set search_path = public
as $$
  select pq.price_cents
  from price_quotes pq
  join (values ('liga', 'min', 1), ('mypcards', 'min', 2), ('manual', 'market', 3), ('tcgplayer', 'market', 4))
    as r (source, kind, rank) on r.source = pq.source and r.kind = pq.kind
  where pq.card_id = p_card_id and pq.variant = p_variant
  order by r.rank, pq.collected_at desc, pq.id desc
  limit 1
$$;

-- Confere se a versão existe para a carta (como no collection_add).
create function _variant_exists(p_card cards, p_variant text) returns boolean
language sql immutable
as $$
  select case p_variant
    when 'normal' then p_card.has_normal
    when 'holo' then p_card.has_holo
    when 'reverse' then p_card.has_reverse
    when 'first_edition' then p_card.has_first_edition
    when 'w_promo' then p_card.has_w_promo
    else false
  end
$$;

-- Tira p_qty cópias da coleção pelo valor de venda p_value_cents (total da linha) e devolve o
-- lucro/prejuízo realizado. Custo médio; as cópias COM custo saem primeiro; cópia sem custo não
-- gera lucro (custo opcional).
create function _sell_copies(p_card_id text, p_variant text, p_condition text, p_qty integer, p_value_cents integer)
  returns integer
language plpgsql
as $$
declare
  v_item collection_items;
  v_sold_with_cost integer;
  v_base integer;
  v_proceeds_costknown integer;
begin
  select * into v_item from collection_items
  where card_id = p_card_id and variant = p_variant and condition = p_condition;
  if not found or v_item.quantity < p_qty then
    raise exception 'Você não tem tantas cópias de % (% · %) para vender',
      p_card_id, p_variant, p_condition;
  end if;

  v_sold_with_cost := least(p_qty, v_item.cost_quantity);
  v_base := case when v_item.cost_quantity > 0
    then round(v_item.cost_cents::numeric * v_sold_with_cost / v_item.cost_quantity) else 0 end;
  v_proceeds_costknown := round(p_value_cents::numeric * v_sold_with_cost / p_qty);

  if v_item.quantity = p_qty then
    delete from collection_items where id = v_item.id;
  else
    update collection_items set
      quantity = quantity - p_qty,
      cost_cents = cost_cents - v_base,
      cost_quantity = cost_quantity - v_sold_with_cost,
      updated_at = now()
    where id = v_item.id;
  end if;

  return v_proceeds_costknown - v_base;
end $$;

-- Acrescenta p_qty cópias à coleção com custo total p_cost_cents (rateado).
create function _add_copies(p_card_id text, p_variant text, p_condition text, p_qty integer, p_cost_cents integer)
  returns void
language plpgsql
as $$
declare
  v_card cards;
  v_have integer;
begin
  select * into v_card from cards where id = p_card_id;
  if not found then
    raise exception 'Carta não encontrada: %', p_card_id;
  end if;
  if not _variant_exists(v_card, p_variant) then
    raise exception 'Essa versão não existe para esta carta';
  end if;
  select coalesce(quantity, 0) into v_have from collection_items
  where card_id = p_card_id and variant = p_variant and condition = p_condition;
  if coalesce(v_have, 0) + p_qty > 9999 then
    raise exception 'Você não pode ter mais de 9999 cópias da mesma carta';
  end if;
  insert into collection_items (card_id, variant, condition, quantity, cost_cents, cost_quantity)
  values (p_card_id, p_variant, p_condition, p_qty, p_cost_cents, p_qty)
  on conflict (card_id, variant, condition) do update set
    quantity = collection_items.quantity + excluded.quantity,
    cost_cents = collection_items.cost_cents + excluded.cost_cents,
    cost_quantity = collection_items.cost_quantity + excluded.cost_quantity,
    updated_at = now();
end $$;

-- Rateia p_total entre linhas com pesos inteiros; a sobra de arredondamento vai na primeira.
create function _allocate(p_total integer, p_weights numeric[]) returns integer[]
language plpgsql immutable
as $$
declare
  v_sum numeric := (select sum(w) from unnest(p_weights) w);
  v_out integer[] := '{}';
  v_acc integer := 0;
  w numeric;
begin
  if v_sum <= 0 then
    raise exception 'Não dá para ratear sem pesos';
  end if;
  foreach w in array p_weights loop
    v_out := v_out || floor(p_total * w / v_sum)::integer;
  end loop;
  select coalesce(sum(x), 0) into v_acc from unnest(v_out) x;
  v_out[1] := v_out[1] + (p_total - v_acc);
  return v_out;
end $$;

-- Registra uma COMPRA. Payload:
--   { happened_on, place, freight_cents, cash_cents, note, split_method,
--     acquired:[{card_id,variant,condition,quantity, value_cents?}],   -- value_cents só no manual
--     tradein:[{card_id,variant,condition,quantity, value_cents}] }    -- entrada em cartas (total da linha)
create function transaction_record_buy(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_tx_id bigint;
  v_method text := coalesce(p_payload->>'split_method', 'proportional');
  v_freight integer := coalesce((p_payload->>'freight_cents')::integer, 0);
  v_cash integer := coalesce((p_payload->>'cash_cents')::integer, 0);
  v_acquired jsonb := coalesce(p_payload->'acquired', '[]'::jsonb);
  v_tradein jsonb := coalesce(p_payload->'tradein', '[]'::jsonb);
  v_tradein_total integer := 0;
  v_total integer;
  v_fell_back boolean := false;
  v_weights numeric[] := '{}';
  v_alloc integer[];
  v_line jsonb;
  v_price integer;
  v_qty integer;
  v_i integer := 0;
  v_manual_sum integer := 0;
  v_allocated jsonb := '[]'::jsonb;
begin
  perform _require_access(p_key);
  if jsonb_array_length(v_acquired) = 0 then
    raise exception 'A compra precisa de pelo menos uma carta';
  end if;

  insert into transactions (kind, happened_on, place, freight_cents, cash_cents, note, split_method)
  values ('buy', (p_payload->>'happened_on')::date, p_payload->>'place', v_freight, v_cash,
          p_payload->>'note', v_method)
  returning id into v_tx_id;

  -- Entrada em cartas: cada uma é uma venda; o valor paga as cartas novas.
  for v_line in select * from jsonb_array_elements(v_tradein) loop
    v_qty := (v_line->>'quantity')::integer;
    insert into transaction_lines (transaction_id, role, card_id, variant, condition, quantity, unit_value_cents, realized_pl_cents)
    values (v_tx_id, 'tradein', v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty,
            round((v_line->>'value_cents')::numeric / v_qty),
            _sell_copies(v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, (v_line->>'value_cents')::integer));
    v_tradein_total := v_tradein_total + (v_line->>'value_cents')::integer;
  end loop;

  v_total := v_cash + v_freight + v_tradein_total;

  -- Pesos do rateio.
  if v_method = 'manual' then
    for v_line in select * from jsonb_array_elements(v_acquired) loop
      v_manual_sum := v_manual_sum + (v_line->>'value_cents')::integer;
    end loop;
    if v_manual_sum <> v_total then
      raise exception 'O rateio manual não fecha: soma % difere do total %', v_manual_sum, v_total;
    end if;
    for v_line in select * from jsonb_array_elements(v_acquired) loop
      v_alloc := v_alloc || (v_line->>'value_cents')::integer;
    end loop;
  else
    if v_method = 'proportional' then
      for v_line in select * from jsonb_array_elements(v_acquired) loop
        v_price := _best_price(v_line->>'card_id', v_line->>'variant');
        if v_price is null or v_price <= 0 then v_fell_back := true; exit; end if;
        v_weights := v_weights || (v_price * (v_line->>'quantity')::integer)::numeric;
      end loop;
    end if;
    if v_method = 'equal' or v_fell_back then
      v_weights := '{}';
      for v_line in select * from jsonb_array_elements(v_acquired) loop
        v_weights := v_weights || (v_line->>'quantity')::integer::numeric;
      end loop;
    end if;
    v_alloc := _allocate(v_total, v_weights);
  end if;

  -- Grava cada carta adquirida e atualiza a coleção.
  for v_line in select * from jsonb_array_elements(v_acquired) loop
    v_i := v_i + 1;
    v_qty := (v_line->>'quantity')::integer;
    perform _add_copies(v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, v_alloc[v_i]);
    insert into transaction_lines (transaction_id, role, card_id, variant, condition, quantity, unit_value_cents)
    values (v_tx_id, 'acquired', v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty,
            round(v_alloc[v_i]::numeric / v_qty));
    v_allocated := v_allocated || jsonb_build_object(
      'card_id', v_line->>'card_id', 'variant', v_line->>'variant', 'condition', v_line->>'condition',
      'quantity', v_qty, 'unit_value_cents', round(v_alloc[v_i]::numeric / v_qty));
  end loop;

  return jsonb_build_object('transaction_id', v_tx_id, 'allocated', v_allocated, 'fell_back_to_equal', v_fell_back);
end $$;

-- Registra uma VENDA. Payload:
--   { happened_on, place, freight_cents, proceeds_cents, note,
--     sold:[{card_id,variant,condition,quantity, value_cents}] }   -- value_cents = total da linha
create function transaction_record_sell(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_tx_id bigint;
  v_freight integer := coalesce((p_payload->>'freight_cents')::integer, 0);
  v_sold jsonb := coalesce(p_payload->'sold', '[]'::jsonb);
  v_qtys numeric[] := '{}';
  v_net integer[];
  v_proceeds integer := coalesce((p_payload->>'proceeds_cents')::integer, 0);
  v_line jsonb;
  v_qty integer;
  v_i integer := 0;
  v_realized integer := 0;
  v_pl integer;
begin
  perform _require_access(p_key);
  if jsonb_array_length(v_sold) = 0 then
    raise exception 'A venda precisa de pelo menos uma carta';
  end if;
  if v_freight > v_proceeds then
    raise exception 'O frete (%) não pode ser maior que o recebido (%)', v_freight, v_proceeds;
  end if;

  insert into transactions (kind, happened_on, place, freight_cents, cash_cents, note)
  values ('sell', (p_payload->>'happened_on')::date, p_payload->>'place', v_freight, v_proceeds, p_payload->>'note')
  returning id into v_tx_id;

  -- Frete da venda reduz o recebido, rateado entre as linhas pela quantidade.
  for v_line in select * from jsonb_array_elements(v_sold) loop
    v_qtys := v_qtys || (v_line->>'quantity')::integer::numeric;
  end loop;
  v_net := _allocate(v_proceeds - v_freight, v_qtys);

  for v_line in select * from jsonb_array_elements(v_sold) loop
    v_i := v_i + 1;
    v_qty := (v_line->>'quantity')::integer;
    v_pl := _sell_copies(v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, v_net[v_i]);
    v_realized := v_realized + v_pl;
    insert into transaction_lines (transaction_id, role, card_id, variant, condition, quantity, unit_value_cents, realized_pl_cents)
    values (v_tx_id, 'sold', v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty,
            round(v_net[v_i]::numeric / v_qty), v_pl);
  end loop;

  return jsonb_build_object('transaction_id', v_tx_id, 'realized_pl_cents', v_realized);
end $$;

-- Painel da carteira.
create function wallet_summary(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_invested integer;
  v_market integer;
  v_unrealized integer;
  v_realized integer;
begin
  perform _require_access(p_key);
  select
    coalesce(sum(cost_cents), 0),
    coalesce(sum(coalesce(_best_price(card_id, variant), 0)::bigint * quantity), 0),
    coalesce(sum(case when _best_price(card_id, variant) is not null
      then _best_price(card_id, variant)::bigint * cost_quantity - cost_cents else 0 end), 0)
  into v_invested, v_market, v_unrealized
  from collection_items;

  select coalesce(sum(realized_pl_cents), 0) into v_realized
  from transaction_lines where role in ('sold', 'tradein');

  return jsonb_build_object(
    'invested_cents', v_invested,
    'market_cents', v_market,
    'realized_cents', v_realized,
    'unrealized_cents', v_unrealized,
    'cards', (select count(distinct card_id) from collection_items),
    'copies', (select coalesce(sum(quantity), 0) from collection_items),
    'without_price', (select count(*) from collection_items where _best_price(card_id, variant) is null),
    'without_cost', (select coalesce(sum(quantity - cost_quantity), 0) from collection_items)
  );
end $$;

-- Histórico de movimentações (mais recente primeiro), com as linhas e os dados da carta.
create function transactions_list(p_key text, p_limit integer default 50, p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(ordered.tx order by ordered.happened_on desc, ordered.id desc)
    from (
      select t.happened_on, t.id, to_jsonb(t) || jsonb_build_object('lines', (
        select coalesce(jsonb_agg(to_jsonb(l) || jsonb_build_object('card', to_jsonb(cs)) order by l.id), '[]'::jsonb)
        from transaction_lines l
        join card_search cs on cs.id = l.card_id
        where l.transaction_id = t.id
      )) as tx
      from transactions t
      order by t.happened_on desc, t.id desc
      limit p_limit offset p_offset
    ) ordered
  ), '[]'::jsonb);
end $$;

-- Toda função nova precisa deste revoke (o Supabase libera funções novas para o público).
revoke execute on function
  _best_price(text, text), _variant_exists(cards, text), _sell_copies(text, text, text, integer, integer),
  _add_copies(text, text, text, integer, integer), _allocate(integer, numeric[]),
  transaction_record_buy(text, jsonb), transaction_record_sell(text, jsonb),
  wallet_summary(text), transactions_list(text, integer, integer)
  from public, anon, authenticated;
grant execute on function transaction_record_buy(text, jsonb) to anon;
grant execute on function transaction_record_sell(text, jsonb) to anon;
grant execute on function wallet_summary(text) to anon;
grant execute on function transactions_list(text, integer, integer) to anon;
