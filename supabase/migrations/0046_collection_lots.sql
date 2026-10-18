-- Coleção ordenada por compra e separada em lotes (18/10): cada linha da coleção diz de qual
-- compra ou troca veio (a mais recente com a mesma carta, versão e condição neste perfil).
-- O custo (cost_cents, cost_quantity) já vinha em cada linha.
create or replace function collection_list(p_key text)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
begin
  perform _require_access(p_key);
  return coalesce(
    (select jsonb_agg(j || jsonb_build_object('lot', lot) order by created_at desc, id)
     from (select _item_json(ci) as j, ci.created_at, ci.id,
                  (select jsonb_build_object('id', t.id, 'happened_on', t.happened_on, 'note', t.note, 'place', t.place)
                   from transaction_lines tl join transactions t on t.id = tl.transaction_id
                   where t.profile_id = _profile() and tl.role = 'acquired'
                     and tl.card_id = ci.card_id and tl.variant = ci.variant and tl.condition = ci.condition
                   order by t.happened_on desc, t.id desc limit 1) as lot
           from collection_items ci where ci.profile_id = _profile()) items
     where j is not null),
    '[]'::jsonb
  );
end $$;
