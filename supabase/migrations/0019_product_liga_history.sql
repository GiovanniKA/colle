-- Histórico do menor preço da Liga de um lacrado, por idioma (gráfico da tela do produto).
-- volatile: toda função com a chave precisa poder gravar o contador de chaves erradas (0017).
create function product_liga_history(p_key text, p_product_id integer) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object('language', language, 'price_cents', price_cents, 'collected_at', collected_at)
                     order by collected_at, id)
    from product_liga_prices where product_id = p_product_id
  ), '[]'::jsonb);
end $$;
revoke execute on function product_liga_history(text, integer) from public, anon, authenticated;
grant execute on function product_liga_history(text, integer) to anon;
