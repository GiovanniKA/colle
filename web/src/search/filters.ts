import { groupBySet, type SetGroup } from './groupBySet'
import type { CardResult } from './types'
import { availableVariants, type Variant } from './versionChips'

export type SortKey = 'recent' | 'price_desc' | 'price_asc' | 'number'

export const SORTS: { value: SortKey; label: string }[] = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'price_desc', label: 'Maior preço' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'number', label: 'Número' },
]

export type Filters = {
  sort: SortKey
  setId: string | null
  rarity: string | null
  variant: Variant | null
  pricedOnly: boolean
  /** Release year of the card's set, e.g. "2025". */
  year: string | null
}

export const NO_FILTERS: Filters = { sort: 'recent', setId: null, rarity: null, variant: null, pricedOnly: false, year: null }

/** What can be picked, from the cards found (only options that exist in the results). */
export function filterOptions(cards: CardResult[]) {
  const sets = new Map<string, string>()
  const rarities = new Set<string>()
  const variants = new Set<Variant>()
  const years = new Set<string>()
  for (const card of cards) {
    sets.set(card.set_id, card.set_name)
    if (card.rarity) rarities.add(card.rarity)
    if (card.release_date) years.add(card.release_date.slice(0, 4))
    availableVariants(card).forEach((v) => variants.add(v))
  }
  return {
    sets: [...sets].map(([id, name]) => ({ id, name })),
    rarities: [...rarities].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    variants: [...variants],
    years: [...years].sort().reverse(),
  }
}

export function activeFilterCount(f: Filters): number {
  return [f.setId, f.rarity, f.variant, f.year].filter(Boolean).length + (f.pricedOnly ? 1 : 0)
}

/**
 * Filters and sorts the cards found. "Most recent" and "number" keep the cards grouped by set;
 * sorting by price shows one list across sets (setName then says what the order is).
 */
export function applyFilters(cards: CardResult[], f: Filters, priceOf: (card: CardResult) => number | null): SetGroup[] {
  const kept = cards.filter(
    (c) =>
      (!f.setId || c.set_id === f.setId) &&
      (!f.rarity || c.rarity === f.rarity) &&
      (!f.variant || availableVariants(c).includes(f.variant)) &&
      (!f.pricedOnly || priceOf(c) !== null) &&
      (!f.year || c.release_date?.startsWith(f.year) === true),
  )
  if (f.sort === 'price_desc' || f.sort === 'price_asc') {
    const sign = f.sort === 'price_desc' ? -1 : 1
    const sorted = [...kept].sort((a, b) => {
      const pa = priceOf(a)
      const pb = priceOf(b)
      if (pa === null || pb === null) return pa === pb ? 0 : pa === null ? 1 : -1 // no price last
      return sign * (pa - pb)
    })
    return sorted.length ? [{ setId: 'by-price', setName: f.sort === 'price_desc' ? 'Maior preço primeiro' : 'Menor preço primeiro', cards: sorted }] : []
  }
  if (f.sort === 'number') {
    return groupBySet(kept).map((g) => ({
      ...g,
      cards: [...g.cards].sort((a, b) => (a.number_sort ?? 1e9) - (b.number_sort ?? 1e9) || a.local_id.localeCompare(b.local_id)),
    }))
  }
  return groupBySet(kept)
}
