-- Fila da extensão em grupos (17/10): a lista traz a ordem ("rank") de cada página, para a extensão
-- separar "Minha coleção" (até 3), "Atualizar preços" (até 5) e "Novos" (6: nunca tiveram preço da Liga).

create or replace function liga_queue_list(p_key text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_extension_access(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object('url', q.url, 'kind', q.kind, 'rank', q.rank) order by q.rank, q.url)
    from liga_queue q
    where not exists (select 1 from liga_captures c where c.url = q.url and c.captured_at > q.updated_at)), '[]'::jsonb);
end $$;
