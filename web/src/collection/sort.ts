import { itemValue } from '../prices/valuation'
import type { PriceQuote } from '../prices/types'
import type { CollectionItem } from './types'

export type CollectionSort = 'recent' | 'release' | 'purchase' | 'lot' | 'value' | 'change'

export const SORT_OPTIONS: { value: CollectionSort; label: string }[] = [
  { value: 'recent', label: 'Adicionadas por último' },
  { value: 'release', label: 'Lançamento' },
  { value: 'purchase', label: 'Data de compra' },
  { value: 'lot', label: 'Separadas em lotes' },
  { value: 'value', label: 'Maior valor' },
  { value: 'change', label: 'Maior variação' },
]

/** What one copy cost (cents), or null for copies with no purchase ("Já tenho"). */
export function unitCost(item: CollectionItem): number | null {
  return item.cost_quantity ? Math.round((item.cost_cents ?? 0) / item.cost_quantity) : null
}

/** How much the price moved since it was paid (0.25 = +25%), or null without a cost. */
export function variation(item: CollectionItem, priceCents: number | null): number | null {
  const cost = unitCost(item)
  return cost && priceCents != null ? (priceCents - cost) / cost : null
}

/** The day the copies were bought (the lot's day), or the day they were added. */
const boughtOn = (item: CollectionItem) => item.lot?.happened_on ?? item.created_at.slice(0, 10)
const price = (item: CollectionItem, quotes: PriceQuote[]) => itemValue(item, quotes)?.price_cents ?? null

/** The collection in the chosen order ("recent" keeps the database order, newest first). */
export function sortItems(items: CollectionItem[], sort: CollectionSort, quotes: PriceQuote[]): CollectionItem[] {
  // Missing values (no price, no cost, no date) go last.
  const desc = (key: (i: CollectionItem) => number | string | null) => (a: CollectionItem, b: CollectionItem) => {
    const x = key(a)
    const y = key(b)
    return x === y ? 0 : x == null ? 1 : y == null ? -1 : x < y ? 1 : -1
  }
  switch (sort) {
    case 'release':
      return [...items].sort(desc((i) => i.card.release_date))
    case 'purchase':
      return [...items].sort(desc(boughtOn))
    case 'value':
    case 'lot':
      return [...items].sort(desc((i) => {
        const p = price(i, quotes)
        return p == null ? null : p * i.quantity
      }))
    case 'change':
      return [...items].sort(desc((i) => variation(i, price(i, quotes))))
    default:
      return items
  }
}

export type LotGroup = { key: string; title: string; day: string | null; items: CollectionItem[]; paidCents: number }

/** One group per purchase or trade (newest day first, same day in the order recorded; most valuable cards first), then the copies with none. */
export function groupByLot(items: CollectionItem[], quotes: PriceQuote[]): LotGroup[] {
  const groups = new Map<string, LotGroup>()
  for (const item of sortItems(items, 'lot', quotes)) {
    const lot = item.lot
    const key = lot ? String(lot.id) : 'none'
    const group = groups.get(key) ?? {
      key,
      title: lot ? lot.note || (lot.place ? `Compra em ${lot.place}` : 'Compra') : 'Sem compra registrada',
      day: lot?.happened_on ?? null,
      items: [],
      paidCents: 0,
    }
    group.items.push(item)
    group.paidCents += item.cost_cents ?? 0
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => (a.day === b.day ? Number(a.key) - Number(b.key) : !a.day ? 1 : !b.day ? -1 : a.day < b.day ? 1 : -1))
}
