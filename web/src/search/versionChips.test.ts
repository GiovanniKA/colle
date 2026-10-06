import { describe, expect, it } from 'vitest'
import { makeCard } from './testCards'
import { availableVariants, variantLabel } from './versionChips'

describe('availableVariants', () => {
  it('lists only the versions that exist, in order', () => {
    expect(availableVariants(makeCard())).toEqual(['holo'])
    expect(availableVariants(makeCard({ has_normal: true, has_reverse: true, has_holo: false }))).toEqual(['normal', 'reverse'])
    const all = makeCard({ has_normal: true, has_holo: true, has_reverse: true, has_first_edition: true, has_w_promo: true })
    expect(availableVariants(all)).toEqual(['normal', 'holo', 'reverse', 'first_edition', 'w_promo'])
    expect(availableVariants(makeCard({ has_holo: false }))).toEqual([])
  })

  it('labels variants in Portuguese', () => {
    expect(variantLabel('holo')).toBe('Foil')
    expect(variantLabel('first_edition')).toBe('1ª edição')
  })
})
