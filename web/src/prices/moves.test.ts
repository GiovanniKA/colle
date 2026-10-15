import { describe, expect, it } from 'vitest'
import { bigMoves, movePercent, type PriceMove } from './moves'

const move = (card_id: string, before_cents: number, now_cents: number): PriceMove => ({
  item_id: card_id, card_id, variant: 'normal', condition: 'NM', liga_condition: 'NM',
  before_cents, now_cents, before_at: '2026-10-06T12:00:00Z', now_at: '2026-10-13T12:00:00Z',
})

describe('bigMoves', () => {
  it('keeps changes of 20% or more and at least R$ 5, biggest first', () => {
    const moves = [
      move('up', 10000, 13000), // +30%
      move('small-%', 10000, 11000), // +10%: not much
      move('cheap', 1000, 1400), // +40% but R$ 4
      move('down', 10000, 5000), // −50%
      move('edge', 2500, 3000), // +20%, R$ 5: counts
    ]
    expect(bigMoves(moves).map((m) => m.card_id)).toEqual(['down', 'up', 'edge'])
  })

  it('rounds the change to a whole percent', () => {
    expect(movePercent(move('a', 3000, 4000))).toBe(33)
    expect(movePercent(move('b', 3000, 2000))).toBe(-33)
  })
})
