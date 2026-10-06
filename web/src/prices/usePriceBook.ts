import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pricesApi as makePricesApi, type PricesApi } from './api'
import type { PriceQuote } from './types'

const defaultApi = makePricesApi()
const CHUNK = 500

/**
 * Prices of the cards on screen (search results, the open card, the collection), fetched in
 * batches as they appear and kept for the visit. Needs the personal key: the Liga allowed
 * personal use only, so prices are never public. Failures are silent: prices are extra.
 */
export function usePriceBook(key: string | null, api: PricesApi = defaultApi) {
  const [byCard, setByCard] = useState<Record<string, PriceQuote[]>>({})
  const asked = useRef(new Set<string>())
  const currentKey = useRef(key)

  useEffect(() => {
    currentKey.current = key
    asked.current = new Set()
    setByCard({})
  }, [key])

  const fetchIds = useCallback(
    (ids: string[]) => {
      const k = currentKey.current
      if (!k || ids.length === 0) return
      for (let i = 0; i < ids.length; i += CHUNK) {
        const chunk = ids.slice(i, i + CHUNK)
        api.forCards(k, chunk).then(
          (quotes) => {
            if (currentKey.current !== k) return
            setByCard((prev) => {
              const next = { ...prev }
              for (const id of chunk) next[id] = []
              for (const q of quotes) next[q.card_id].push(q)
              return next
            })
          },
          () => chunk.forEach((id) => asked.current.delete(id)),
        )
      }
    },
    [api],
  )

  /** Fetches the cards not asked for yet. */
  const ensure = useCallback(
    (ids: string[]) => {
      if (!currentKey.current) return
      const missing = [...new Set(ids)].filter((id) => !asked.current.has(id))
      missing.forEach((id) => asked.current.add(id))
      fetchIds(missing)
    },
    [fetchIds],
  )

  /** Fetches these cards again (after saving a price or a movement). */
  const refresh = useCallback(
    (ids: string[]) => {
      ids.forEach((id) => asked.current.add(id))
      fetchIds([...new Set(ids)])
    },
    [fetchIds],
  )

  const quotes = useMemo(() => Object.values(byCard).flat(), [byCard])
  return { quotes, byCard, ensure, refresh }
}
