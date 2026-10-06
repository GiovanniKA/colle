-- O Supabase dá todas as permissões às chaves públicas por padrão; quem barra a
-- escrita hoje é só a RLS. Aqui tiramos tudo e devolvemos só a leitura, como
-- segunda proteção: a chave pública do app (anon) só pode ler o catálogo.

revoke all on sets, cards, card_search from anon, authenticated;
grant select on sets, cards, card_search to anon;
