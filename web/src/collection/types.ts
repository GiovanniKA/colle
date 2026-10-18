import type { CardResult } from '../search/types'
import type { Variant } from '../search/versionChips'

export const CONDITIONS = ['NM', 'SP', 'MP', 'HP', 'D'] as const
export type Condition = (typeof CONDITIONS)[number]

export const CONDITION_NAMES: Record<Condition, string> = {
  NM: 'Praticamente nova',
  SP: 'Levemente usada',
  MP: 'Moderadamente usada',
  HP: 'Muito usada',
  D: 'Danificada',
}

/** One line of the collection: copies of a card in one version and condition. */
export type CollectionItem = {
  id: string
  card_id: string
  variant: Variant
  condition: Condition
  quantity: number
  created_at: string
  updated_at: string
  card: CardResult
  /** What was paid for cost_quantity of the copies (cents); copies added with "Já tenho" have no cost. */
  cost_cents?: number
  cost_quantity?: number
  /** The purchase or trade the copies came from (the latest one), from collection_list (0046). */
  lot?: Lot | null
}

export type Lot = { id: number; happened_on: string; note: string | null; place: string | null }

export type NewItem = { cardId: string; variant: Variant; condition: Condition; quantity: number }
