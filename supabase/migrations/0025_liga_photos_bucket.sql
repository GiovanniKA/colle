-- Cópias das fotos da Liga (cartas sem foto no TCGdex e lacrados ligados): a Liga não deixa outros
-- sites copiarem as fotos dela (CORS), então a imagem PNG da lojinha ficava com quadros cinza.
do $$
begin
  if to_regclass('storage.buckets') is not null then -- the local test database has no Storage
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('liga', 'liga', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
