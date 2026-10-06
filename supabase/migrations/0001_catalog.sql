-- Catálogo de cartas copiado do TCGdex (somente leitura para o app).

create extension if not exists pg_trgm;

create table sets (
  id text primary key,
  name text not null,
  series_id text,
  series_name text,
  release_date date,
  card_count_official integer,
  card_count_total integer,
  logo_url text,
  symbol_url text,
  updated_at timestamptz not null default now()
);

create table cards (
  id text primary key,
  set_id text not null references sets(id),
  local_id text not null,
  number_key text not null,
  number_sort integer,
  name text not null,
  name_search text not null,
  category text,
  rarity text,
  image_url text,
  has_normal boolean not null default false,
  has_holo boolean not null default false,
  has_reverse boolean not null default false,
  has_first_edition boolean not null default false,
  has_w_promo boolean not null default false,
  updated_at timestamptz not null default now()
);

create index cards_name_search_trgm on cards using gin (name_search gin_trgm_ops);
create index cards_number_key on cards (number_key);
create index cards_set_id on cards (set_id);

alter table sets enable row level security;
alter table cards enable row level security;

create policy "public read" on sets for select to anon using (true);
create policy "public read" on cards for select to anon using (true);

create view card_search with (security_invoker = true) as
  select c.*, s.name as set_name, s.release_date, s.card_count_official
  from cards c
  join sets s on s.id = c.set_id;

grant select on card_search to anon;
