-- Preço da MYP pelo favorito "Salvar preço": o dono abre a carta na MYP a partir do app, toca no
-- favorito, e o app manda o menor preço de loja/vendedor certificado (NM ou melhor, EN/PT) de cada
-- versão. Um valor por versão, sem condição: vale como o preço NM da MYP.
create function price_capture_myp(p_key text, p_card_id text, p_url text, p_prices jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_card cards;
  v_rows integer;
begin
  perform _require_access(p_key);
  select * into v_card from cards where id = p_card_id;
  if not found then
    raise exception 'Carta % não está no catálogo', p_card_id;
  end if;
  if jsonb_typeof(p_prices) is distinct from 'object' then
    raise exception 'Preços da MYP em formato inesperado';
  end if;
  insert into price_quotes (card_id, variant, source, kind, price_cents, url)
  select v_card.id, e.key, 'mypcards', 'min', (e.value #>> '{}')::integer, p_url
  from jsonb_each(p_prices) e
  where (e.value #>> '{}') ~ '^[1-9][0-9]{0,8}$'
    and case e.key
      when 'normal' then v_card.has_normal
      when 'holo' then v_card.has_holo
      when 'reverse' then v_card.has_reverse
      when 'first_edition' then v_card.has_first_edition
      when 'w_promo' then v_card.has_w_promo
      else false
    end;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('card_id', v_card.id, 'name', v_card.name, 'saved', v_rows);
end $$;

revoke execute on function price_capture_myp(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function price_capture_myp(text, text, text, jsonb) to anon;
