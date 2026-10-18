import { describe, expect, it } from 'vitest'
import { makeQuote } from '../prices/testQuotes'
import { makeCard } from '../search/testCards'
import { groupByLot, sortItems, unitCost, variation } from './sort'
import { makeItem } from './testItems'

const lot1 = { id: 1, happened_on: '2026-10-01', note: 'Lote 1', place: null }
const lot2 = { id: 2, happened_on: '2026-10-18', note: null, place: 'Liga' }
const old = makeItem({ id: 'old', card_id: 'a', card: makeCard({ id: 'a', release_date: '2016-01-01' }), cost_cents: 1000, cost_quantity: 1, lot: lot1, created_at: '2026-10-02T00:00:00Z' })
const fresh = makeItem({ id: 'fresh', card_id: 'b', card: makeCard({ id: 'b', release_date: '2026-09-01' }), quantity: 2, cost_cents: 3000, cost_quantity: 2, lot: lot2, created_at: '2026-10-01T00:00:00Z' })
const mine = makeItem({ id: 'mine', card_id: 'c', card: makeCard({ id: 'c', release_date: '2020-01-01' }), created_at: '2026-10-19T00:00:00Z' })
const quotes = [
  makeQuote({ card_id: 'a', variant: 'holo', price_cents: 500 }),
  makeQuote({ card_id: 'b', variant: 'holo', price_cents: 3000 }),
  makeQuote({ card_id: 'c', variant: 'holo', price_cents: 900 }),
]
const ids = (items: { id: string }[]) => items.map((i) => i.id)

describe('collection order', () => {
  it('cost per copy and how much the price moved since', () => {
    expect(unitCost(fresh)).toBe(1500)
    expect(unitCost(mine)).toBeNull()
    expect(variation(old, 500)).toBe(-0.5)
    expect(variation(fresh, 3000)).toBe(1)
    expect(variation(mine, 900)).toBeNull()
  })

  it('sorts by release, purchase day, value and change', () => {
    const items = [old, fresh, mine]
    expect(ids(sortItems(items, 'recent', quotes))).toEqual(['old', 'fresh', 'mine'])
    expect(ids(sortItems(items, 'release', quotes))).toEqual(['fresh', 'mine', 'old'])
    // Bought on the lot's day; "Já tenho" copies count from the day they were added.
    expect(ids(sortItems(items, 'purchase', quotes))).toEqual(['mine', 'fresh', 'old'])
    expect(ids(sortItems(items, 'value', quotes))).toEqual(['fresh', 'mine', 'old'])
    expect(ids(sortItems(items, 'change', quotes))).toEqual(['fresh', 'old', 'mine'])
  })

  it('groups by lot, newest first, copies without a purchase last', () => {
    const groups = groupByLot([old, mine, fresh], quotes)
    expect(groups.map((g) => [g.title, ids(g.items), g.paidCents])).toEqual([
      ['Compra em Liga', ['fresh'], 3000],
      ['Lote 1', ['old'], 1000],
      ['Sem compra registrada', ['mine'], 0],
    ])
    expect(groups[0].day).toBe('2026-10-18')
  })
})
