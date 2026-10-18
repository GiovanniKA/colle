-- Perfis, etapa 4 (17/10): cada perfil tem a sua lojinha (nome, texto, itens e link).
-- A página pública continua achando a lojinha só pelo código do link.
-- (Ao aplicar no ar, as linhas "drop constraint" vão para o SQL Editor.)

alter table shop_settings add column profile_id smallint not null default _profile_default() references profiles (id);
alter table shop_links add column profile_id smallint not null default _profile_default() references profiles (id);
alter table shop_settings drop constraint shop_settings_pkey;
create unique index shop_settings_profile on shop_settings (profile_id);
alter table shop_links drop constraint shop_links_pkey;
create unique index shop_links_profile on shop_links (profile_id);

create or replace function shop_apply_percent(p_key text, p_percent integer, p_everything boolean)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if p_percent is null or p_percent not between 1 and 500 then raise exception 'Porcentagem inválida'; end if;
  if p_everything then
    insert into shop_items (collection_item_id, quantity, price_mode, percent)
    select id, quantity, 'percent', p_percent from collection_items where profile_id = _profile()
    on conflict (collection_item_id) do update set quantity = excluded.quantity, price_mode = 'percent',
      percent = excluded.percent, price_cents = null;
    insert into shop_items (product_item_id, quantity, price_mode, percent)
    select id, quantity, 'percent', p_percent from product_items where profile_id = _profile()
    on conflict (product_item_id) do update set quantity = excluded.quantity, price_mode = 'percent',
      percent = excluded.percent, price_cents = null;
  else
    update shop_items set price_mode = 'percent', percent = p_percent, price_cents = null
    where quantity > 0 and profile_id = _profile();
  end if;
  return shop_get(p_key);
end $$;

create or replace function shop_get(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return jsonb_build_object(
    'title', coalesce((select title from shop_settings where profile_id = _profile()), ''),
    'description', coalesce((select description from shop_settings where profile_id = _profile()), ''),
    'show_liga', coalesce((select show_liga from shop_settings where profile_id = _profile()), false),
    'items', coalesce((select jsonb_agg(_shop_item_json(s) order by s.created_at) from shop_items s
                       where s.quantity > 0 and s.profile_id = _profile()), '[]'::jsonb),
    'link', (select jsonb_build_object('created_at', created_at, 'expires_at', expires_at)
             from shop_links where profile_id = _profile() and expires_at > now()));
end $$;

create or replace function shop_publish(p_key text, p_days integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_expires timestamptz;
  v_show_liga boolean;
  v_snapshot jsonb;
begin
  perform _require_access(p_key);
  v_show_liga := coalesce((select show_liga from shop_settings where profile_id = _profile()), false);
  if p_days not in (1, 3, 7) then raise exception 'Escolha 1, 3 ou 7 dias'; end if;
  v_expires := now() + make_interval(days => p_days);
  v_snapshot := jsonb_build_object(
    'title', coalesce((select title from shop_settings where profile_id = _profile()), ''),
    'description', coalesce((select description from shop_settings where profile_id = _profile()), ''),
    'priced_at', now(),
    'expires_at', v_expires,
    'items', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'kind', j->>'kind', 'name', j->>'name', 'set_name', j->>'set_name', 'number', j->>'number',
               'variant', j->>'variant', 'condition', j->>'condition', 'language', j->>'language',
               'kind_name', j->>'kind_name', 'quantity', (j->>'quantity')::integer,
               'price_cents', (j->>'final_cents')::integer,
               'liga_cents', case when v_show_liga then (j->>'liga_cents')::integer end,
               'liga_condition', case when v_show_liga and j->>'liga_condition' <> j->>'condition' then j->>'liga_condition' end,
               'image_url', j->>'image_url', 'fallback_image_small', j->>'fallback_image_small',
               'fallback_image_large', j->>'fallback_image_large'))
             order by j->>'kind', j->>'name')
      from (select _shop_item_json(s) j from shop_items s where s.quantity > 0 and s.profile_id = _profile()) x
      where (j->>'quantity')::integer > 0), '[]'::jsonb));
  insert into shop_links (profile_id, token_hash, snapshot, created_at, expires_at)
  values (_profile(), _key_hash(v_token), v_snapshot, now(), v_expires)
  on conflict (profile_id) do update set token_hash = excluded.token_hash, snapshot = excluded.snapshot,
    created_at = excluded.created_at, expires_at = excluded.expires_at;
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end $$;

create or replace function shop_set_item(p_key text, p_kind text, p_item_id uuid, p_quantity integer,
  p_price_mode text, p_price_cents integer, p_percent integer)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare
  v_owned integer;
  v_row shop_items;
begin
  perform _require_access(p_key);
  if p_kind = 'card' then
    select quantity into v_owned from collection_items where id = p_item_id and profile_id = _profile();
  elsif p_kind = 'product' then
    select quantity into v_owned from product_items where id = p_item_id and profile_id = _profile();
  end if;
  if v_owned is null then raise exception 'Item não encontrado na coleção'; end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > v_owned then
    raise exception 'Quantidade inválida (você tem %)', v_owned;
  end if;
  if p_quantity = 0 then -- tira da lojinha (o item continua na coleção)
    update shop_items set quantity = 0
    where (p_kind = 'card' and collection_item_id = p_item_id) or (p_kind = 'product' and product_item_id = p_item_id);
    return null;
  end if;
  if p_price_mode not in ('fixed', 'percent', 'ask')
     or (p_price_mode = 'fixed' and (p_price_cents is null or p_price_cents not between 0 and 100000000))
     or (p_price_mode = 'percent' and (p_percent is null or p_percent not between 1 and 500)) then
    raise exception 'Preço inválido';
  end if;
  select * into v_row from shop_items
  where (p_kind = 'card' and collection_item_id = p_item_id) or (p_kind = 'product' and product_item_id = p_item_id);
  if found then
    update shop_items set quantity = p_quantity, price_mode = p_price_mode,
      price_cents = case when p_price_mode = 'fixed' then p_price_cents end,
      percent = case when p_price_mode = 'percent' then p_percent end
    where id = v_row.id returning * into v_row;
  else
    insert into shop_items (collection_item_id, product_item_id, quantity, price_mode, price_cents, percent)
    values (case when p_kind = 'card' then p_item_id end, case when p_kind = 'product' then p_item_id end,
            p_quantity, p_price_mode,
            case when p_price_mode = 'fixed' then p_price_cents end, case when p_price_mode = 'percent' then p_percent end)
    returning * into v_row;
  end if;
  return _shop_item_json(v_row);
end $$;

create or replace function shop_set_settings(p_key text, p_description text, p_show_liga boolean)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if length(coalesce(p_description, '')) > 500 then raise exception 'Texto muito longo (até 500 letras)'; end if;
  insert into shop_settings (profile_id, description, show_liga)
  values (_profile(), btrim(coalesce(p_description, '')), coalesce(p_show_liga, false))
  on conflict (profile_id) do update set description = excluded.description, show_liga = excluded.show_liga, updated_at = now();
  return shop_get(p_key);
end $$;

create or replace function shop_set_title(p_key text, p_title text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if length(btrim(coalesce(p_title, ''))) > 60 then raise exception 'Nome muito longo (até 60 letras)'; end if;
  insert into shop_settings (profile_id, title) values (_profile(), btrim(coalesce(p_title, '')))
  on conflict (profile_id) do update set title = excluded.title, updated_at = now();
  return shop_get(p_key);
end $$;

create or replace function shop_unpublish(p_key text)
returns void language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  update shop_links set expires_at = now() where profile_id = _profile() and expires_at > now();
end $$;
