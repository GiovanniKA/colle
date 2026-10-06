import { makeCard } from '../search/testCards'
import type { Transaction, WalletSummary } from './types'

export function makeSummary(overrides: Partial<WalletSummary> = {}): WalletSummary {
  return {
    invested_cents: 100000,
    market_cents: 150000,
    realized_cents: 20000,
    unrealized_cents: 50000,
    cards: 3,
    copies: 5,
    without_price: 0,
    without_cost: 0,
    ...overrides,
  }
}

export function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 1,
    kind: 'buy',
    happened_on: '2026-10-06',
    place: 'Loja X',
    freight_cents: 0,
    cash_cents: 10000,
    note: null,
    split_method: 'equal',
    lines: [
      { role: 'acquired', card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, unit_value_cents: 10000, realized_pl_cents: null, card: makeCard() },
    ],
    ...overrides,
  }
}
