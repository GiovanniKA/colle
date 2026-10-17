-- Troca completa (17/10): dar e receber cartas e/ou lacrados, com dinheiro pago ou recebido.
--
-- O que sai é vendido pelo valor combinado (lucro ou prejuízo contra o custo médio, como hoje).
-- O que entra custa: valor do que saiu + dinheiro pago + frete − dinheiro recebido, dividido pelo
-- preço de mercado (ou igual, ou à mão). Cartas ficam em transaction_lines; lacrados, nas suas
-- próprias movimentações (product_movements), ligadas à troca. Trocas antigas continuam valendo.
-- Sem "drop"/"delete" aqui: o lacrado que sai inteiro usa o product_sell que já existe.

alter table transactions
  add column cash_received_cents integer not null default 0 check (cash_received_cents >= 0),
  add column is_trade boolean not null default false;

alter table product_movements add column transaction_id bigint references transactions (id);
create index product_movements_tx on product_movements (transaction_id) where transaction_id is not null;

create function transaction_record_trade(p_key text, p_payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_gave jsonb := coalesce(p_payload->'gave', '[]'::jsonb);
  v_got jsonb := coalesce(p_payload->'got', '[]'::jsonb);
  v_method text := coalesce(p_payload->>'split_method', 'proportional');
  v_paid integer := coalesce((p_payload->>'cash_paid_cents')::integer, 0);
  v_received integer := coalesce((p_payload->>'cash_received_cents')::integer, 0);
  v_freight integer := coalesce((p_payload->>'freight_cents')::integer, 0);
  v_day date := coalesce((p_payload->>'happened_on')::date, (now() at time zone 'America/Sao_Paulo')::date);
  v_place text := nullif(trim(p_payload->>'place'), '');
  v_gave_total integer := 0;
  v_total integer;
  v_tx_id bigint;
  v_line jsonb;
  v_qty integer;
  v_value integer;
  v_pl integer;
  v_realized integer := 0;
  v_weights numeric[] := '{}';
  v_alloc integer[];
  v_price integer;
  v_fell_back boolean := false;
  v_i integer := 0;
  v_moves text := pg_get_serial_sequence('public.product_movements', 'id');
begin
  perform _require_access(p_key);
  if jsonb_array_length(v_gave) = 0 then raise exception 'Diga o que você deu na troca'; end if;
  if jsonb_array_length(v_got) = 0 then raise exception 'Diga o que você recebeu na troca'; end if;
  if v_paid < 0 or v_received < 0 or v_freight < 0 then raise exception 'Valor inválido'; end if;
  if v_method not in ('proportional', 'equal', 'manual') then raise exception 'Divisão inválida'; end if;

  for v_line in select * from jsonb_array_elements(v_gave) loop
    v_value := (v_line->>'value_cents')::integer;
    if v_value is null or v_value < 0 then raise exception 'Informe o valor de cada item que você deu'; end if;
    v_gave_total := v_gave_total + v_value;
  end loop;
  v_total := v_gave_total + v_paid + v_freight - v_received;
  if v_total < 0 then
    raise exception 'O dinheiro recebido é maior que o valor do que você deu: confira os valores';
  end if;

  insert into transactions (kind, happened_on, place, freight_cents, cash_cents, cash_received_cents, note, split_method, is_trade)
  values ('buy', v_day, v_place, v_freight, v_paid, v_received, p_payload->>'note', v_method, true)
  returning id into v_tx_id;

  -- O que saiu: cada item é vendido pelo valor combinado.
  for v_line in select * from jsonb_array_elements(v_gave) loop
    v_qty := (v_line->>'quantity')::integer;
    v_value := (v_line->>'value_cents')::integer;
    if v_qty is null or v_qty < 1 then raise exception 'Quantidade inválida'; end if;
    if v_line->>'kind' = 'product' then
      perform product_sell(p_key, (v_line->>'item_id')::uuid, v_qty, v_value, v_day, v_place);
      update product_movements set transaction_id = v_tx_id where id = currval(v_moves) returning realized_pl_cents into v_pl;
    else
      v_pl := _sell_copies(v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, v_value);
      insert into transaction_lines (transaction_id, role, card_id, variant, condition, quantity, unit_value_cents, realized_pl_cents)
      values (v_tx_id, 'tradein', v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, round(v_value::numeric / v_qty), v_pl);
    end if;
    v_realized := v_realized + coalesce(v_pl, 0);
  end loop;

  -- Como dividir o custo do que entrou.
  for v_line in select * from jsonb_array_elements(v_got) loop
    v_qty := (v_line->>'quantity')::integer;
    if v_qty is null or v_qty < 1 then raise exception 'Quantidade inválida'; end if;
    if v_method = 'manual' then
      v_weights := v_weights || coalesce((v_line->>'value_cents')::numeric, 0);
    elsif v_method = 'proportional' and not v_fell_back then
      v_price := case when v_line->>'kind' = 'product'
        then _product_price((v_line->>'product_id')::integer, v_line->>'language')
        else _best_price(v_line->>'card_id', v_line->>'variant') end;
      if v_price is null or v_price <= 0 then v_fell_back := true; else v_weights := v_weights || (v_price::numeric * v_qty); end if;
    end if;
  end loop;
  if v_method = 'manual' then
    if (select sum(w) from unnest(v_weights) w) <> v_total then
      raise exception 'O rateio manual não fecha: soma % difere do total %', (select sum(w) from unnest(v_weights) w), v_total;
    end if;
    v_alloc := v_weights::integer[];
  else
    if v_method = 'equal' or v_fell_back then
      v_weights := (select array_agg((e->>'quantity')::numeric order by o) from jsonb_array_elements(v_got) with ordinality x(e, o));
    end if;
    v_alloc := _allocate(v_total, v_weights);
  end if;

  -- O que entrou, com o custo de cada linha.
  for v_line in select * from jsonb_array_elements(v_got) loop
    v_i := v_i + 1;
    v_qty := (v_line->>'quantity')::integer;
    if v_line->>'kind' = 'product' then
      perform product_add(p_key, (v_line->>'product_id')::integer, v_line->>'language', v_qty, v_alloc[v_i], v_day, v_place);
      update product_movements set transaction_id = v_tx_id where id = currval(v_moves);
    else
      perform _add_copies(v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, v_alloc[v_i]);
      insert into transaction_lines (transaction_id, role, card_id, variant, condition, quantity, unit_value_cents)
      values (v_tx_id, 'acquired', v_line->>'card_id', v_line->>'variant', v_line->>'condition', v_qty, round(v_alloc[v_i]::numeric / v_qty));
    end if;
  end loop;

  return jsonb_build_object('transaction_id', v_tx_id, 'realized_pl_cents', v_realized, 'fell_back_to_equal', v_fell_back);
end $$;
revoke execute on function transaction_record_trade(text, jsonb) from public, anon, authenticated;
grant execute on function transaction_record_trade(text, jsonb) to anon;

-- Histórico: cada movimentação de cartas traz também os lacrados que entraram ou saíram nela.
create or replace function transactions_list(p_key text, p_limit integer default 50, p_offset integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(ordered.tx order by ordered.happened_on desc, ordered.id desc)
    from (
      select t.happened_on, t.id, to_jsonb(t) || jsonb_build_object(
        'lines', (
          select coalesce(jsonb_agg(to_jsonb(l) || jsonb_build_object('card', to_jsonb(cs)) order by l.id), '[]'::jsonb)
          from transaction_lines l
          join card_search cs on cs.id = l.card_id
          where l.transaction_id = t.id),
        'products', (
          select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('product_name', p.name, 'image_url', p.image_url) order by m.id), '[]'::jsonb)
          from product_movements m
          join products p on p.id = m.product_id
          where m.transaction_id = t.id)) as tx
      from transactions t
      order by t.happened_on desc, t.id desc
      limit p_limit offset p_offset
    ) ordered
  ), '[]'::jsonb);
end $$;

-- Os lacrados de uma troca aparecem dentro dela, não soltos no histórico.
create or replace function product_movements_recent(p_key text, p_limit integer default 50) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(to_jsonb(m) || jsonb_build_object('product_name', p.name, 'image_url', p.image_url) order by m.happened_on desc, m.id desc)
    from (select * from product_movements where transaction_id is null
          order by happened_on desc, id desc limit least(greatest(p_limit, 1), 200)) m
    join products p on p.id = m.product_id
  ), '[]'::jsonb);
end $$;
