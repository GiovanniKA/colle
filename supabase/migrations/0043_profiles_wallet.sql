-- Perfis, etapa 3 (17/10): movimentações, carteira e lacrados só do perfil da chave.
-- Tudo o que é gravado dentro de um pedido com chave recebe o perfil dela sozinho (padrão das
-- colunas); fora de um pedido (SQL Editor, coletor), o padrão é o perfil 1, como sempre foi.
-- (Ao aplicar no ar, as linhas "drop constraint" vão para o SQL Editor.)

create function _profile_default() returns smallint
language sql stable set search_path = public
as $$ select coalesce(nullif(current_setting('app.profile', true), '')::smallint, 1) $$;
revoke execute on function _profile_default() from public, anon, authenticated;

alter table collection_items alter column profile_id set default _profile_default();
alter table wishlist_items alter column profile_id set default _profile_default();
alter table product_items alter column profile_id set default _profile_default();
alter table product_movements alter column profile_id set default _profile_default();
alter table transactions alter column profile_id set default _profile_default();
alter table shop_items alter column profile_id set default _profile_default();
alter table wallet_snapshots alter column profile_id set default _profile_default();

create unique index product_items_profile_product on product_items (profile_id, product_id, language);
alter table product_items drop constraint product_items_product_id_language_key;
alter table wallet_snapshots drop constraint wallet_snapshots_pkey;
create unique index wallet_snapshots_profile_day on wallet_snapshots (profile_id, day);

create or replace function product_add(p_key text, p_product_id integer, p_language text, p_quantity integer,
  p_total_cents integer default null, p_happened_on date default null, p_place text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item product_items;
  v_paid boolean := p_total_cents is not null;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 1 and 9999 then raise exception 'Quantidade inválida'; end if;
  if v_paid and p_total_cents < 0 then raise exception 'Valor inválido'; end if;
  insert into product_items (profile_id, product_id, language, quantity, cost_cents, cost_quantity)
  values (_profile(), p_product_id, p_language, p_quantity, coalesce(p_total_cents, 0), case when v_paid then p_quantity else 0 end)
  on conflict (profile_id, product_id, language) do update set
    quantity = product_items.quantity + excluded.quantity,
    cost_cents = product_items.cost_cents + excluded.cost_cents,
    cost_quantity = product_items.cost_quantity + excluded.cost_quantity,
    updated_at = now()
  returning * into v_item;
  insert into product_movements (product_id, language, kind, quantity, total_cents, happened_on, place)
  values (p_product_id, p_language, case when v_paid then 'buy' else 'add' end, p_quantity, coalesce(p_total_cents, 0),
          coalesce(p_happened_on, (now() at time zone 'America/Sao_Paulo')::date), nullif(trim(p_place), ''));
  return _product_item_json(v_item);
end $$;

create or replace function product_sell(p_key text, p_item_id uuid, p_quantity integer, p_total_cents integer,
  p_happened_on date default null, p_place text default null)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item product_items;
  v_with_cost integer;
  v_base integer;
  v_pl integer;
begin
  perform _require_access(p_key);
  select * into v_item from product_items where id = p_item_id and profile_id = _profile() for update;
  if not found then raise exception 'Item não encontrado'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > v_item.quantity then
    raise exception 'Você tem % unidade(s) para vender', v_item.quantity;
  end if;
  if p_total_cents is null or p_total_cents < 0 then raise exception 'Valor inválido'; end if;
  v_with_cost := least(p_quantity, v_item.cost_quantity);
  v_base := case when v_item.cost_quantity > 0 then round(v_item.cost_cents::numeric * v_with_cost / v_item.cost_quantity) else 0 end;
  v_pl := case when v_with_cost > 0 then round(p_total_cents::numeric * v_with_cost / p_quantity) - v_base end;
  insert into product_movements (product_id, language, kind, quantity, total_cents, realized_pl_cents, happened_on, place)
  values (v_item.product_id, v_item.language, 'sell', p_quantity, p_total_cents, v_pl,
          coalesce(p_happened_on, (now() at time zone 'America/Sao_Paulo')::date), nullif(trim(p_place), ''));
  if p_quantity = v_item.quantity then
    delete from product_items where id = v_item.id;
    return null;
  end if;
  update product_items set quantity = quantity - p_quantity, cost_cents = cost_cents - v_base,
    cost_quantity = cost_quantity - v_with_cost, updated_at = now()
  where id = v_item.id returning * into v_item;
  return _product_item_json(v_item);
end $$;

create or replace function product_set_quantity(p_key text, p_item_id uuid, p_quantity integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_item product_items;
  v_keep integer;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 0 and 9999 then raise exception 'Quantidade inválida'; end if;
  if p_quantity = 0 then
    delete from product_items where id = p_item_id and profile_id = _profile();
    if not found then raise exception 'Item não encontrado'; end if;
    return null;
  end if;
  select * into v_item from product_items where id = p_item_id and profile_id = _profile() for update;
  if not found then raise exception 'Item não encontrado'; end if;
  v_keep := least(v_item.cost_quantity, p_quantity);
  update product_items set quantity = p_quantity,
    cost_cents = case when v_item.cost_quantity > 0 then round(v_item.cost_cents::numeric * v_keep / v_item.cost_quantity) else 0 end,
    cost_quantity = v_keep, updated_at = now()
  where id = p_item_id returning * into v_item;
  return _product_item_json(v_item);
end $$;

create or replace function product_collection_list(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(_product_item_json(i) order by i.created_at desc)
                   from product_items i where i.profile_id = _profile()), '[]'::jsonb);
end $$;

create or replace function product_movements_list(p_key text, p_product_id integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(to_jsonb(m) order by m.happened_on desc, m.id desc)
                   from product_movements m where m.product_id = p_product_id and m.profile_id = _profile()), '[]'::jsonb);
