-- Imagens de reserva (pokemontcg.io) para as cartas que o TCGdex não tem imagem.
-- O app usa a imagem do TCGdex quando existe e, se não, a de reserva.

alter table cards
  add column fallback_image_small text,
  add column fallback_image_large text;

-- A visão guarda a lista de colunas de quando foi criada; recriamos para incluir as novas.
drop view card_search;

create view card_search with (security_invoker = true) as
  select c.*, s.name as set_name, s.release_date, s.card_count_official
  from cards c
  join sets s on s.id = c.set_id;

-- Visão nova recebe as permissões padrão do Supabase; deixamos só a leitura (como na 0002).
revoke all on card_search from anon, authenticated;
grant select on card_search to anon;
