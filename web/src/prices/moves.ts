import type { RpcClient } from '../collection/api'
import { supabase } from '../lib/supabase'

/** One owned copy whose Liga value changed between the last two weekly collections (price_moves, 0029). */
export type PriceMove = {
  item_id: string
  card_id: string
  variant: string
  condition: string
  /** Condition the Liga price came from (same in both collections; worse than the copy's when it had no offer). */
  liga_condition: string
  now_cents: number
  before_cents: number
  now_at: string
  before_at: string
}

const BIG = 0.2 // 20%
const MIN_CENTS = 500 // R$ 5: a R$ 2 card going to R$ 3 is not news

/** The changes worth a look: 20% or more and at least R$ 5, biggest first. */
export function bigMoves(moves: PriceMove[]): PriceMove[] {
  const change = (m: PriceMove) => Math.abs(m.now_cents - m.before_cents)
  return moves
    .filter((m) => change(m) >= MIN_CENTS && change(m) >= BIG * m.before_cents)
    .sort((a, b) => change(b) / b.before_cents - change(a) / a.before_cents)
}

export const movePercent = (m: PriceMove) => Math.round(((m.now_cents - m.before_cents) / m.before_cents) * 100)

export async function loadMoves(key: string, client: RpcClient = supabase): Promise<PriceMove[]> {
  const { data, error } = await client.rpc('price_moves', { p_key: key })
  if (error) throw new Error(error.message)
  return data as PriceMove[]
}
