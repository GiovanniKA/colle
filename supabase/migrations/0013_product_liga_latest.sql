-- Último menor preço da Liga de um produto, por idioma (para a tela do produto, mesmo sem tê-lo).
create function product_liga_latest(p_key text, p_product_id integer) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object('language', l.language, 'price_cents', l.price_cents, 'collected_at', l.collected_at, 'url', l.url))
    from (select distinct on (language) * from product_liga_prices where product_id = p_product_id
          order by language, collected_at desc, id desc) l
  ), '[]'::jsonb);
end $$;
revoke execute on function product_liga_latest(text, integer) from public, anon, authenticated;
grant execute on function product_liga_latest(text, integer) to anon;
