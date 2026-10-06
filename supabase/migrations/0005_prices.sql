-- Preços (Etapa 7, rascunho para o dono decidir).
--
-- Cada preço guarda DE ONDE veio. A valorização só compara preços da mesma fonte.
--   liga        resumo "Preço Médio de Venda no Marketplace" (lojas), capturado pelo navegador do dono
--   mypcards    menor preço de lojista (futuro, se a MYP autorizar)
--   tcgplayer   preço dos EUA convertido pela PTAX do Banco Central (último recurso)
--   manual      digitado pelo dono
-- Privado como a coleção: só funções com a chave pessoal.

create table price_quotes (
  id bigint generated always as identity primary key,
  card_id text not null references cards(id),
  variant text not null check (variant in ('normal', 'holo', 'reverse', 'first_edition', 'w_promo')),
  source text not null check (source in ('liga', 'mypcards', 'tcgplayer', 'manual')),
  kind text not null check (kind in ('min', 'avg', 'max', 'market')),
  price_cents integer not null check (price_cents >= 0),
  -- Só para preços convertidos: valor original, moeda e cotação usada.
  original_amount numeric(12, 2),
  original_currency text,
  fx_rate numeric(10, 4),
  fx_date date,
  url text,
  collected_at timestamptz not null default now()
);

-- Nomes de coleção da Liga que não são iguais aos do catálogo (os outros 151 são iguais).
-- Um apelido pode apontar para uma coleção que divide a página da Liga com outra
-- (ex.: "Hidden Fates" = Hidden Fates + Shiny Vault): o número da carta desempata.
create table liga_set_aliases (
  liga_name text not null,
  set_id text not null references sets(id),
  primary key (liga_name, set_id)
);
alter table liga_set_aliases enable row level security;
revoke all on liga_set_aliases from anon, authenticated;

insert into liga_set_aliases (liga_name, set_id)
select v.liga_name, v.set_id
from (values
  ('Expedition', 'ecard1'),
  ('HeartGold & SoulSilver', 'hgss1'),
  ('Diamond & Pearl Promos', 'dpp'),
  ('HeartGold & SoulSilver Promos', 'hgssp'),
  ('Black & White Promos', 'bwp'),
  ('XY Promos', 'xyp'),
  ('Sun & Moon Promos', 'smp'),
  ('Sword & Shield Promos', 'swshp'),
  ('Scarlet & Violet Promos', 'svp'),
  ('Mega Evolution Promos', 'mep'),
  ('Hidden Fates', 'sma'),
  ('Shining Fates (Shiny)', 'swsh4.5sv'),
  ('Celebrations: Classic Collection', 'cel25cc'),
  ('Brilliant Stars - Trainer Gallery', 'swsh9tg'),
  ('Astral Radiance - Trainer Gallery', 'swsh10tg'),
  ('Lost Origin - Trainer Gallery', 'swsh11tg'),
  ('Silver Tempest - Trainer Gallery', 'swsh12tg'),
  ('Galarian Gallery', 'swsh12.5gg'),
  ('McDonald''s Collection 2018 (English)', '2018sm'),
  ('McDonald''s Collection 2024 (EN)', '2024sv'),
  ('30th Celebration Classic Cards', '30th-c'),
  ('Unseen Forces', 'exu'),
  ('Generations', 'rc'),
  ('Rumble', 'ru1'),
  ('Pokémon Futsal Promos 2020', 'fut2020'),
  ('Basic Energy - Scarlet & Violet', 'sve'),
  ('Basic Energy - Mega Evolution', 'mee'),
  ('EX Trainer Kit - Latias', 'tk-ex-latia'),
  ('EX Trainer Kit - Latios', 'tk-ex-latio'),
  ('EX Trainer Kit - Plusle', 'tk-ex-p'),
  ('EX Trainer Kit - Minun', 'tk-ex-m'),
  ('Diamond & Pearl Trainer Kit - Manaphy', 'tk-dp-m'),
  ('Diamond & Pearl Trainer Kit - Lucario', 'tk-dp-l'),
  ('HS Trainer Kit - Gyarados', 'tk-hs-g'),
  ('HS Trainer Kit - Raichu', 'tk-hs-r'),
  ('Black & White Trainer Kit - Excadrill', 'tk-bw-e'),
  ('Black & White Trainer Kit - Zoroark', 'tk-bw-z'),
  ('XY Trainer Kit - Sylveon', 'tk-xy-sy'),
  ('XY Trainer Kit - Noivern', 'tk-xy-n'),
  ('XY Trainer Kit - Latios', 'tk-xy-latio'),
  ('XY Trainer Kit - Latias', 'tk-xy-latia'),
  ('XY Trainer Kit - Suicune', 'tk-xy-su'),
  ('XY Trainer Kit - Pikachu Libre', 'tk-xy-p'),
  ('Sun & Moon Trainer Kit - Lycanroc', 'tk-sm-l'),
  ('Sun & Moon Trainer Kit - Alolan Raichu', 'tk-sm-r')
) as v(liga_name, set_id)
where exists (select 1 from sets where id = v.set_id);

-- Compara nomes sem diferença de maiúsculas e de apóstrofo (’ e ').
create function _liga_name(p_name text) returns text
language sql immutable
as $$ select lower(replace(trim(p_name), '’', '''')) $$;

-- Coleções do catálogo que correspondem a um nome de coleção da Liga.
create function _liga_sets(p_liga_name text) returns setof text
language sql stable security definer set search_path = public
as $$
  select id from sets where _liga_name(name) = _liga_name(p_liga_name)
  union
  select set_id from liga_set_aliases where _liga_name(liga_name) = _liga_name(p_liga_name)
$$;

create index price_quotes_lookup on price_quotes (card_id, variant, source, kind, collected_at desc);

alter table price_quotes enable row level security;
revoke all on price_quotes from anon, authenticated;

-- Último preço de cada carta/versão/fonte/tipo.
create function prices_latest(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((
    select jsonb_agg(to_jsonb(q) - 'id' order by q.card_id, q.variant, q.source, q.kind)
    from (
      select distinct on (pq.card_id, pq.variant, pq.source, pq.kind) pq.*
      from price_quotes pq
      order by pq.card_id, pq.variant, pq.source, pq.kind, pq.collected_at desc
    ) q
  ), '[]'::jsonb);
end $$;

-- Recebe o resumo de preços de UMA página de carta da Liga, lido no navegador do dono:
--   { "set_name": "151", "number": "199", "url": "...",
--     "prices": { "0": {"p": "2030.00", "m": "...", "g": "..."}, "2": {...}, "3": {...} } }
-- As chaves de "prices" são os "extras" da Liga: 0 sem marcação, 2 foil, 3 reverse (outros
-- ignorados), e só entram versões que a carta tem. Acha a carta pelo nome da coleção (ou
-- apelido) + número. Devolve a carta, quantos preços gravou e quais extras pulou.
create function price_capture_liga(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_number text := upper(ltrim(coalesce(p_payload->>'number', ''), '0'));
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
    where c.number_key = v_number and c.set_id in (select * from _liga_sets(p_payload->>'set_name'));
  exception when no_data_found or too_many_rows then
    raise exception 'Não achei a carta % #% no catálogo', p_payload->>'set_name', p_payload->>'number';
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
    if v_variant is null then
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

-- Toda função nova precisa deste revoke (o Supabase libera funções novas para o público).
revoke execute on function
  _liga_name(text), _liga_sets(text), prices_latest(text), price_capture_liga(text, jsonb)
  from public, anon, authenticated;
grant execute on function prices_latest(text) to anon;
grant execute on function price_capture_liga(text, jsonb) to anon;
