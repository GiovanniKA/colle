import { describe, expect, it } from 'vitest'
import { makeCard } from './testCards'
import { availableVariants, variantLabel, versionChips } from './versionChips'

describe('versionChips', () => {
  it('always lists the five catalog versions in order', () => {
    expect(versionChips(makeCard()).map((c) => c.label)).toEqual(['Normal', 'Foil', 'Reverse', '1ª edição', 'Promo W'])
  })

  it('marks only Foil for Charizard ex 199 from 151', () => {
    expect(versionChips(makeCard()).filter((c) => c.exists).map((c) => c.label)).toEqual(['Foil'])
  })

  it('maps every flag to its chip', () => {
    const card = makeCard({ has_normal: true, has_holo: false, has_reverse: true, has_first_edition: true, has_w_promo: true })
    expect(versionChips(card).map((c) => c.exists)).toEqual([true, false, true, true, true])
  })

  it('shows all five as missing when no flag is set', () => {
    expect(versionChips(makeCard({ has_holo: false })).every((c) => !c.exists)).toBe(true)
  })
})

describe('availableVariants', () => {
  it('lists only the versions that exist, in order', () => {
    expect(availableVariants(makeCard())).toEqual(['holo'])
    expect(availableVariants(makeCard({ has_normal: true, has_reverse: true, has_holo: false }))).toEqual(['normal', 'reverse'])
  })

  it('labels variants in Portuguese', () => {
    expect(variantLabel('holo')).toBe('Foil')
    expect(variantLabel('first_edition')).toBe('1ª edição')
  })
})
