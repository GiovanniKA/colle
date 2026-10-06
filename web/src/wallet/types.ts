import type { CardResult } from '../search/types'
import type { Condition } from '../collection/types'
import type { Variant } from '../search/versionChips'
import type { SplitMethod } from './money'

/** One day of the wallet (a snapshot taken when the wallet is opened or after a collection). */
export type WalletPoint = { day: string; invested_cents: number; market_cents: number; realized_cents: number }

export type WalletSummary = {
  invested_cents: number
  market_cents: number
  realized_cents: number
  unrealized_cents: number
  cards: number
  copies: number
  without_price: number
  without_cost: number
}

export type TransactionLine = {
  role: 'acquired' | 'sold' | 'tradein'
  card_id: string
  variant: Variant
  condition: Condition
  quantity: number
  unit_value_cents: number
  realized_pl_cents: number | null
  card: CardResult
}

export type Transaction = {
  id: number
  kind: 'buy' | 'sell'
  happened_on: string
  place: string | null
  freight_cents: number
  cash_cents: number
  note: string | null
  split_method: SplitMethod | null
  lines: TransactionLine[]
}

type ItemRef = { card_id: string; variant: Variant; condition: Condition; quantity: number }

export type BuyPayload = {
  happened_on: string
  place?: string
  freight_cents: number
  cash_cents: number
  note?: string
  split_method: SplitMethod
  acquired: (ItemRef & { value_cents?: number })[]
  tradein?: (ItemRef & { value_cents: number })[]
}

export type SellPayload = {
  happened_on: string
  place?: string
  freight_cents: number
  proceeds_cents: number
  note?: string
  sold: (ItemRef & { value_cents: number })[]
}

export type BuyResult = { transaction_id: number; allocated: { card_id: string; unit_value_cents: number }[]; fell_back_to_equal: boolean }
export type SellResult = { transaction_id: number; realized_pl_cents: number }
