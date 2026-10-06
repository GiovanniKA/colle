import type { PriceQuote } from './types'

export function makeQuote(overrides: Partial<PriceQuote> = {}): PriceQuote {
  return {
    card_id: 'sv03.5-199',
    variant: 'holo',
    source: 'liga',
    kind: 'min',
    condition: null,
    price_cents: 135000,
    original_amount: null,
    original_currency: null,
    fx_rate: null,
    fx_date: null,
    url: null,
    collected_at: '2026-10-06T03:00:00Z',
    ...overrides,
  }
}
