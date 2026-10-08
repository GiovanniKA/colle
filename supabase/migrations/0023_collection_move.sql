-- Editar uma carta da coleção: passar N cópias para outra versão e/ou condição (ex.: 1 de 3 NM
-- vira SP) sem apagar e cadastrar de novo. O custo vai junto (pela média, como na venda); se já
-- existir a versão/condição de destino, as cópias se juntam a ela.
create function collection_move(p_key text, p_id uuid, p_quantity integer, p_variant text, p_condition text)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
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
end $$;

revoke execute on function collection_move(text, uuid, integer, text, text) from public, anon, authenticated;
grant execute on function collection_move(text, uuid, integer, text, text) to anon;
