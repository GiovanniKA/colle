-- Vistoria 15/10: as funções da 0029 e da 0030 ficaram liberadas também para "usuário logado"
-- (authenticated), que o app não usa. Mesmo padrão das outras: tira de todos e libera só para a
-- chave pública do app (anon), que ainda precisa da chave pessoal.
revoke execute on function price_moves(text), wishlist_list(text),
  wishlist_set(text, text, text, text, integer), wishlist_remove(text, text, text)
  from public, anon, authenticated;
grant execute on function price_moves(text), wishlist_list(text),
  wishlist_set(text, text, text, text, integer), wishlist_remove(text, text, text)
  to anon;
