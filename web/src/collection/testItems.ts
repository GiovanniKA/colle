import { makeCard } from '../search/testCards'
import type { CollectionItem } from './types'

export function makeItem(overrides: Partial<CollectionItem> = {}): CollectionItem {
  return {
    id: 'item-1',
    card_id: 'sv03.5-199',
    variant: 'holo',
    condition: 'NM',
    quantity: 1,
    created_at: '2026-10-05T23:00:00Z',
    updated_at: '2026-10-05T23:00:00Z',
    card: makeCard(),
    ...overrides,
  }
}
