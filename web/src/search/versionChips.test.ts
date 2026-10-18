import { describe, expect, it } from 'vitest'
import { makeCard } from './testCards'
import { availableVariants, otherSpecialVariants, variantLabel, versionPrefix } from './versionChips'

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

  it('adds the special versions the Liga shows for the card, and always names them', () => {
    const emboar = makeCard({ has_normal: true, has_holo: false, has_reverse: true, liga_extras: ['misprint'] })
    expect(availableVariants(emboar)).toEqual(['normal', 'reverse', 'misprint'])
    expect(variantLabel('misprint')).toBe('Misprint')
    expect(otherSpecialVariants(emboar)).not.toContain('misprint')
    // A Foil-only card owned as a stamped promo the Liga hasn't shown: still says which one it is.
    expect(versionPrefix(makeCard(), 'stamped')).toBe('Promo (selo), ')
  })
})
