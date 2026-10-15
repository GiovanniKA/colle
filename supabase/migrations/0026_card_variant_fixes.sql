-- Versões que o TCGdex não traz (ex.: Reverse de quase toda a era Sun & Moon, Foil das cartas
-- EX/GX full art) e o TCGplayer vende. Só acrescenta versões (nunca tira), e uma regra no banco
-- reaplica sempre que uma carta é gravada, para a cópia semanal do catálogo não desfazer.
create table card_variant_fixes (
  card_id text not null references cards (id) on update cascade,
  variant text not null check (variant in ('normal', 'holo', 'reverse', 'first_edition')),
  source text not null default 'tcgplayer',
  created_at timestamptz not null default now(),
  primary key (card_id, variant)
);
alter table card_variant_fixes enable row level security;
revoke all on card_variant_fixes from anon, authenticated;

create function _apply_variant_fixes() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from card_variant_fixes where card_id = new.id) then
    new.has_normal := new.has_normal or exists (select 1 from card_variant_fixes where card_id = new.id and variant = 'normal');
    new.has_holo := new.has_holo or exists (select 1 from card_variant_fixes where card_id = new.id and variant = 'holo');
    new.has_reverse := new.has_reverse or exists (select 1 from card_variant_fixes where card_id = new.id and variant = 'reverse');
    new.has_first_edition := new.has_first_edition
      or exists (select 1 from card_variant_fixes where card_id = new.id and variant = 'first_edition');
  end if;
  return new;
end $$;
revoke execute on function _apply_variant_fixes() from public, anon, authenticated;

create trigger cards_variant_fixes before insert or update on cards
  for each row execute function _apply_variant_fixes();
