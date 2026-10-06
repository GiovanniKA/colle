-- Coletor da Liga: preço por condição, cartas acompanhadas (populares) e pedidos do app.
--
-- O coletor roda no Mac do dono com a chave de serviço (não passa por estas funções); o app
-- só pede preços e lê o que foi coletado, sempre com a chave pessoal.

-- Menor preço de loja por condição. Linhas sem condição continuam sendo o resumo da versão
-- (menor/médio/maior de todas as ofertas, como o favorito "Salvar preço" grava).
alter table price_quotes
  add column condition text check (condition in ('M', 'NM', 'SP', 'MP', 'HP', 'D'));

drop index price_quotes_lookup;
create index price_quotes_lookup on price_quotes (card_id, variant, source, kind, condition, collected_at desc);

-- As 100 cartas populares que o coletor acompanha além da coleção (refeita a cada coleta).
create table tracked_cards (
  card_id text primary key references cards (id),
  reason text not null,
  rank integer not null,
  updated_at timestamptz not null default now()
);

-- Cartas que o app pediu para buscar na Liga (o coletor confere a cada 10 minutos).
-- Atendido: a linha some. Não achada na Liga (ou sem oferta): fica com attempted_at e não é
-- pedida de novo por 7 dias. Erro na página: attempts sobe; depois de 3, vale como tentada.
create table price_requests (
  card_id text primary key references cards (id),
  requested_at timestamptz not null default now(),
  attempts integer not null default 0,
  attempted_at timestamptz
);

alter table tracked_cards enable row level security;
alter table price_requests enable row level security;
revoke all on tracked_cards, price_requests from anon, authenticated;

-- 1 = M (melhor) ... 6 = D (pior).
create function _condition_rank(p_condition text) returns integer
language sql immutable
as $$ select array_position(array['M', 'NM', 'SP', 'MP', 'HP', 'D'], p_condition) $$;

-- Valor na Liga de uma cópia nesta condição: o menor preço de loja na mesma condição ou melhor,
-- da coleta mais recente da carta. Sem coleta por condição, usa o resumo da versão (menor de
-- todas as ofertas). Com coleta, mas sem oferta nessa condição ou melhor, devolve null (e o
-- valor vem da próxima fonte).
create function _liga_value(p_card_id text, p_variant text, p_condition text) returns integer
language plpgsql stable security definer set search_path = public
as $$
declare
  v_batch timestamptz;
  v_price integer;
begin
  if p_condition is not null then
    select max(collected_at) into v_batch
    from price_quotes
    where card_id = p_card_id and source = 'liga' and condition is not null;
    if v_batch is not null then
      select min(price_cents) into v_price
      from price_quotes
      where card_id = p_card_id and variant = p_variant and source = 'liga' and kind = 'min'
        and condition is not null and collected_at = v_batch
        and _condition_rank(condition) <= _condition_rank(p_condition);
      return v_price;
    end if;
  end if;
  select price_cents into v_price
  from price_quotes
  where card_id = p_card_id and variant = p_variant and source = 'liga' and kind = 'min' and condition is null
  order by collected_at desc, id desc
  limit 1;
  return v_price;
end $$;

-- Preço de mercado de uma cópia: Liga (pela condição) > MYP > manual > TCGplayer convertido.
create function _best_price(p_card_id text, p_variant text, p_condition text) returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(
    _liga_value(p_card_id, p_variant, p_condition),
    (select pq.price_cents
     from price_quotes pq
     join (values ('mypcards', 'min', 2), ('manual', 'market', 3), ('tcgplayer', 'market', 4))
       as r (source, kind, rank) on r.source = pq.source and r.kind = pq.kind
     where pq.card_id = p_card_id and pq.variant = p_variant
     order by r.rank, pq.collected_at desc, pq.id desc
     limit 1)
  )
$$;

-- A versão sem condição (usada no rateio proporcional da compra) passa a usar a regra acima.
create or replace function _best_price(p_card_id text, p_variant text) returns integer
language sql stable security definer set search_path = public
as $$ select _best_price(p_card_id, p_variant, null) $$;

-- Painel da carteira: agora cada cópia vale pela sua condição.
create or replace function wallet_summary(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_invested integer;
  v_market integer;
  v_unrealized integer;
  v_realized integer;
begin
  perform _require_access(p_key);
  select
    coalesce(sum(cost_cents), 0),
    coalesce(sum(coalesce(price, 0)::bigint * quantity), 0),
    coalesce(sum(case when price is not null then price::bigint * cost_quantity - cost_cents else 0 end), 0)
  into v_invested, v_market, v_unrealized
  from (select *, _best_price(card_id, variant, condition) as price from collection_items) items;

  select coalesce(sum(realized_pl_cents), 0) into v_realized
  from transaction_lines where role in ('sold', 'tradein');

  return jsonb_build_object(
    'invested_cents', v_invested,
    'market_cents', v_market,
    'realized_cents', v_realized,
    'unrealized_cents', v_unrealized,
    'cards', (select count(distinct card_id) from collection_items),
    'copies', (select coalesce(sum(quantity), 0) from collection_items),
    'without_price', (select count(*) from collection_items where _best_price(card_id, variant, condition) is null),
    'without_cost', (select coalesce(sum(quantity - cost_quantity), 0) from collection_items)
  );
end $$;

-- Último preço de cada carta/versão/fonte/tipo/condição.
create or replace function prices_latest(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(to_jsonb(q) - 'id' order by q.card_id, q.variant, q.source, q.kind, q.condition)
    from (
      select distinct on (pq.card_id, pq.variant, pq.source, pq.kind, pq.condition) pq.*
      from price_quotes pq
      order by pq.card_id, pq.variant, pq.source, pq.kind, pq.condition, pq.collected_at desc
    ) q
  ), '[]'::jsonb);
end $$;

-- O app pede o preço de uma carta (ao abrir uma carta sem valor). Pedir de novo só renova a
-- data; uma carta já tentada sem sucesso só volta à fila depois de 7 dias.
create function price_request(p_key text, p_card_id text) returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if not exists (select 1 from cards where id = p_card_id) then
    raise exception 'Carta % não existe no catálogo', p_card_id;
  end if;
  insert into price_requests (card_id) values (p_card_id)
  on conflict (card_id) do update set requested_at = now(), attempts = 0, attempted_at = null
  where price_requests.attempted_at is null or price_requests.attempted_at < now() - interval '7 days';
end $$;

-- Cartas com pedido ainda não atendido (o app mostra "buscando na Liga").
create function price_requests_pending(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(card_id order by requested_at) from price_requests
                   where attempted_at is null), '[]'::jsonb);
end $$;

-- Toda função nova precisa deste revoke (o Supabase libera funções novas para o público).
revoke execute on function
  _condition_rank(text), _liga_value(text, text, text), _best_price(text, text, text),
  price_request(text, text), price_requests_pending(text)
  from public, anon, authenticated;
grant execute on function price_request(text, text) to anon;
grant execute on function price_requests_pending(text) to anon;
