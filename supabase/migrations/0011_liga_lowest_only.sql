-- Da Liga só interessa o menor preço (geral e por condição): o médio e o maior deixam de ser
-- guardados pelo favorito. Os 858 que já estavam no banco ficam escondidos no app; apagá-los
-- (delete from price_quotes where source = 'liga' and kind in ('avg', 'max')) espera o dono.

create or replace function price_capture_liga(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_number text := upper(ltrim(coalesce(p_payload->>'number', ''), '0'));
  v_name text := nullif(split_part(coalesce(p_payload->>'name', ''), ':', 1), '');
  v_card cards;
  v_extra record;
  v_variant text;
  v_rows integer;
  v_saved integer := 0;
  v_skipped text[] := '{}';
begin
  perform _require_access(p_key);
  if v_number = '' then v_number := '0'; end if;
  if jsonb_typeof(p_payload->'prices') is distinct from 'object' then
    raise exception 'Preços da Liga em formato inesperado';
  end if;

  begin
    select c.* into strict v_card
    from cards c
    where c.number_key = v_number and c.set_id in (select * from _liga_sets(p_payload->>'set_name'))
      and (v_name is null or _card_name_key(c.name) = _card_name_key(v_name));
  exception when no_data_found or too_many_rows then
    begin
      if v_name is null then raise no_data_found; end if;
      select c.* into strict v_card
      from cards c
      where c.set_id in (select * from _liga_sets(p_payload->>'set_name'))
        and _card_name_key(c.name) = _card_name_key(v_name);
    exception when no_data_found or too_many_rows then
      raise exception 'Não achei a carta % #% no catálogo', p_payload->>'set_name', p_payload->>'number';
    end;
  end;

  for v_extra in select key, value from jsonb_each(p_payload->'prices') loop
    v_variant := case
      when v_extra.key = '0' and v_card.has_normal then 'normal'
      when v_extra.key = '2' and v_card.has_holo then 'holo'
      when v_extra.key = '3' and v_card.has_reverse then 'reverse'
    end;
    if v_variant is null or jsonb_typeof(v_extra.value) <> 'object' then
      v_skipped := v_skipped || v_extra.key;
      continue;
    end if;
    -- Só o menor ("p"); o médio ("m") e o maior ("g") da Liga não são guardados.
    insert into price_quotes (card_id, variant, source, kind, price_cents, url)
    select v_card.id, v_variant, 'liga', 'min', round((v_extra.value->>'p')::numeric * 100), p_payload->>'url'
    where v_extra.value->>'p' ~ '^[0-9]+(\.[0-9]+)?$' and (v_extra.value->>'p')::numeric > 0;
    get diagnostics v_rows = row_count;
    v_saved := v_saved + v_rows;
  end loop;

  return jsonb_build_object('card_id', v_card.id, 'name', v_card.name, 'saved', v_saved, 'skipped', to_jsonb(v_skipped));
end $$;
