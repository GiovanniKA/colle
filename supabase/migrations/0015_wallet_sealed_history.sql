-- Histórico da Carteira com os lacrados: as movimentações de produtos, com nome e foto, das mais
-- novas para as mais antigas (a tela junta com as compras e vendas de cartas).
create function product_movements_recent(p_key text, p_limit integer default 50) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(to_jsonb(m) || jsonb_build_object('product_name', p.name, 'image_url', p.image_url) order by m.happened_on desc, m.id desc)
    from (select * from product_movements order by happened_on desc, id desc limit least(greatest(p_limit, 1), 200)) m
    join products p on p.id = m.product_id
  ), '[]'::jsonb);
end $$;
revoke execute on function product_movements_recent(text, integer) from public, anon, authenticated;
grant execute on function product_movements_recent(text, integer) to anon;
