-- Lacrados cadastrados à mão (kits de banca e outros produtos só do Brasil, sem par no TCGplayer).
-- Ficam na mesma tabela products, com números negativos (os do TCGplayer são positivos, e a cópia
-- semanal só acrescenta/atualiza esses), e só o dono os vê.
--
-- Contra trapaça na carteira: o preço digitado (typed_price_cents) só aparece como "valor
-- informado"; não entra no valor da carteira. O valor verificado vem só da Liga, ligando o produto
-- ("Escolher na Liga"); nessa hora ele passa a usar o nome e a foto do produto da Liga, para não
-- dar para ligar um kit barato a uma caixa cara sem que o nome mostre.

alter table products add column manual boolean not null default false;
alter table products add column typed_price_cents integer check (typed_price_cents >= 0);

create sequence manual_product_id as integer increment by -1 minvalue -2147483647 maxvalue -1 start with -1;
revoke all on sequence manual_product_id from public, anon, authenticated;

alter policy "public read" on products using (not manual);

create function product_manual_create(p_key text, p_name text, p_kind text, p_year integer, p_typed_price_cents integer)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_kind text := coalesce(nullif(btrim(coalesce(p_kind, '')), ''), 'Outro');
  v_row products;
begin
  perform _require_access(p_key);
  if length(v_name) not between 3 and 120 then raise exception 'Escreva o nome do produto (3 a 120 letras)'; end if;
  if length(v_kind) > 40 then raise exception 'Tipo muito longo'; end if;
  if p_year is not null and p_year not between 1996 and extract(year from now())::integer + 1 then
    raise exception 'Ano inválido';
  end if;
  if p_typed_price_cents is not null and p_typed_price_cents not between 0 and 100000000 then
    raise exception 'Valor inválido';
  end if;
  insert into products (id, name, kind, group_id, set_name, released_on, manual, typed_price_cents)
  values (nextval('manual_product_id'), v_name, v_kind, 0, 'Cadastrados à mão',
          case when p_year is null then null else make_date(p_year, 1, 1) end, true, p_typed_price_cents)
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

-- Os cadastrados à mão, para aparecerem na busca de lacrados do dono.
create function product_manual_list(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce((select jsonb_agg(to_jsonb(p) order by p.id desc) from products p where p.manual), '[]'::jsonb);
end $$;

create or replace function product_link_liga(p_key text, p_product_id integer, p_language text, p_pcode integer) returns jsonb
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
  update products set name = v_liga.name, image_url = coalesce(v_liga.image_url, image_url), updated_at = now()
  where id = p_product_id and manual;
  return jsonb_build_object('product_id', p_product_id, 'price_cents', v_liga.price_cents,
                            'product', (select to_jsonb(p) from products p where p.id = p_product_id));
end $$;

-- O favorito manda o preço pelo navegador (dá para forjar): nos cadastrados à mão, só vale a Liga ligada.
create or replace function product_capture_liga(p_key text, p_product_id integer, p_language text, p_price_cents integer, p_url text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  if p_price_cents is null or p_price_cents <= 0 then raise exception 'Preço inválido'; end if;
  if not exists (select 1 from products where id = p_product_id) then raise exception 'Produto não encontrado'; end if;
  if exists (select 1 from products where id = p_product_id and manual) then
    raise exception 'Produto cadastrado à mão: use "Escolher na Liga" para ter o preço verificado';
  end if;
  insert into product_liga_prices (product_id, language, price_cents, url) values (p_product_id, p_language, p_price_cents, p_url);
  return jsonb_build_object('product_id', p_product_id, 'saved', 1);
end $$;

revoke execute on function product_manual_create(text, text, text, integer, integer), product_manual_list(text)
  from public, anon, authenticated;
grant execute on function product_manual_create(text, text, text, integer, integer), product_manual_list(text) to anon;
