import type { CardResult } from './types'

export function makeCard(overrides: Partial<CardResult> = {}): CardResult {
  return {
    id: 'sv03.5-199',
    set_id: 'sv03.5',
    local_id: '199',
    number_key: '199',
    number_sort: 199,
    name: 'Charizard ex',
    name_search: 'charizard ex',
    category: 'Pokemon',
    rarity: 'Special illustration rare',
    image_url: 'https://assets.tcgdex.net/en/sv/sv03.5/199',
    has_normal: false,
    has_holo: true,
    has_reverse: false,
    has_first_edition: false,
    has_w_promo: false,
    set_name: '151',
    release_date: '2023-09-22',
    card_count_official: 165,
    ...overrides,
  }
}
