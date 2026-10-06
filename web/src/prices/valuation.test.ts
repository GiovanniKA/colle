import { describe, expect, it } from 'vitest'
import { makeItem } from '../collection/testItems'
import { makeQuote } from './testQuotes'
import { bestPriceCents, describeQuote, formatBRL, headlinePrice, itemValue, ligaValue, shortPrice, totalsBySource, versionPrices } from './valuation'

const converted = makeQuote({
  source: 'tcgplayer',
  kind: 'market',
  price_cents: 178182,
  original_amount: 341.79,
  original_currency: 'USD',
  fx_rate: 5.2132,
  fx_date: '2026-10-05',
})

describe('itemValue', () => {
  it('prefers the Liga lowest price over the converted one', () => {
    expect(itemValue(makeItem(), [converted, makeQuote()])?.source).toBe('liga')
  })

  it('falls back to the converted price, and to nothing', () => {
    expect(itemValue(makeItem(), [converted])?.source).toBe('tcgplayer')
    expect(itemValue(makeItem(), [])).toBeNull()
  })

  it('only uses quotes of the same card and version', () => {
    expect(itemValue(makeItem({ variant: 'reverse' }), [makeQuote()])).toBeNull()
    expect(itemValue(makeItem(), [makeQuote({ card_id: 'other' })])).toBeNull()
  })

  it('ignores Liga avg/max as the value', () => {
    expect(itemValue(makeItem(), [makeQuote({ kind: 'avg' })])).toBeNull()
  })
})

describe('Liga value by condition', () => {
  const now = '2026-10-11T12:00:00Z'
  const before = '2026-10-04T12:00:00Z'
  const liga = (condition: 'M' | 'NM' | 'SP' | 'D' | null, cents: number, at = now, variant: 'holo' | 'reverse' = 'holo') =>
    makeQuote({ condition, price_cents: cents, collected_at: at, variant })
  const quotes = [liga('NM', 50, before), liga('M', 900), liga('NM', 300), liga('SP', 400), liga('D', 100), liga(null, 100), liga('D', 80, now, 'reverse')]

  it('is the lowest offer in the same condition or better, from the latest collection', () => {
    expect(ligaValue(quotes, 'sv03.5-199', 'holo', 'NM')?.price_cents).toBe(300)
    expect(ligaValue(quotes, 'sv03.5-199', 'holo', 'D')?.price_cents).toBe(100)
  })

  it('has no Liga value when nothing is that good, so the next source counts', () => {
    expect(ligaValue(quotes, 'sv03.5-199', 'reverse', 'NM')).toBeNull()
    const withConverted = [...quotes, { ...converted, variant: 'reverse' as const }]
    expect(itemValue(makeItem({ variant: 'reverse' }), withConverted)?.source).toBe('tcgplayer')
  })

  it('uses the summary when the card was never collected by condition, and for the buy split', () => {
    expect(ligaValue([liga(null, 135000)], 'sv03.5-199', 'holo', 'NM')?.price_cents).toBe(135000)
    expect(bestPriceCents(quotes, 'sv03.5-199', 'holo')).toBe(100)
  })

  it('values each collection line by its condition', () => {
    expect(itemValue(makeItem({ condition: 'SP' }), quotes)?.price_cents).toBe(300)
  })
})

describe('totalsBySource', () => {
  it('never mixes sources and counts unpriced copies', () => {
    const items = [
      makeItem({ quantity: 2 }),
      makeItem({ id: 'b', card_id: 'x', quantity: 1 }),
      makeItem({ id: 'c', card_id: 'y', quantity: 3 }),
    ]
    const quotes = [makeQuote(), { ...converted, card_id: 'x' }]
    expect(totalsBySource(items, quotes)).toEqual({
      bySource: [
        { source: 'liga', cents: 270000, copies: 2 },
        { source: 'tcgplayer', cents: 178182, copies: 1 },
      ],
      unpriced: 3,
    })
  })
})

describe('formatting', () => {
  it('formats reais', () => {
    expect(formatBRL(135000).replace(/\s/g, ' ')).toBe('R$ 1.350,00')
  })

  it('shows where a converted price came from', () => {
    expect(describeQuote(converted).replace(/\s/g, ' ')).toBe('≈ R$ 1.781,82 · US$ 341,79 × 5,2132 (PTAX 05/10)')
    expect(describeQuote(makeQuote()).replace(/\s/g, ' ')).toBe('R$ 1.350,00')
  })
})

describe('prices on the search and the preview', () => {
  const card = { ...makeItem().card, id: 'c1', has_normal: true, has_holo: false, has_reverse: true }
  const at = '2026-10-11T12:00:00Z'
  const quotes = [
    makeQuote({ card_id: 'c1', variant: 'normal', condition: 'NM', price_cents: 90, collected_at: at }),
    makeQuote({ card_id: 'c1', variant: 'reverse', condition: 'NM', price_cents: 499, collected_at: at }),
    makeQuote({ card_id: 'c1', variant: 'holo', condition: 'NM', price_cents: 1, collected_at: at }), // no Foil: ignored
  ]

  it('gives a value per existing version, in NM', () => {
    expect(versionPrices(quotes, card).map((v) => [v.variant, v.quote?.price_cents])).toEqual([
      ['normal', 90],
      ['reverse', 499],
    ])
  })

  it('shows the cheapest version under the card', () => {
    expect(headlinePrice(quotes, card)?.price_cents).toBe(90)
    expect(headlinePrice([], card)).toBeNull()
  })

  it('marks converted prices', () => {
    expect(shortPrice(converted).replace(/\s/g, ' ')).toBe('≈ R$ 1.781,82')
    expect(shortPrice(makeQuote()).replace(/\s/g, ' ')).toBe('R$ 1.350,00')
  })
})
