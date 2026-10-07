import { AccessError, type RpcClient } from '../collection/api'
import { supabase } from '../lib/supabase'
import type { LigaCapture, PriceQuote } from './types'

export type CaptureResult = { card_id: string; name: string; saved: number; skipped: string[] }

export type HistoryPoint = Pick<PriceQuote, 'variant' | 'source' | 'condition' | 'price_cents' | 'collected_at'>

export type PricesApi = {
  /** Latest prices of these cards (up to 1000). */
  forCards: (key: string, cardIds: string[]) => Promise<PriceQuote[]>
  /** Every Liga lowest / converted price of a card, oldest first. */
  history: (key: string, cardId: string) => Promise<HistoryPoint[]>
  captureLiga: (key: string, capture: LigaCapture) => Promise<CaptureResult>
  /** Lowest MYP store price per version (cents), from the favorite on a MYP card page. */
  captureMyp: (key: string, cardId: string, url: string, prices: Record<string, number>) => Promise<CaptureResult>
  /** Asks the Mac collector to fetch this card on the Liga. */
  request: (key: string, cardId: string) => Promise<void>
  /** Cards asked for and not fetched yet. */
  pending: (key: string) => Promise<string[]>
}

export function pricesApi(client: RpcClient = supabase): PricesApi {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      if (error.message.includes('Chave inválida')) throw new AccessError(error.message)
      throw new Error(error.message)
    }
    return data as T
  }
  return {
    forCards: (key, cardIds) => call('prices_for_cards', { p_key: key, p_card_ids: cardIds }),
    history: (key, cardId) => call('price_history', { p_key: key, p_card_id: cardId }),
    captureLiga: (key, capture) => call('price_capture_liga', { p_key: key, p_payload: capture }),
    captureMyp: (key, cardId, url, prices) => call('price_capture_myp', { p_key: key, p_card_id: cardId, p_url: url, p_prices: prices }),
    request: (key, cardId) => call('price_request', { p_key: key, p_card_id: cardId }),
    pending: (key) => call('price_requests_pending', { p_key: key }),
  }
}
