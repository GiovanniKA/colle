import { describe, expect, it } from 'vitest'
import { allocate, formatProfit, formatSignedBRL, splitByWeights, type AcquiredLine } from './money'

const line = (cardId: string, quantity = 1, valueCents?: number): AcquiredLine => ({ cardId, variant: 'holo', quantity, valueCents })

describe('allocate', () => {
  const prices: Record<string, number> = { a: 30000, b: 10000 }
  const priceOf = (l: AcquiredLine) => prices[l.cardId] ?? null

  it('splits proportional to market value', () => {
    const { perLine, fellBackToEqual } = allocate(40000, [line('a'), line('b')], 'proportional', priceOf)
    expect(perLine).toEqual([30000, 10000])
    expect(fellBackToEqual).toBe(false)
  })

  it('divides equally with the remainder on the first line', () => {
    expect(allocate(10000, [line('a'), line('b'), line('c')], 'equal', priceOf).perLine).toEqual([3334, 3333, 3333])
  })

  it('falls back to equal when a card has no price', () => {
    const { perLine, fellBackToEqual } = allocate(10000, [line('a'), line('x')], 'proportional', priceOf)
    expect(fellBackToEqual).toBe(true)
    expect(perLine).toEqual([5000, 5000])
  })

  it('uses the manual values as given', () => {
    expect(allocate(10000, [line('a', 1, 6000), line('b', 1, 4000)], 'manual', priceOf).perLine).toEqual([6000, 4000])
  })

  it('weights equal split by quantity', () => {
    expect(allocate(9000, [line('a', 2), line('b', 1)], 'equal', priceOf).perLine).toEqual([6000, 3000])
  })
})

describe('splitByWeights', () => {
  it('returns zeros when there is nothing to split', () => {
    expect(splitByWeights(1000, [0, 0])).toEqual([0, 0])
  })
})

describe('formatting', () => {
  it('signs values', () => {
    expect(formatSignedBRL(40000).replace(/\s/g, ' ')).toBe('+R$ 400,00')
    expect(formatSignedBRL(-1000).replace(/\s/g, ' ')).toBe('-R$ 10,00')
    expect(formatSignedBRL(0).replace(/\s/g, ' ')).toBe('R$ 0,00')
  })

  it('formats the profit line with both parts', () => {
    expect(formatProfit({ realized: 40000, unrealized: 83400 }).replace(/\s/g, ' ')).toBe(
      '+R$ 1.234,00 (realizado +R$ 400,00 · não realizado +R$ 834,00)',
    )
  })
})
