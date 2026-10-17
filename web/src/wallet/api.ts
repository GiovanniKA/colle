import { friendlyError } from './friendlyError'
import { AccessError, type RpcClient } from '../collection/api'
import { supabase } from '../lib/supabase'
import type { BuyPayload, BuyResult, SellPayload, SellResult, TradePayload, TradeResult, Transaction, WalletPoint, WalletSummary } from './types'

export type WalletApi = {
  summary: (key: string) => Promise<WalletSummary>
  list: (key: string, limit?: number, offset?: number) => Promise<Transaction[]>
  /** Saves today's snapshot and returns every day, oldest first. */
  history: (key: string) => Promise<WalletPoint[]>
  recordBuy: (key: string, payload: BuyPayload) => Promise<BuyResult>
  recordSell: (key: string, payload: SellPayload) => Promise<SellResult>
  recordTrade: (key: string, payload: TradePayload) => Promise<TradeResult>
}

export function walletApi(client: RpcClient = supabase): WalletApi {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      if (error.message.includes('Chave inválida')) throw new AccessError(error.message)
      throw new Error(friendlyError(error.message))
    }
    return data as T
  }
  return {
    summary: (key) => call('wallet_summary', { p_key: key }),
    list: (key, limit = 50, offset = 0) => call('transactions_list', { p_key: key, p_limit: limit, p_offset: offset }),
    history: (key) => call('wallet_history', { p_key: key }),
    recordBuy: (key, payload) => call('transaction_record_buy', { p_key: key, p_payload: payload }),
    recordSell: (key, payload) => call('transaction_record_sell', { p_key: key, p_payload: payload }),
    recordTrade: (key, payload) => call('transaction_record_trade', { p_key: key, p_payload: payload }),
  }
}
