import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessError } from '../collection/api'
import { walletApi, type WalletApi } from './api'
import type { BuyPayload, SellPayload, TradePayload, Transaction, WalletPoint, WalletSummary } from './types'

export type WalletState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; summary: WalletSummary; transactions: Transaction[]; history: WalletPoint[] }

const defaultApi = walletApi()

/**
 * The wallet (summary + history) for the current personal key. Loads when the key is set and
 * reloads after each movement. A refused key calls onAccessError so App can lock everything.
 */
export function useWallet(key: string | null, onAccessError: () => void, api: WalletApi = defaultApi) {
  const [state, setState] = useState<WalletState>(key ? { status: 'loading' } : { status: 'idle' })
  const current = useRef(key)
  current.current = key

  const reload = useCallback(() => {
    const k = current.current
    if (!k) {
      setState({ status: 'idle' })
      return
    }
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }))
    // The evolution chart is extra: without it (e.g. before migration 0008) the wallet still works.
    const history = api.history(k).catch(() => [] as WalletPoint[])
    Promise.all([api.summary(k), api.list(k), history]).then(
      ([summary, transactions, points]) => {
        if (current.current === k) setState({ status: 'ready', summary, transactions, history: points })
      },
      (error: unknown) => {
        if (current.current !== k) return
        if (error instanceof AccessError) onAccessError()
        else setState({ status: 'error' })
      },
    )
  }, [api, onAccessError])

  // Reload when the key changes; a ref keeps this from re-running on every render.
  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    reloadRef.current()
  }, [key])

  const guard = useCallback(
    (error: unknown) => {
      if (error instanceof AccessError) onAccessError()
      throw error
    },
    [onAccessError],
  )

  const recordBuy = useCallback(
    async (payload: BuyPayload) => {
      const k = current.current
      if (!k) throw new AccessError('Sem chave')
      const result = await api.recordBuy(k, payload).catch(guard)
      reload()
      return result
    },
    [api, guard, reload],
  )

  const recordSell = useCallback(
    async (payload: SellPayload) => {
      const k = current.current
      if (!k) throw new AccessError('Sem chave')
      const result = await api.recordSell(k, payload).catch(guard)
      reload()
      return result
    },
    [api, guard, reload],
  )

  const recordTrade = useCallback(
    async (payload: TradePayload) => {
      const k = current.current
      if (!k) throw new AccessError('Sem chave')
      const result = await api.recordTrade(k, payload).catch(guard)
      reload()
      return result
    },
    [api, guard, reload],
  )

  return { state, reload, recordBuy, recordSell, recordTrade }
}
