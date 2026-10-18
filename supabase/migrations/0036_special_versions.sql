-- Versões especiais (17/10): as marcas que a Liga precifica à parte, no campo "extras" de cada
-- oferta (Misprint, Promo/selo, Pre-Release, Staff, Shadowless, Poké Ball, Master Ball...).
-- Cada uma vira uma versão da carta, como Foil e Reverse. A Liga diz quais existem para cada
-- carta (cards.liga_extras, gravado pelo coletor); o dono também pode escolher uma que a Liga
-- ainda não mostrou, então o banco aceita qualquer marca especial em qualquer carta.
--
-- A parte que troca as listas de versões aceitas (4 tabelas) usa "drop constraint", que o MCP
-- recusa: o dono cola essa parte no SQL Editor (docs/sql-para-colar/2026-10-17.sql).

alter table cards add column liga_extras text[] not null default '{}';

create or replace view card_search as
  select c.id, c.set_id, c.local_id, c.number_key, c.number_sort, c.name, c.name_search, c.category, c.rarity,
         c.image_url, c.has_normal, c.has_holo, c.has_reverse, c.has_first_edition, c.has_w_promo, c.updated_at,
         c.fallback_image_small, c.fallback_image_large, s.name as set_name, s.release_date, s.card_count_official,
         c.liga_extras
  from cards c join sets s on s.id = c.set_id;

create or replace function _variant_exists(p_card cards, p_variant text) returns boolean
language sql immutable set search_path = public
as $$
  select case p_variant
    when 'normal' then p_card.has_normal
    when 'holo' then p_card.has_holo
    when 'reverse' then p_card.has_reverse
    when 'first_edition' then p_card.has_first_edition
    when 'w_promo' then p_card.has_w_promo
    else p_variant in ('stamped', 'signed', 'prerelease', 'altered', 'staff', 'textless', 'oversize',
                       'shadowless', 'misprint', 'shattered_holo', 'master_ball', 'poke_ball')
  end
$$;

create or replace function collection_add(p_key text, p_card_id text, p_variant text, p_condition text, p_quantity integer default 1)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_card cards;
  v_item collection_items;
begin
  perform _require_access(p_key);
  if p_quantity is null or p_quantity not between 1 and 9999 then
    raise exception 'Quantidade inválida';
  end if;
  if p_condition is null or p_condition not in ('NM', 'SP', 'MP', 'HP', 'D') then
    raise exception 'Condição inválida';
  end if;
  select * into v_card from cards where id = p_card_id;
  if not found then
    raise exception 'Carta não encontrada';
  end if;
  if not _variant_exists(v_card, p_variant) then
    raise exception 'Essa versão não existe para esta carta';
  end if;

  insert into collection_items (card_id, variant, condition, quantity)
  values (p_card_id, p_variant, p_condition, p_quantity)
  on conflict (card_id, variant, condition)
  do update set quantity = least(collection_items.quantity + excluded.quantity, 9999), updated_at = now()
  returning * into v_item;
  return _item_json(v_item);
end $$;

-- ===== Parte para colar no SQL Editor (o MCP recusa "drop") =====
alter table collection_items drop constraint collection_items_variant_check,
  add constraint collection_items_variant_check check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo',
    'stamped', 'signed', 'prerelease', 'altered', 'staff', 'textless', 'oversize', 'shadowless', 'misprint', 'shattered_holo', 'master_ball', 'poke_ball'));
alter table price_quotes drop constraint price_quotes_variant_check,
  add constraint price_quotes_variant_check check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo',
    'stamped', 'signed', 'prerelease', 'altered', 'staff', 'textless', 'oversize', 'shadowless', 'misprint', 'shattered_holo', 'master_ball', 'poke_ball'));
alter table transaction_lines drop constraint transaction_lines_variant_check,
  add constraint transaction_lines_variant_check check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo',
    'stamped', 'signed', 'prerelease', 'altered', 'staff', 'textless', 'oversize', 'shadowless', 'misprint', 'shattered_holo', 'master_ball', 'poke_ball'));
alter table wishlist_items drop constraint wishlist_items_variant_check,
  add constraint wishlist_items_variant_check check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo',
    'stamped', 'signed', 'prerelease', 'altered', 'staff', 'textless', 'oversize', 'shadowless', 'misprint', 'shattered_holo', 'master_ball', 'poke_ball'));
