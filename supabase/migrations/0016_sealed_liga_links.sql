-- Lacrados com preço da Liga automático. O coletor do Mac lê as listas de produtos da Liga
-- (uma página por categoria, com o "a partir de" = menor preço) e guarda aqui. O dono liga uma vez
-- cada lacrado (num idioma) ao produto da Liga; depois, cada coleta atualiza o preço sozinha.

create table liga_products (
  pcode integer primary key,
  name text not null,
  language text not null check (language in ('EN', 'PT')),
  category integer not null,
  price_cents integer check (price_cents > 0),
  image_url text,
  url text not null,
  collected_at timestamptz not null default now()
);
create index liga_products_category on liga_products (category, language);

create table product_liga_links (
  product_id integer not null references products (id),
  language text not null check (language in ('EN', 'PT')),
  pcode integer not null references liga_products (pcode),
  linked_at timestamptz not null default now(),
  primary key (product_id, language)
);

alter table liga_products enable row level security;
alter table product_liga_links enable row level security;
revoke all on liga_products, product_liga_links from anon, authenticated;

-- Produtos da Liga de uma categoria e idioma, para o dono escolher qual é o lacrado.
create function liga_products_list(p_key text, p_category integer, p_language text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(to_jsonb(l) order by l.name) from liga_products l
                   where l.category = p_category and l.language = p_language), '[]'::jsonb);
end $$;

-- Liga o lacrado (num idioma) ao produto da Liga e já grava o preço que a lista mostrou.
create function product_link_liga(p_key text, p_product_id integer, p_language text, p_pcode integer) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_liga liga_products;
begin
  perform _require_access(p_key);
  select * into v_liga from liga_products where pcode = p_pcode and language = p_language;
  if not found then raise exception 'Produto da Liga não encontrado neste idioma'; end if;
  if not exists (select 1 from products where id = p_product_id) then raise exception 'Produto não encontrado'; end if;
  insert into product_liga_links (product_id, language, pcode) values (p_product_id, p_language, p_pcode)
  on conflict (product_id, language) do update set pcode = excluded.pcode, linked_at = now();
  if v_liga.price_cents is not null then
    insert into product_liga_prices (product_id, language, price_cents, url, collected_at)
    values (p_product_id, p_language, v_liga.price_cents, v_liga.url, v_liga.collected_at);
  end if;
  return jsonb_build_object('product_id', p_product_id, 'price_cents', v_liga.price_cents);
end $$;

-- Depois de cada leitura das listas: um preço novo para cada lacrado ligado cujo preço mudou
-- (ou que não tem preço há uma semana). Só a chave de serviço usa.
create function product_liga_refresh() returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_rows integer;
begin
  insert into product_liga_prices (product_id, language, price_cents, url, collected_at)
  select k.product_id, k.language, l.price_cents, l.url, l.collected_at
  from product_liga_links k
  join liga_products l on l.pcode = k.pcode
  left join lateral (select price_cents, collected_at from product_liga_prices p
                     where p.product_id = k.product_id and p.language = k.language
                     order by collected_at desc, id desc limit 1) last on true
  where l.price_cents is not null
    and (last.price_cents is null or last.price_cents <> l.price_cents or last.collected_at < l.collected_at - interval '6 days');
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

revoke execute on function liga_products_list(text, integer, text), product_link_liga(text, integer, text, integer), product_liga_refresh()
  from public, anon, authenticated;
grant execute on function liga_products_list(text, integer, text), product_link_liga(text, integer, text, integer) to anon;
grant execute on function product_liga_refresh() to service_role;
