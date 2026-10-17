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

/** A sealed product that came in or went out in a trade (its own movement, shown inside the trade). */
export type TransactionProduct = {
  id: number
  kind: 'buy' | 'sell'
  language: 'EN' | 'PT'
  quantity: number
  total_cents: number
  realized_pl_cents: number | null
  product_name: string
}

export type Transaction = {
  id: number
  kind: 'buy' | 'sell'
  happened_on: string
  place: string | null
  freight_cents: number
  /** Money paid (a buy or trade) or received (a sale). */
  cash_cents: number
  /** Money received in a trade (migration 0035). */
  cash_received_cents?: number
  /** Recorded by the trade form (0035); older trades are buys with cards given. */
  is_trade?: boolean
  products?: TransactionProduct[]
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

/** A trade (0035): cards and/or sealed products each way, money paid and/or received. */
export type TradePayload = {
  happened_on: string
  place?: string
  freight_cents: number
  cash_paid_cents: number
  cash_received_cents: number
  split_method: SplitMethod
  gave: GaveRef[]
  got: GotRef[]
}
export type GaveRef = ({ kind: 'card' } & ItemRef & { value_cents: number }) | { kind: 'product'; item_id: string; quantity: number; value_cents: number }
export type GotRef = ({ kind: 'card' } & ItemRef & { value_cents?: number }) | { kind: 'product'; product_id: number; language: 'EN' | 'PT'; quantity: number; value_cents?: number }
export type TradeResult = { transaction_id: number; realized_pl_cents: number; fell_back_to_equal: boolean }

export type BuyResult = { transaction_id: number; allocated: { card_id: string; unit_value_cents: number }[]; fell_back_to_equal: boolean }
export type SellResult = { transaction_id: number; realized_pl_cents: number }
