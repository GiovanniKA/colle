import { useCallback, useEffect, useRef, useState } from 'react'
import { readAccessKey, saveAccessKey } from './accessKey'
import { AccessError, collectionApi, type CollectionApi } from './api'
import { pricesApi as makePricesApi, type PricesApi } from '../prices/api'
import type { LigaCapture } from '../prices/types'
import type { Variant } from '../search/versionChips'
import type { CollectionItem, Condition, NewItem } from './types'

export type CollectionState =
  | { status: 'locked'; keyRejected: boolean }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: CollectionItem[] }

const defaultApi = collectionApi()
const defaultPricesApi = makePricesApi()

/**
 * The owner's collection: unlocked with the personal key (remembered on the device),
 * loaded once, and kept in sync locally after each change.
 */
export function useCollection(api: CollectionApi = defaultApi, prices: PricesApi = defaultPricesApi) {
  const [key, setKey] = useState<string | null>(readAccessKey)
  const [state, setState] = useState<CollectionState>(() =>
    key ? { status: 'loading' } : { status: 'locked', keyRejected: false },
  )
  const latestKey = useRef(key)
  const [pending, setPending] = useState<string[]>([])
  const asked = useRef(new Set<string>())

  // Price requests are extra: if they fail, the collection still works. (Prices themselves live
  // in usePriceBook, loaded for the cards on screen.)
  const loadPending = useCallback(
    (current: string) => {
      prices.pending(current).then(
        (ids) => latestKey.current === current && setPending(ids),
        () => {},
      )
    },
    [prices],
  )

  const lock = useCallback((keyRejected: boolean) => {
    saveAccessKey(null)
    latestKey.current = null
    setKey(null)
    setPending([])
    setState({ status: 'locked', keyRejected })
  }, [])

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof AccessError) lock(true)
      throw error
    },
    [lock],
  )

  const load = useCallback(
    (current: string) => {
      setState({ status: 'loading' })
      api.list(current).then(
        (items) => {
          if (latestKey.current !== current) return
          setState({ status: 'ready', items })
          loadPending(current)
        },
        (error: unknown) => {
          if (latestKey.current !== current) return
          if (error instanceof AccessError) lock(true)
          else setState({ status: 'error' })
        },
      )
    },
    [api, lock, loadPending],
  )

  // Loads the remembered key once, on mount; keys typed later are loaded by unlock().
  useEffect(() => {
    if (latestKey.current) load(latestKey.current)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- on mount only
  }, [])

  /** Checks the typed key; true when it opened the collection. */
  const unlock = useCallback(
    async (typed: string): Promise<boolean> => {
      const candidate = normalizeKey(typed)
      if (!(await api.checkAccess(candidate))) {
        setState({ status: 'locked', keyRejected: true })
        return false
      }
      saveAccessKey(candidate)
      latestKey.current = candidate
      setKey(candidate)
      load(candidate)
      return true
    },
    [api, load],
  )

  const add = useCallback(
    async (item: NewItem) => {
      const current = latestKey.current
      if (!current) throw new AccessError('Sem chave')
      const saved = await api.add(current, item).catch(handleError)
      if (latestKey.current !== current) return saved
      setState((s) => (s.status === 'ready' ? { status: 'ready', items: upsert(s.items, saved) } : s))
      loadPending(current)
      return saved
    },
    [api, handleError, loadPending],
  )

  const setQuantity = useCallback(
    async (id: string, quantity: number) => {
      const current = latestKey.current
      if (!current) throw new AccessError('Sem chave')
      const saved = await api.setQuantity(current, id, quantity).catch(handleError)
      if (latestKey.current !== current) return
      setState((s) => {
        if (s.status !== 'ready') return s
        return { status: 'ready', items: saved ? upsert(s.items, saved) : s.items.filter((i) => i.id !== id) }
      })
    },
    [api, handleError],
  )

  /** Passes copies to another version/condition (e.g. 1 of 3 NM becomes SP). */
  const move = useCallback(
    async (id: string, quantity: number, variant: Variant, condition: Condition) => {
      const current = latestKey.current
      if (!current) throw new AccessError('Sem chave')
      const items = await api.move(current, id, quantity, variant, condition).catch(handleError)
      if (latestKey.current === current) setState({ status: 'ready', items })
    },
    [api, handleError],
  )

  /** Saves the prices read from a Liga card page (the caller refreshes the prices shown). */
  const captureLiga = useCallback(
    async (capture: LigaCapture) => {
      const current = latestKey.current
      if (!current) throw new AccessError('Sem chave')
      const result = await prices.captureLiga(current, capture).catch(handleError)
      loadPending(current)
      return result
    },
    [prices, handleError, loadPending],
  )

  /** Asks for the Liga price of a card with none yet: once per card per visit, failures are silent. */
  const requestPrice = useCallback(
    (cardId: string) => {
      const current = latestKey.current
      if (!current || asked.current.has(cardId)) return
      asked.current.add(cardId)
      setPending((ids) => (ids.includes(cardId) ? ids : [...ids, cardId]))
      prices.request(current, cardId).catch(() => {
        if (latestKey.current === current) setPending((ids) => ids.filter((id) => id !== cardId))
      })
    },
    [prices],
  )

  const retry = useCallback(() => key && load(key), [key, load])

  return { state, pending, key, unlock, add, setQuantity, move, captureLiga, requestPrice, retry, lock: () => lock(false) }
}

/** Replaces the item with the same id, or puts a new one first (newest first, like the database). */
function upsert(items: CollectionItem[], saved: CollectionItem): CollectionItem[] {
  return items.some((i) => i.id === saved.id) ? items.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...items]
}

export function ownedCopies(state: CollectionState, cardId: string): CollectionItem[] {
  return state.status === 'ready' ? state.items.filter((i) => i.card_id === cardId) : []
}

export function collectionTotals(items: CollectionItem[]) {
  return {
    copies: items.reduce((sum, i) => sum + i.quantity, 0),
    cards: new Set(items.map((i) => i.card_id)).size,
  }
}

/**
 * The key as the database made it (lowercase hex in groups joined by "-"). Phone keyboards change
 * what is typed: a capital first letter, a dash turned into "–" or "—", a space before or after.
 */
export function normalizeKey(typed: string): string {
  return typed.trim().toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, '')
}
