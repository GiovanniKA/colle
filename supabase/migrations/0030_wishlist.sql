-- Lista de desejos (15/10): cartas que o dono quer, com o menor preço da Liga na condição
-- escolhida OU MELHOR (quem compra aceita uma carta melhor; ao contrário do valor da coleção,
-- 0027) e um "avisar abaixo de". Sem esse valor, o primeiro preço da Liga visto vira ele, e o app
-- avisa quando o preço fica abaixo. Tirar da lista só marca removed_at (o MCP não aceita apagar).
-- O coletor do Mac busca as cartas da lista toda semana, junto com a coleção.

create table wishlist_items (
  id uuid primary key default gen_random_uuid(),
  card_id text not null references cards(id),
  variant text not null check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo')),
  condition text not null default 'NM' check (condition in ('NM', 'SP', 'MP', 'HP', 'D')),
  target_cents integer check (target_cents > 0),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (card_id, variant)
);
alter table wishlist_items enable row level security;
revoke all on wishlist_items from anon, authenticated;

-- Menor oferta de loja na condição ou melhor, na coleta mais recente da carta.
create function _wish_pick(p_card_id text, p_variant text, p_condition text,
  out price_cents integer, out condition text, out collected_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select q.price_cents, q.condition, q.collected_at
  from price_quotes q
  where q.card_id = p_card_id and q.variant = p_variant and q.source = 'liga' and q.kind = 'min'
    and q.condition is not null and _condition_rank(q.condition) <= _condition_rank(p_condition)
    and q.collected_at = (select max(l.collected_at) from price_quotes l
                          where l.card_id = p_card_id and l.source = 'liga' and l.condition is not null)
  order by q.price_cents, _condition_rank(q.condition)
  limit 1
$$;

create function _wish_json(p_item wishlist_items) returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', p_item.id, 'card_id', p_item.card_id, 'variant', p_item.variant,
           'condition', p_item.condition, 'target_cents', p_item.target_cents, 'created_at', p_item.created_at,
           'liga_cents', p.price_cents, 'liga_condition', p.condition, 'liga_at', p.collected_at,
           'card', to_jsonb(cs))
  from card_search cs, _wish_pick(p_item.card_id, p_item.variant, p_item.condition) p
  where cs.id = p_item.card_id
$$;

revoke execute on function _wish_pick(text, text, text), _wish_json(wishlist_items) from public, anon, authenticated;

create function wishlist_list(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update wishlist_items w set target_cents = (_wish_pick(w.card_id, w.variant, w.condition)).price_cents
  where w.removed_at is null and w.target_cents is null
    and (_wish_pick(w.card_id, w.variant, w.condition)).price_cents is not null;
  return coalesce((select jsonb_agg(_wish_json(w) order by w.created_at desc, w.id)
                   from wishlist_items w where w.removed_at is null), '[]'::jsonb);
end $$;

-- Põe ou muda um desejo (uma linha por carta e versão). Sem preço recente, pede a carta ao Mac.
create function wishlist_set(p_key text, p_card_id text, p_variant text, p_condition text, p_target_cents integer)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item wishlist_items;
begin
  perform _require_access(p_key);
  insert into wishlist_items (card_id, variant, condition, target_cents)
  values (p_card_id, p_variant, p_condition, p_target_cents)
  on conflict (card_id, variant) do update
    set condition = excluded.condition, target_cents = excluded.target_cents, removed_at = null,
        created_at = case when wishlist_items.removed_at is null then wishlist_items.created_at else now() end
  returning * into v_item;
  if not exists (select 1 from price_quotes where card_id = p_card_id and source = 'liga'
                 and condition is not null and collected_at > now() - interval '7 days') then
    perform price_request(p_key, p_card_id);
  end if;
  return _wish_json(v_item);
end $$;

create function wishlist_remove(p_key text, p_card_id text, p_variant text) returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update wishlist_items set removed_at = now()
  where card_id = p_card_id and variant = p_variant and removed_at is null;
end $$;
