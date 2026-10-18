-- Perfis, etapa 2 (17/10): coleção, lista de desejos e alerta de preço filtrados pelo perfil da chave.
-- A mesma carta pode estar nos dois perfis: as regras de "uma linha por carta" passam a valer
-- dentro de cada perfil. (Ao aplicar no ar, as duas linhas "drop constraint" vão para o SQL Editor.)

create unique index collection_items_profile_card on collection_items (profile_id, card_id, variant, condition);
alter table collection_items drop constraint collection_items_card_id_variant_condition_key;
create unique index wishlist_items_profile_card on wishlist_items (profile_id, card_id, variant);
alter table wishlist_items drop constraint wishlist_items_card_id_variant_key;

create or replace function _add_copies(p_card_id text, p_variant text, p_condition text, p_qty integer, p_cost_cents integer)
returns void language plpgsql set search_path = public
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
  where profile_id = _profile() and card_id = p_card_id and variant = p_variant and condition = p_condition;
  if coalesce(v_have, 0) + p_qty > 9999 then
    raise exception 'Você não pode ter mais de 9999 cópias da mesma carta';
  end if;
  insert into collection_items (profile_id, card_id, variant, condition, quantity, cost_cents, cost_quantity)
  values (_profile(), p_card_id, p_variant, p_condition, p_qty, p_cost_cents, p_qty)
  on conflict (profile_id, card_id, variant, condition) do update set
    quantity = collection_items.quantity + excluded.quantity,
    cost_cents = collection_items.cost_cents + excluded.cost_cents,
    cost_quantity = collection_items.cost_quantity + excluded.cost_quantity,
    updated_at = now();
end $$;

create or replace function _sell_copies(p_card_id text, p_variant text, p_condition text, p_qty integer, p_value_cents integer)
returns integer language plpgsql set search_path = public
as $$
declare
  v_item collection_items;
  v_sold_with_cost integer;
  v_base integer;
  v_proceeds_costknown integer;
begin
  select * into v_item from collection_items
  where profile_id = _profile() and card_id = p_card_id and variant = p_variant and condition = p_condition;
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

create or replace function collection_add(p_key text, p_card_id text, p_variant text, p_condition text, p_quantity integer default 1)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_card cards;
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
  if not _variant_exists(v_card, p_variant) then
    raise exception 'Essa versão não existe para esta carta';
  end if;

  insert into collection_items (profile_id, card_id, variant, condition, quantity)
  values (_profile(), p_card_id, p_variant, p_condition, p_quantity)
  on conflict (profile_id, card_id, variant, condition)
  do update set quantity = least(collection_items.quantity + excluded.quantity, 9999), updated_at = now()
  returning * into v_item;
  return _item_json(v_item);
end $$;

create or replace function collection_list(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce(
    (select jsonb_agg(j order by created_at desc, id)
     from (select _item_json(ci) as j, ci.created_at, ci.id from collection_items ci where ci.profile_id = _profile()) items
     where j is not null),
    '[]'::jsonb
  );
end $$;

create or replace function collection_move(p_key text, p_id uuid, p_quantity integer, p_variant text, p_condition text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item collection_items;
  v_card cards;
  v_target collection_items;
  v_moved_cq integer;
  v_moved_cost integer;
begin
  perform _require_access(p_key);
  select * into v_item from collection_items where id = p_id and profile_id = _profile() for update;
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
  where profile_id = _profile() and card_id = v_item.card_id and variant = p_variant and condition = p_condition for update;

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
    insert into collection_items (profile_id, card_id, variant, condition, quantity, cost_cents, cost_quantity)
    values (_profile(), v_item.card_id, p_variant, p_condition, p_quantity, v_moved_cost, v_moved_cq);
  end if;

  if p_quantity = v_item.quantity then
    perform collection_set_quantity(p_key, v_item.id, 0); -- a linha antiga ficou vazia
  else
    update collection_items set quantity = quantity - p_quantity, cost_cents = cost_cents - v_moved_cost,
      cost_quantity = cost_quantity - v_moved_cq, updated_at = now()
    where id = v_item.id;
  end if;
  return collection_list(p_key);
end $$;

create or replace function collection_set_quantity(p_key text, p_id uuid, p_quantity integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item collection_items;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 0 and 9999 then
    raise exception 'Quantidade inválida';
  end if;
  if p_quantity = 0 then
    delete from collection_items where id = p_id and profile_id = _profile();
    if not found then
      raise exception 'Item não encontrado';
    end if;
    return null;
  end if;
  update collection_items set quantity = p_quantity, updated_at = now()
  where id = p_id and profile_id = _profile()
  returning * into v_item;
  if not found then
    raise exception 'Item não encontrado';
  end if;
  return _item_json(v_item);
end $$;

create or replace function price_moves(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'item_id', i.id, 'card_id', i.card_id, 'variant', i.variant, 'condition', i.condition,
             'liga_condition', n.condition, 'now_cents', n.price_cents, 'before_cents', b.price_cents,
             'now_at', last.at, 'before_at', prev.at) order by i.card_id, i.variant, i.condition)
    from collection_items i
    cross join lateral (select max(q.collected_at) at from price_quotes q
                        where q.card_id = i.card_id and q.source = 'liga' and q.condition is not null) last
    cross join lateral (select max(q.collected_at) at from price_quotes q
                        where q.card_id = i.card_id and q.source = 'liga' and q.condition is not null
                          and q.collected_at <= last.at - interval '1 day') prev
    cross join lateral _liga_pick_at(i.card_id, i.variant, i.condition, last.at) n
    cross join lateral _liga_pick_at(i.card_id, i.variant, i.condition, prev.at) b
    where i.profile_id = _profile() and n.price_cents is not null and b.price_cents is not null and n.condition = b.condition
  ), '[]'::jsonb);
end $$;

create or replace function wishlist_list(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update wishlist_items w set target_cents = (_wish_pick(w.card_id, w.variant, w.condition)).price_cents
  where w.profile_id = _profile() and w.removed_at is null and w.target_cents is null
    and (_wish_pick(w.card_id, w.variant, w.condition)).price_cents is not null;
  return coalesce((select jsonb_agg(_wish_json(w) order by w.created_at desc, w.id)
                   from wishlist_items w where w.profile_id = _profile() and w.removed_at is null), '[]'::jsonb);
end $$;

create or replace function wishlist_remove(p_key text, p_card_id text, p_variant text)
returns void language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update wishlist_items set removed_at = now()
  where profile_id = _profile() and card_id = p_card_id and variant = p_variant and removed_at is null;
end $$;

create or replace function wishlist_set(p_key text, p_card_id text, p_variant text, p_condition text, p_target_cents integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item wishlist_items;
begin
  perform _require_access(p_key);
  insert into wishlist_items (profile_id, card_id, variant, condition, target_cents)
  values (_profile(), p_card_id, p_variant, p_condition, p_target_cents)
  on conflict (profile_id, card_id, variant) do update
    set condition = excluded.condition, target_cents = excluded.target_cents, removed_at = null,
        created_at = case when wishlist_items.removed_at is null then wishlist_items.created_at else now() end
  returning * into v_item;
  if not exists (select 1 from price_quotes where card_id = p_card_id and source = 'liga'
                 and condition is not null and collected_at > now() - interval '7 days') then
    perform price_request(p_key, p_card_id);
  end if;
  return _wish_json(v_item);
end $$;
