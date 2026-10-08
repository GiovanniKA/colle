import { describe, expect, it } from 'vitest'
import { activeFilterCount, applyFilters, filterOptions, NO_FILTERS } from './filters'
import { makeCard } from './testCards'

const a = makeCard({ id: 'a', name: 'A', set_id: 's1', set_name: 'Set 1', rarity: 'Rare', number_sort: 2, local_id: '2', has_holo: true })
const b = makeCard({ id: 'b', name: 'B', set_id: 's1', set_name: 'Set 1', rarity: 'Common', number_sort: 1, local_id: '1', has_holo: false, has_normal: true })
const c = makeCard({ id: 'c', name: 'C', set_id: 's2', set_name: 'Set 2', rarity: 'Rare', number_sort: 5, local_id: '5', has_holo: false, has_reverse: true, release_date: '2025-05-30' })
const prices: Record<string, number | null> = { a: 500, b: null, c: 900 }
const priceOf = (card: { id: string }) => prices[card.id]

describe('search filters', () => {
  it('offers only what exists in the results', () => {
    expect(filterOptions([a, b, c])).toEqual({
      sets: [{ id: 's1', name: 'Set 1' }, { id: 's2', name: 'Set 2' }],
      rarities: ['Common', 'Rare'],
      variants: ['holo', 'normal', 'reverse'],
      years: ['2025', '2023'],
    })
  })

  it('keeps the set groups by default and filters', () => {
    expect(applyFilters([a, b, c], NO_FILTERS, priceOf).map((g) => g.cards.map((x) => x.id))).toEqual([['a', 'b'], ['c']])
    expect(applyFilters([a, b, c], { ...NO_FILTERS, rarity: 'Rare' }, priceOf).flatMap((g) => g.cards.map((x) => x.id))).toEqual(['a', 'c'])
    expect(applyFilters([a, b, c], { ...NO_FILTERS, variant: 'reverse' }, priceOf).flatMap((g) => g.cards.map((x) => x.id))).toEqual(['c'])
    expect(applyFilters([a, b, c], { ...NO_FILTERS, year: '2025' }, priceOf).flatMap((g) => g.cards.map((x) => x.id))).toEqual(['c'])
    expect(applyFilters([a, b, c], { ...NO_FILTERS, setId: 's1', pricedOnly: true }, priceOf).flatMap((g) => g.cards.map((x) => x.id))).toEqual(['a'])
  })

  it('sorts by price across sets, cards without price last', () => {
    const desc = applyFilters([a, b, c], { ...NO_FILTERS, sort: 'price_desc' }, priceOf)
    expect(desc).toHaveLength(1)
    expect(desc[0].cards.map((x) => x.id)).toEqual(['c', 'a', 'b'])
    const asc = applyFilters([a, b, c], { ...NO_FILTERS, sort: 'price_asc' }, priceOf)
    expect(asc[0].cards.map((x) => x.id)).toEqual(['a', 'c', 'b'])
  })

  it('sorts by number inside each set', () => {
    expect(applyFilters([a, b, c], { ...NO_FILTERS, sort: 'number' }, priceOf)[0].cards.map((x) => x.id)).toEqual(['b', 'a'])
  })

  it('counts the active filters (not the order)', () => {
    expect(activeFilterCount({ ...NO_FILTERS, sort: 'price_desc' })).toBe(0)
    expect(activeFilterCount({ ...NO_FILTERS, rarity: 'Rare', pricedOnly: true })).toBe(2)
  })
})

describe('rarity names', () => {
  it('are shown in Portuguese, unknown ones as they come', async () => {
    const { rarityLabel } = await import('./rarity')
    expect(rarityLabel('Special illustration rare')).toBe('Rara Ilustração Especial')
    expect(rarityLabel('Brand New Rare')).toBe('Brand New Rare')
  })
})
