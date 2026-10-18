-- Lojinha (18/10): quem abre o link ordena por coleção, lançamento ou preço. Cada item do link
-- passa a guardar a data de lançamento (da expansão ou do lacrado) e a posição da carta na expansão.
-- Links feitos antes continuam abrindo (sem esses campos, a ordem por lançamento os põe no fim).
create or replace function _shop_item_json(p_item shop_items)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_out jsonb;
  v_liga integer;
  v_liga_condition text;
begin
  if p_item.collection_item_id is not null then
    select jsonb_build_object('kind', 'card', 'card_id', c.id, 'name', c.name, 'set_name', c.set_name,
             'number', c.local_id, 'variant', i.variant, 'condition', i.condition, 'owned', i.quantity,
             'image_url', c.image_url, 'fallback_image_small', c.fallback_image_small,
             'fallback_image_large', c.fallback_image_large,
             'release_date', c.release_date, 'number_sort', c.number_sort),
           (_liga_pick(i.card_id, i.variant, i.condition)).price_cents,
           (_liga_pick(i.card_id, i.variant, i.condition)).condition
    into v_out, v_liga, v_liga_condition
    from collection_items i join card_search c on c.id = i.card_id
    where i.id = p_item.collection_item_id;
  else
    select jsonb_build_object('kind', 'product', 'product_id', p.id, 'name', p.name, 'set_name', p.set_name,
             'kind_name', p.kind, 'language', i.language, 'owned', i.quantity, 'image_url', p.image_url,
             'release_date', p.released_on),
           (select l.price_cents from product_liga_prices l
            where l.product_id = i.product_id and l.language = i.language order by l.collected_at desc, l.id desc limit 1)
    into v_out, v_liga
    from product_items i join products p on p.id = i.product_id
    where i.id = p_item.product_item_id;
  end if;
  return v_out || jsonb_build_object(
    'id', p_item.id, 'collection_item_id', p_item.collection_item_id, 'product_item_id', p_item.product_item_id,
    'quantity', least(p_item.quantity, (v_out->>'owned')::integer),
    'price_mode', p_item.price_mode, 'price_cents', p_item.price_cents, 'percent', p_item.percent,
    'liga_cents', v_liga,
    'liga_condition', v_liga_condition, -- worse than the copy's when nothing sells in its condition
    'final_cents', case p_item.price_mode
      when 'fixed' then p_item.price_cents
      when 'percent' then round(v_liga * p_item.percent / 10000.0) * 100 -- reais inteiros
    end);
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
               'fallback_image_large', j->>'fallback_image_large',
               'release_date', j->>'release_date', 'number_sort', (j->>'number_sort')::numeric))
             order by j->>'kind', j->>'name')
      from (select _shop_item_json(s) j from shop_items s where s.quantity > 0 and s.profile_id = _profile()) x
      where (j->>'quantity')::integer > 0), '[]'::jsonb));
  insert into shop_links (profile_id, token_hash, snapshot, created_at, expires_at)
  values (_profile(), _key_hash(v_token), v_snapshot, now(), v_expires)
  on conflict (profile_id) do update set token_hash = excluded.token_hash, snapshot = excluded.snapshot,
    created_at = excluded.created_at, expires_at = excluded.expires_at;
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end $$;
