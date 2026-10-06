-- Rodada 2: preços por lote de cartas (busca, prévia, coleção), favorito casando pelo nome,
-- histórico de preço da carta e evolução da carteira.

-- Últimos preços só destas cartas (a busca e a coleção pedem as que estão na tela). Mesmo
-- formato de prices_latest, que fica pesado agora que o preço de fora cobre o catálogo todo.
create function prices_for_cards(p_key text, p_card_ids text[]) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if coalesce(array_length(p_card_ids, 1), 0) > 1000 then
    raise exception 'No máximo 1000 cartas por vez';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(q) - 'id' order by q.card_id, q.variant, q.source, q.kind, q.condition)
    from (
      select distinct on (pq.card_id, pq.variant, pq.source, pq.kind, pq.condition) pq.*
      from price_quotes pq
      where pq.card_id = any (p_card_ids)
      order by pq.card_id, pq.variant, pq.source, pq.kind, pq.condition, pq.collected_at desc
    ) q
  ), '[]'::jsonb);
end $$;

-- Nome para comparar carta da Liga com carta do catálogo (mesma regra do coletor, liga.py):
-- sem o que vem entre parênteses, sem acento, maiúsculas ou símbolos; "Basic Metal Energy" =
-- "Metal Energy".
create function _card_name_key(p_name text) returns text
language sql immutable
as $$
  select regexp_replace(
    translate(
      lower(regexp_replace(regexp_replace(coalesce(p_name, ''), '\s*\([^)]*\)', '', 'g'),
                           '^\s*basic\s+(\w+\s+energy)\s*$', '\1', 'i')),
      'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]', '', 'g')
$$;

-- O favorito "Salvar preço" agora manda também o nome da carta (título da página da Liga).
-- Com o nome, casa por número E nome; se a coleção for numerada diferente na Liga (ex.: 30th
-- Classic Collection), usa a única carta da coleção com aquele nome. Sem nome (favorito
-- antigo), continua só pelo número.
create or replace function price_capture_liga(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_number text := upper(ltrim(coalesce(p_payload->>'number', ''), '0'));
  v_name text := nullif(split_part(coalesce(p_payload->>'name', ''), ':', 1), '');
  v_card cards;
  v_extra record;
  v_variant text;
  v_rows integer;
  v_saved integer := 0;
  v_skipped text[] := '{}';
begin
  perform _require_access(p_key);
  if v_number = '' then v_number := '0'; end if;
  if jsonb_typeof(p_payload->'prices') is distinct from 'object' then
    raise exception 'Preços da Liga em formato inesperado';
  end if;

  begin
    select c.* into strict v_card
    from cards c
    where c.number_key = v_number and c.set_id in (select * from _liga_sets(p_payload->>'set_name'))
      and (v_name is null or _card_name_key(c.name) = _card_name_key(v_name));
  exception when no_data_found or too_many_rows then
    begin
      if v_name is null then raise no_data_found; end if;
      select c.* into strict v_card
      from cards c
      where c.set_id in (select * from _liga_sets(p_payload->>'set_name'))
        and _card_name_key(c.name) = _card_name_key(v_name);
    exception when no_data_found or too_many_rows then
      raise exception 'Não achei a carta % #% no catálogo', p_payload->>'set_name', p_payload->>'number';
    end;
  end;

  for v_extra in select key, value from jsonb_each(p_payload->'prices') loop
    -- "0" é o anúncio sem marcação de Foil/Reverse. Numa carta que só existe em Foil
    -- (ex.: ilustrações raras), isso é a própria versão Foil, mas ela já vem em "2";
    -- então "0" só vale para cartas que têm a versão Normal.
    v_variant := case
      when v_extra.key = '0' and v_card.has_normal then 'normal'
      when v_extra.key = '2' and v_card.has_holo then 'holo'
      when v_extra.key = '3' and v_card.has_reverse then 'reverse'
    end;
    if v_variant is null or jsonb_typeof(v_extra.value) <> 'object' then
      v_skipped := v_skipped || v_extra.key;
      continue;
    end if;
    insert into price_quotes (card_id, variant, source, kind, price_cents, url)
    select v_card.id, v_variant, 'liga', k.kind, round((v_extra.value->>k.field)::numeric * 100), p_payload->>'url'
    from (values ('min', 'p'), ('avg', 'm'), ('max', 'g')) as k(kind, field)
    where v_extra.value->>k.field ~ '^[0-9]+(\.[0-9]+)?$' and (v_extra.value->>k.field)::numeric > 0;
    get diagnostics v_rows = row_count;
    v_saved := v_saved + v_rows;
  end loop;

  return jsonb_build_object('card_id', v_card.id, 'name', v_card.name, 'saved', v_saved, 'skipped', to_jsonb(v_skipped));
end $$;

-- Histórico de preço de uma carta: menor da Liga por condição (e o resumo) e o convertido,
-- do mais antigo para o mais recente.
create function price_history(p_key text, p_card_id text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'variant', h.variant, 'source', h.source, 'condition', h.condition,
      'price_cents', h.price_cents, 'collected_at', h.collected_at) order by h.collected_at)
    from (
      select variant, source, condition, price_cents, collected_at
      from price_quotes
      where card_id = p_card_id
        and ((source = 'liga' and kind = 'min') or (source = 'tcgplayer' and kind = 'market'))
      order by collected_at desc
      limit 2000
    ) h
  ), '[]'::jsonb);
