-- Revisão dos lacrados:
-- 1. Venda segue a regra das cartas (0006): saem primeiro as unidades COM custo.
-- 2. "−" na lista tira também o custo proporcional (antes só a quantidade com custo, e o preço
--    médio subia).
-- 3. A pasta pública de fotos recortadas ("sealed"), criada à mão, fica registrada aqui.

create or replace function product_sell(p_key text, p_item_id uuid, p_quantity integer, p_total_cents integer,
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
  v_with_cost := least(p_quantity, v_item.cost_quantity);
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

create or replace function product_set_quantity(p_key text, p_item_id uuid, p_quantity integer) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_item product_items;
  v_keep integer;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 0 and 9999 then raise exception 'Quantidade inválida'; end if;
  if p_quantity = 0 then
    delete from product_items where id = p_item_id;
    if not found then raise exception 'Item não encontrado'; end if;
    return null;
  end if;
  select * into v_item from product_items where id = p_item_id for update;
  if not found then raise exception 'Item não encontrado'; end if;
  v_keep := least(v_item.cost_quantity, p_quantity);
  update product_items set quantity = p_quantity,
    cost_cents = case when v_item.cost_quantity > 0 then round(v_item.cost_cents::numeric * v_keep / v_item.cost_quantity) else 0 end,
    cost_quantity = v_keep, updated_at = now()
  where id = p_item_id returning * into v_item;
  return _product_item_json(v_item);
end $$;

do $$
begin
  if to_regclass('storage.buckets') is not null then -- the local test database has no Storage
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('sealed', 'sealed', true, 2097152, array['image/png'])
    on conflict (id) do nothing;
  end if;
end $$;
