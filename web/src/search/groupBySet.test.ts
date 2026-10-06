import { describe, expect, it } from 'vitest'
import { formatNumber, groupBySet } from './groupBySet'
import { makeCard } from './testCards'

describe('groupBySet', () => {
  it('keeps sets in the order they first appear', () => {
    const cards = [
      makeCard({ id: 'a-1', set_id: 'a', set_name: 'A' }),
      makeCard({ id: 'b-1', set_id: 'b', set_name: 'B' }),
      makeCard({ id: 'a-2', set_id: 'a', set_name: 'A' }),
    ]
    const groups = groupBySet(cards)
    expect(groups.map((g) => g.setName)).toEqual(['A', 'B'])
    expect(groups[0].cards.map((c) => c.id)).toEqual(['a-1', 'a-2'])
  })

  it('returns nothing for no cards', () => {
    expect(groupBySet([])).toEqual([])
  })
})

describe('formatNumber', () => {
  it('shows number and official total', () => {
    expect(formatNumber(makeCard())).toBe('199/165')
  })

  it('shows only the number when the set has no total', () => {
    expect(formatNumber(makeCard({ card_count_official: null }))).toBe('199')
  })

  it('shows only the number when the set total is zero', () => {
    expect(formatNumber(makeCard({ local_id: '001', card_count_official: 0 }))).toBe('001')
  })
})
