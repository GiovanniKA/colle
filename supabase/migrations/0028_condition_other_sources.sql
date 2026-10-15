-- Complemento da 0027: o preço da MYP (guardado em NM) e o do TCGplayer (mercado, carta em bom
-- estado) só valem para cópias NM ou melhores. Uma cópia SP/MP/HP/D sem preço da Liga na condição
-- dela ou pior fica sem valor, em vez de ganhar um preço de carta melhor. O preço manual vale sempre.
create or replace function _best_price(p_card_id text, p_variant text, p_condition text) returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(
    _liga_value(p_card_id, p_variant, p_condition),
    (select pq.price_cents
     from price_quotes pq
     join (values ('mypcards', 'min', 2), ('manual', 'market', 3), ('tcgplayer', 'market', 4))
       as r (source, kind, rank) on r.source = pq.source and r.kind = pq.kind
     where pq.card_id = p_card_id and pq.variant = p_variant
       and (pq.source = 'manual' or p_condition is null or _condition_rank(p_condition) <= _condition_rank('NM'))
     order by r.rank, pq.collected_at desc, pq.id desc
     limit 1)
  )
$$;
