-- Correções da lojinha (registros do Supabase em 08/10):
-- 1. "Desativar agora" dava erro 400: a API do Supabase recusa UPDATE sem WHERE (proteção).
-- 2. "Aplicar a todas" mandava um pedido por item (2–4 s cada no celular): agora é um pedido só.

create or replace function shop_unpublish(p_key text) returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update shop_links set expires_at = now() where id and expires_at > now();
end $$;

-- Um % da Liga para muitos itens de uma vez: os que já estão na lojinha (quantidades ficam) ou a
-- coleção toda (cartas e lacrados, com todas as cópias).
create function shop_apply_percent(p_key text, p_percent integer, p_everything boolean) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if p_percent is null or p_percent not between 1 and 500 then raise exception 'Porcentagem inválida'; end if;
  if p_everything then
    insert into shop_items (collection_item_id, quantity, price_mode, percent)
    select id, quantity, 'percent', p_percent from collection_items
    on conflict (collection_item_id) do update set quantity = excluded.quantity, price_mode = 'percent',
      percent = excluded.percent, price_cents = null;
    insert into shop_items (product_item_id, quantity, price_mode, percent)
    select id, quantity, 'percent', p_percent from product_items
    on conflict (product_item_id) do update set quantity = excluded.quantity, price_mode = 'percent',
      percent = excluded.percent, price_cents = null;
  else
    update shop_items set price_mode = 'percent', percent = p_percent, price_cents = null where quantity > 0;
  end if;
  return shop_get(p_key);
end $$;

revoke execute on function shop_apply_percent(text, integer, boolean) from public, anon, authenticated;
grant execute on function shop_apply_percent(text, integer, boolean) to anon;
