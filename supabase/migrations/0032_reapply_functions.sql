-- Vistoria 15/10: o banco no ar tinha 9 funções diferentes do repositório. Em 6 delas, as
-- mensagens de erro estavam com os acentos estragados ("Voc√™ n√£o tem tantas c√≥pias"), por
-- terem sido coladas com a codificação errada; nas outras 3 faltavam só comentários. Aqui elas
-- são recriadas exatamente como as migrações do repositório as deixam (nada muda no que fazem).
-- _sell_copies tem "delete", que o MCP recusa: essa parte foi colada pelo dono no SQL Editor,
-- junto com a remoção da função de teste _tmp_headers (docs/sql-para-colar/2026-10-15.sql).

CREATE OR REPLACE FUNCTION public._add_copies(p_card_id text, p_variant text, p_condition text, p_qty integer, p_cost_cents integer)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public._allocate(p_total integer, p_weights numeric[])
 RETURNS integer[]
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public._sell_copies(p_card_id text, p_variant text, p_condition text, p_qty integer, p_value_cents integer)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.transaction_record_buy(p_key text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.transaction_record_sell(p_key text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.price_request(p_key text, p_card_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform _require_access(p_key);
  if not exists (select 1 from cards where id = p_card_id) then
    raise exception 'Carta % não existe no catálogo', p_card_id;
  end if;
  insert into price_requests (card_id) values (p_card_id)
  on conflict (card_id) do update set requested_at = now(), attempts = 0, attempted_at = null
  where price_requests.attempted_at is null or price_requests.attempted_at < now() - interval '7 days';
end $function$
;

CREATE OR REPLACE FUNCTION public._shop_item_json(p_item shop_items)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_out jsonb;
  v_liga integer;
  v_liga_condition text;
begin
  if p_item.collection_item_id is not null then
    select jsonb_build_object('kind', 'card', 'card_id', c.id, 'name', c.name, 'set_name', c.set_name,
             'number', c.local_id, 'variant', i.variant, 'condition', i.condition, 'owned', i.quantity,
             'image_url', c.image_url, 'fallback_image_small', c.fallback_image_small,
             'fallback_image_large', c.fallback_image_large),
           (_liga_pick(i.card_id, i.variant, i.condition)).price_cents,
           (_liga_pick(i.card_id, i.variant, i.condition)).condition
    into v_out, v_liga, v_liga_condition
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
    'liga_condition', v_liga_condition, -- worse than the copy's when nothing sells in its condition
    'final_cents', case p_item.price_mode
      when 'fixed' then p_item.price_cents
      when 'percent' then round(v_liga * p_item.percent / 10000.0) * 100 -- reais inteiros
    end);
end $function$
;

CREATE OR REPLACE FUNCTION public.collection_move(p_key text, p_id uuid, p_quantity integer, p_variant text, p_condition text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_item collection_items;
  v_card cards;
  v_target collection_items;
  v_moved_cq integer;
  v_moved_cost integer;
begin
  perform _require_access(p_key);
  select * into v_item from collection_items where id = p_id for update;
  if not found then raise exception 'Item não encontrado'; end if;
  if p_quantity is null or p_quantity not between 1 and v_item.quantity then
    raise exception 'Quantidade inválida (você tem %)', v_item.quantity;
  end if;
  if p_condition is null or p_condition not in ('NM', 'SP', 'MP', 'HP', 'D') then raise exception 'Condição inválida'; end if;
  select * into v_card from cards where id = v_item.card_id;
  if not _variant_exists(v_card, p_variant) then raise exception 'Essa versão não existe para esta carta'; end if;
  if p_variant = v_item.variant and p_condition = v_item.condition then return collection_list(p_key); end if;

  v_moved_cq := least(p_quantity, v_item.cost_quantity);
  v_moved_cost := case when v_item.cost_quantity > 0
    then round(v_item.cost_cents::numeric * v_moved_cq / v_item.cost_quantity) else 0 end;

  select * into v_target from collection_items
  where card_id = v_item.card_id and variant = p_variant and condition = p_condition for update;

  if not found and p_quantity = v_item.quantity then
    -- tudo muda e o destino não existe: é a mesma linha com outra versão/condição
    update collection_items set variant = p_variant, condition = p_condition, updated_at = now() where id = v_item.id;
    return collection_list(p_key);
  end if;

  if found then
    if v_target.quantity + p_quantity > 9999 then raise exception 'Você não pode ter mais de 9999 cópias da mesma carta'; end if;
    update collection_items set quantity = quantity + p_quantity, cost_cents = cost_cents + v_moved_cost,
      cost_quantity = cost_quantity + v_moved_cq, updated_at = now()
    where id = v_target.id;
  else
    insert into collection_items (card_id, variant, condition, quantity, cost_cents, cost_quantity)
    values (v_item.card_id, p_variant, p_condition, p_quantity, v_moved_cost, v_moved_cq);
  end if;

  if p_quantity = v_item.quantity then
    perform collection_set_quantity(p_key, v_item.id, 0); -- a linha antiga ficou vazia
  else
    update collection_items set quantity = quantity - p_quantity, cost_cents = cost_cents - v_moved_cost,
      cost_quantity = cost_quantity - v_moved_cq, updated_at = now()
    where id = v_item.id;
  end if;
  return collection_list(p_key);
end $function$
;

CREATE OR REPLACE FUNCTION public.price_capture_liga(p_key text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_number text := upper(ltrim(coalesce(p_payload->>'number', ''), '0'));
  v_name text := nullif(split_part(coalesce(p_payload->>'name', ''), ':', 1), '');
  v_card cards;
  v_extra record;
  v_variant text;
  v_rows integer;
  v_saved integer := 0;
  v_skipped text[] := '{}';
begin
  perform _require_access(p_key);
  if v_number = '' then v_number := '0'; end if;
  if jsonb_typeof(p_payload->'prices') is distinct from 'object' then
    raise exception 'Preços da Liga em formato inesperado';
  end if;

  begin
    select c.* into strict v_card
    from cards c
    where c.number_key = v_number and c.set_id in (select * from _liga_sets(p_payload->>'set_name'))
      and (v_name is null or _card_name_key(c.name) = _card_name_key(v_name));
  exception when no_data_found or too_many_rows then
    begin
      if v_name is null then raise no_data_found; end if;
      select c.* into strict v_card
      from cards c
      where c.set_id in (select * from _liga_sets(p_payload->>'set_name'))
        and _card_name_key(c.name) = _card_name_key(v_name);
    exception when no_data_found or too_many_rows then
      raise exception 'Não achei a carta % #% no catálogo', p_payload->>'set_name', p_payload->>'number';
    end;
  end;

  for v_extra in select key, value from jsonb_each(p_payload->'prices') loop
    v_variant := case
      when v_extra.key = '0' and v_card.has_normal then 'normal'
      when v_extra.key = '2' and v_card.has_holo then 'holo'
      when v_extra.key = '3' and v_card.has_reverse then 'reverse'
    end;
    if v_variant is null or jsonb_typeof(v_extra.value) <> 'object' then
      v_skipped := v_skipped || v_extra.key;
      continue;
    end if;
    -- Só o menor ("p"); o médio ("m") e o maior ("g") da Liga não são guardados.
    insert into price_quotes (card_id, variant, source, kind, price_cents, url)
    select v_card.id, v_variant, 'liga', 'min', round((v_extra.value->>'p')::numeric * 100), p_payload->>'url'
    where v_extra.value->>'p' ~ '^[0-9]+(\.[0-9]+)?$' and (v_extra.value->>'p')::numeric > 0;
    get diagnostics v_rows = row_count;
    v_saved := v_saved + v_rows;
  end loop;

  return jsonb_build_object('card_id', v_card.id, 'name', v_card.name, 'saved', v_saved, 'skipped', to_jsonb(v_skipped));
end $function$
;
