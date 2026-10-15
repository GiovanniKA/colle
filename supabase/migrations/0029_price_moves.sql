-- Alerta de preço (15/10): para cada cópia da coleção, o valor da Liga (regra de condição da 0027:
-- mesma condição, senão a próxima pior) na coleta mais recente e na anterior, de pelo menos 1 dia
-- antes (os pedidos do app não contam como "semana passada"). Só entra quando as duas vieram da
-- MESMA condição, para uma oferta que sumiu não parecer queda. O app decide o que é "muito".

-- _liga_pick numa coleta escolhida.
create function _liga_pick_at(p_card_id text, p_variant text, p_condition text, p_batch timestamptz,
  out price_cents integer, out condition text)
language sql stable security definer set search_path = public
as $$
  select min(q.price_cents), q.condition
  from price_quotes q
  where q.card_id = p_card_id and q.variant = p_variant and q.source = 'liga' and q.kind = 'min'
    and q.condition is not null and q.collected_at = p_batch
    and _condition_rank(q.condition) >= _condition_rank(p_condition)
  group by q.condition
  order by _condition_rank(q.condition)
  limit 1
$$;
revoke execute on function _liga_pick_at(text, text, text, timestamptz) from public, anon, authenticated;

create function price_moves(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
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
    where n.price_cents is not null and b.price_cents is not null and n.condition = b.condition
  ), '[]'::jsonb);
end $$;
