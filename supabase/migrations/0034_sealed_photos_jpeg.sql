-- Fotos dos lacrados sem recorte (17/10): o recorte do fundo branco comia caixas e blisters brancos.
-- Agora vai a foto original da TCGplayer em JPG (o app a põe numa "bandeja" clara), então o
-- Storage "sealed" passa a aceitar JPG, como o "liga".
do $$
begin
  if to_regclass('storage.buckets') is not null then -- the local test database has no Storage
    update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png'] where id = 'sealed';
  end if;
end $$;
