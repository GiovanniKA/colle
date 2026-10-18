-- Perfis, etapa 5 (17/10): o app mostra no topo o nome do perfil da chave ("Pessoal",
-- "Compras e Vendas") e troca de perfil sem redigitar a chave. Só leitura; nunca devolve a chave.
create function profile_get(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return (select jsonb_build_object('id', id, 'name', name) from profiles where id = _profile());
end $$;
revoke execute on function profile_get(text) from public, anon, authenticated;
grant execute on function profile_get(text) to anon;
