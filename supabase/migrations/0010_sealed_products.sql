-- Lacrados (Etapa 9, primeiro passo): catálogo de produtos lacrados do TCGplayer (via tcgcsv.com),
-- eras ME e SV mais Trainer's Toolkits e League Battle Decks, com o preço de mercado convertido
-- pela PTAX. Leitura pública, como o catálogo de cartas; só a chave de serviço grava.
create table products (
  id integer primary key, -- id do produto no TCGplayer
  name text not null,
  kind text not null,
  group_id integer not null,
  set_name text not null,
  released_on date,
  image_url text,
  url text,
  price_usd numeric(10, 2),
  price_cents integer check (price_cents >= 0),
  fx_rate numeric(10, 4),
  fx_date date,
  updated_at timestamptz not null default now()
);
create index products_released on products (released_on desc);

alter table products enable row level security;
create policy "public read" on products for select to anon using (true);
revoke all on products from anon, authenticated;
grant select on products to anon;
