import { useCallback, useEffect, useState } from 'react'
import { AccessError, type RpcClient } from '../collection/api'
import type { Condition } from '../collection/types'
import { supabase } from '../lib/supabase'
import type { CardResult } from '../search/types'
import type { Variant } from '../search/versionChips'
import { friendlyError } from '../wallet/friendlyError'

/** A card the owner wants, with the cheapest Liga offer in its condition or better (migration 0030). */
export type Wish = {
  id: string
  card_id: string
  variant: Variant
  condition: Condition
  /** "Avisar abaixo de": set by the owner, or the first Liga price seen. */
  target_cents: number | null
  created_at: string
  liga_cents: number | null
  liga_condition: string | null
  liga_at: string | null
  card: CardResult
}

export function wishlistApi(client: RpcClient = supabase) {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      if (error.message.includes('Chave inválida')) throw new AccessError(error.message)
      throw new Error(friendlyError(error.message))
    }
    return data as T
  }
  return {
    list: (key: string) => call<Wish[]>('wishlist_list', { p_key: key }),
    set: (key: string, cardId: string, variant: Variant, condition: Condition, targetCents: number | null) =>
      call<Wish>('wishlist_set', { p_key: key, p_card_id: cardId, p_variant: variant, p_condition: condition, p_target_cents: targetCents }),
    remove: (key: string, cardId: string, variant: Variant) =>
      call<null>('wishlist_remove', { p_key: key, p_card_id: cardId, p_variant: variant }),
  }
}

/** The Liga price went below "avisar abaixo de". */
export const dropped = (w: Wish) => w.liga_cents != null && w.target_cents != null && w.liga_cents < w.target_cents

/** The wishlist, loaded with the personal key; set/remove update it in place. */
const defaultApi = wishlistApi()

export function useWishlist(key: string | null, api = defaultApi) {
  // Kept with the key they belong to: after a profile switch, the other profile's wishes never show.
  const [loaded, setLoaded] = useState<{ key: string | null; wishes: Wish[] }>({ key: null, wishes: [] })
  const { list, set, remove } = api

  useEffect(() => {
    let open = true // a late answer for a profile no longer open is dropped
    if (key) list(key).then((wishes) => open && setLoaded({ key, wishes }), () => {})
    return () => {
      open = false
    }
  }, [key, list])

  const save = useCallback(
    async (card: CardResult, variant: Variant, condition: Condition, targetCents: number | null) => {
      if (!key) return
      const wish = await set(key, card.id, variant, condition, targetCents)
      setLoaded((l) => ({ ...l, wishes: [wish, ...l.wishes.filter((w) => !(w.card_id === card.id && w.variant === variant))] }))
    },
    [key, set],
  )
  const drop = useCallback(
    async (wish: Wish) => {
      if (!key) return
      await remove(key, wish.card_id, wish.variant)
      setLoaded((l) => ({ ...l, wishes: l.wishes.filter((w) => w.id !== wish.id) }))
    },
    [key, remove],
  )
  return { wishes: key && loaded.key === key ? loaded.wishes : [], save, drop }
}
