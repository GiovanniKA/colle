-- Lojinha (18/10): pôr várias cartas e lacrados de uma vez (selecionados ou um lote inteiro),
-- com todas as cópias, a uma % da Liga ou "a combinar" (p_percent nulo). Só itens deste perfil.
create function shop_put_many(p_key text, p_card_items uuid[], p_product_items uuid[], p_percent integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_mode text := case when p_percent is null then 'ask' else 'percent' end;
begin
  perform _require_access(p_key);
  if p_percent is not null and p_percent not between 1 and 500 then raise exception 'Porcentagem inválida'; end if;
  insert into shop_items (collection_item_id, quantity, price_mode, percent)
  select id, quantity, v_mode, p_percent from collection_items
  where profile_id = _profile() and id = any(coalesce(p_card_items, '{}'))
  on conflict (collection_item_id) do update set quantity = excluded.quantity, price_mode = excluded.price_mode,
    percent = excluded.percent, price_cents = null;
  insert into shop_items (product_item_id, quantity, price_mode, percent)
  select id, quantity, v_mode, p_percent from product_items
  where profile_id = _profile() and id = any(coalesce(p_product_items, '{}'))
  on conflict (product_item_id) do update set quantity = excluded.quantity, price_mode = excluded.price_mode,
    percent = excluded.percent, price_cents = null;
  return shop_get(p_key);
end $$;
revoke execute on function shop_put_many(text, uuid[], uuid[], integer) from public, anon, authenticated;
grant execute on function shop_put_many(text, uuid[], uuid[], integer) to anon;