end $$;

-- Evolução da carteira: uma foto por dia (a última do dia vale), tirada quando o dono abre a
-- carteira e depois de cada coleta semanal.
create table wallet_snapshots (
  day date primary key,
  invested_cents bigint not null,
  market_cents bigint not null,
  realized_cents bigint not null,
  taken_at timestamptz not null default now()
);
alter table wallet_snapshots enable row level security;
revoke all on wallet_snapshots from anon, authenticated;

create function _wallet_take_snapshot() returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_invested bigint;
  v_market bigint;
  v_realized bigint;
begin
  select coalesce(sum(cost_cents), 0), coalesce(sum(coalesce(_best_price(card_id, variant, condition), 0)::bigint * quantity), 0)
  into v_invested, v_market
  from collection_items;
  select coalesce(sum(realized_pl_cents), 0) into v_realized
  from transaction_lines where role in ('sold', 'tradein');
  insert into wallet_snapshots (day, invested_cents, market_cents, realized_cents)
  values ((now() at time zone 'America/Sao_Paulo')::date, v_invested, v_market, v_realized)
  on conflict (day) do update set invested_cents = excluded.invested_cents, market_cents = excluded.market_cents,
    realized_cents = excluded.realized_cents, taken_at = now();
end $$;

-- O app chama ao abrir a carteira: tira a foto de hoje e devolve todas, da mais antiga à mais nova.
create function wallet_history(p_key text) returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  perform _wallet_take_snapshot();
  return coalesce((select jsonb_agg(to_jsonb(s) - 'taken_at' order by s.day) from wallet_snapshots s), '[]'::jsonb);
end $$;

-- O coletor (chave de serviço) chama depois de cada coleta semanal.
create function wallet_snapshot_after_collection() returns void
language sql security definer set search_path = public
as $$ select _wallet_take_snapshot() $$;

-- Toda função nova precisa deste revoke (o Supabase libera funções novas para o público).
revoke execute on function
  prices_for_cards(text, text[]), _card_name_key(text), price_history(text, text),
  _wallet_take_snapshot(), wallet_history(text), wallet_snapshot_after_collection()
  from public, anon, authenticated;
grant execute on function prices_for_cards(text, text[]) to anon;
grant execute on function price_history(text, text) to anon;
grant execute on function wallet_history(text) to anon;
grant execute on function wallet_snapshot_after_collection() to service_role;

-- Último preço convertido de cada carta/versão, para o coletor só gravar o que mudou (o preço
-- de fora agora cobre o catálogo todo). Só a chave de serviço usa.
create function converted_latest() returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('card_id', card_id, 'variant', variant,
    'original_amount', original_amount, 'collected_at', collected_at)), '[]'::jsonb)
  from (
    select distinct on (card_id, variant) card_id, variant, original_amount, collected_at
    from price_quotes
    where source = 'tcgplayer'
    order by card_id, variant, collected_at desc
  ) latest
$$;
revoke execute on function converted_latest() from public, anon, authenticated;
grant execute on function converted_latest() to service_role;
