import type { Variant } from '../search/versionChips'

export type PriceSource = 'liga' | 'mypcards' | 'tcgplayer' | 'manual'
export type PriceKind = 'min' | 'avg' | 'max' | 'market'

/** Conditions the Liga collector records (M is better than the collection's best, NM). */
export const PRICE_CONDITIONS = ['M', 'NM', 'SP', 'MP', 'HP', 'D'] as const
export type PriceCondition = (typeof PRICE_CONDITIONS)[number]

/** One row of price_quotes (the latest of its card/version/source/kind/condition). */
export type PriceQuote = {
  card_id: string
  variant: Variant
  source: PriceSource
  kind: PriceKind
  /** Lowest Liga store price in this condition; null/absent for summaries and other sources. */
  condition?: PriceCondition | null
  price_cents: number
  original_amount: number | null
  original_currency: string | null
  fx_rate: number | null
  fx_date: string | null
  url: string | null
  collected_at: string
}

/** What the bookmarklet reads from a Liga card page. */
export type LigaCapture = {
  set_name: string
  number: string
  /** Card name from the Liga page title (favorites saved before Oct 2026 don't send it). */
  name?: string
  url: string
  prices: Record<string, { p?: string; m?: string; g?: string }>
}