end $$;

create or replace function product_movements_recent(p_key text, p_limit integer default 50)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(to_jsonb(m) || jsonb_build_object('product_name', p.name, 'image_url', p.image_url) order by m.happened_on desc, m.id desc)
    from (select * from product_movements where transaction_id is null and profile_id = _profile()
          order by happened_on desc, id desc limit least(greatest(p_limit, 1), 200)) m
    join products p on p.id = m.product_id
  ), '[]'::jsonb);
end $$;

create or replace function transactions_list(p_key text, p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql volatile security definer set search_path = public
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
      where t.profile_id = _profile()
      order by t.happened_on desc, t.id desc
      limit p_limit offset p_offset
    ) ordered
  ), '[]'::jsonb);
end $$;

-- A carteira de um perfil (por padrão, o do pedido).
create or replace function _wallet_realized(p_profile smallint) returns bigint
language sql stable security definer set search_path = public
as $$
  select coalesce((select sum(l.realized_pl_cents) from transaction_lines l join transactions t on t.id = l.transaction_id
                   where t.profile_id = p_profile and l.role in ('sold', 'tradein')), 0)
       + coalesce((select sum(realized_pl_cents) from product_movements where profile_id = p_profile), 0)
$$;
revoke execute on function _wallet_realized(smallint) from public, anon, authenticated;

create function _wallet_take_snapshot(p_profile smallint) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_invested bigint;
  v_market bigint;
begin
  select coalesce(sum(cost_cents), 0), coalesce(sum(coalesce(price, 0)::bigint * quantity), 0)
  into v_invested, v_market
  from (select cost_cents, quantity, _best_price(card_id, variant, condition) as price from collection_items where profile_id = p_profile
        union all
        select cost_cents, quantity, _product_price(product_id, language) from product_items where profile_id = p_profile) items;
  insert into wallet_snapshots (profile_id, day, invested_cents, market_cents, realized_cents)
  values (p_profile, (now() at time zone 'America/Sao_Paulo')::date, v_invested, v_market, _wallet_realized(p_profile))
  on conflict (profile_id, day) do update set invested_cents = excluded.invested_cents, market_cents = excluded.market_cents,
    realized_cents = excluded.realized_cents, taken_at = now();
end $$;
revoke execute on function _wallet_take_snapshot(smallint) from public, anon, authenticated;

-- A versão antiga, sem perfil, fica valendo para o perfil do pedido (ou o 1).
create or replace function _wallet_take_snapshot() returns void
language sql security definer set search_path = public
as $$ select _wallet_take_snapshot(_profile_default()) $$;

-- Depois de cada coleta: uma foto da carteira de cada perfil.
create or replace function wallet_snapshot_after_collection() returns void
language sql security definer set search_path = public
as $$ select _wallet_take_snapshot(id) from profiles $$;

create or replace function wallet_history(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  perform _wallet_take_snapshot(_profile());
  return coalesce((select jsonb_agg(to_jsonb(s) - 'taken_at' - 'profile_id' order by s.day)
                   from wallet_snapshots s where s.profile_id = _profile()), '[]'::jsonb);
end $$;

create or replace function wallet_summary(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_profile smallint;
  v_invested bigint;
  v_market bigint;
  v_unrealized bigint;
begin
  perform _require_access(p_key);
  v_profile := _profile();
  select coalesce(sum(cost_cents), 0), coalesce(sum(coalesce(price, 0)::bigint * quantity), 0),
         coalesce(sum(case when price is not null then price::bigint * cost_quantity - cost_cents else 0 end), 0)
  into v_invested, v_market, v_unrealized
  from (select cost_cents, cost_quantity, quantity, _best_price(card_id, variant, condition) as price from collection_items where profile_id = v_profile
        union all
        select cost_cents, cost_quantity, quantity, _product_price(product_id, language) from product_items where profile_id = v_profile) items;

  return jsonb_build_object(
    'invested_cents', v_invested,
    'market_cents', v_market,
    'realized_cents', _wallet_realized(v_profile),
    'unrealized_cents', v_unrealized,
    'cards', (select count(distinct card_id) from collection_items where profile_id = v_profile),
    'copies', (select coalesce(sum(quantity), 0) from collection_items where profile_id = v_profile),
    'sealed', (select coalesce(sum(quantity), 0) from product_items where profile_id = v_profile),
    'without_price', (select count(*) from collection_items where profile_id = v_profile and _best_price(card_id, variant, condition) is null)
                     + (select count(*) from product_items where profile_id = v_profile and _product_price(product_id, language) is null),
    'without_cost', (select coalesce(sum(quantity - cost_quantity), 0) from collection_items where profile_id = v_profile)
                    + (select coalesce(sum(quantity - cost_quantity), 0) from product_items where profile_id = v_profile)
  );
end $$;
