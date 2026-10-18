-- Nome da lojinha (17/10): aparece no topo da página pública e da imagem ("Lojinha do Gio"),
-- para quem recebe o link saber de quem é. Vazio = só "Lojinha", como antes.

alter table shop_settings add column title text not null default '' check (length(title) <= 60);

create function shop_set_title(p_key text, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if length(btrim(coalesce(p_title, ''))) > 60 then raise exception 'Nome muito longo (até 60 letras)'; end if;
  insert into shop_settings (id, title) values (true, btrim(coalesce(p_title, '')))
  on conflict (id) do update set title = excluded.title, updated_at = now();
  return shop_get(p_key);
end $$;
revoke execute on function shop_set_title(text, text) from public, anon, authenticated;
grant execute on function shop_set_title(text, text) to anon;

create or replace function shop_get(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return jsonb_build_object(
    'title', coalesce((select title from shop_settings), ''),
    'description', coalesce((select description from shop_settings), ''),
    'show_liga', coalesce((select show_liga from shop_settings), false),
    'items', coalesce((select jsonb_agg(_shop_item_json(s) order by s.created_at) from shop_items s where s.quantity > 0), '[]'::jsonb),
    'link', (select jsonb_build_object('created_at', created_at, 'expires_at', expires_at)
             from shop_links where expires_at > now()));
end $$;

create or replace function shop_publish(p_key text, p_days integer) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_expires timestamptz;
  v_show_liga boolean := coalesce((select show_liga from shop_settings), false);
  v_snapshot jsonb;
begin
  perform _require_access(p_key);
  if p_days not in (1, 3, 7) then raise exception 'Escolha 1, 3 ou 7 dias'; end if;
  v_expires := now() + make_interval(days => p_days);
  v_snapshot := jsonb_build_object(
    'title', coalesce((select title from shop_settings), ''),
    'description', coalesce((select description from shop_settings), ''),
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
      from (select _shop_item_json(s) j from shop_items s where s.quantity > 0) x
      where (j->>'quantity')::integer > 0), '[]'::jsonb));
  insert into shop_links (id, token_hash, snapshot, created_at, expires_at)
  values (true, _key_hash(v_token), v_snapshot, now(), v_expires)
  on conflict (id) do update set token_hash = excluded.token_hash, snapshot = excluded.snapshot,
    created_at = excluded.created_at, expires_at = excluded.expires_at;
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end $$;
