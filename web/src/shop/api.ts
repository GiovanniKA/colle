import { AccessError, type RpcClient } from '../collection/api'
import { supabase } from '../lib/supabase'
import type { Variant } from '../search/versionChips'
import { friendlyError } from '../wallet/friendlyError'

export type PriceMode = 'fixed' | 'percent' | 'ask'
export type ShopKind = 'card' | 'product'

/** What the owner put in the shop, with what the screen needs (no cost). */
export type ShopItem = {
  id: string
  kind: ShopKind
  collection_item_id: string | null
  product_item_id: string | null
  name: string
  set_name: string
  number?: string
  variant?: Variant
  condition?: string
  language?: 'EN' | 'PT'
  kind_name?: string
  owned: number
  quantity: number
  price_mode: PriceMode
  price_cents: number | null
  percent: number | null
  liga_cents: number | null
  /** Condition the Liga price came from, when worse than the copy's (nothing sold in its own). */
  liga_condition?: string | null
  /** The price the link shows: fixed, or the % of the Liga in whole reais; null = "a combinar". */
  final_cents: number | null
  image_url: string | null
  fallback_image_small?: string | null
  fallback_image_large?: string | null
  release_date?: string | null
  number_sort?: number | null
}

export type Shop = {
  /** Shown on top of the link and image ("Lojinha do Gio"); empty = "Lojinha" (0037). */
  title?: string
  description: string
  show_liga: boolean
  items: ShopItem[]
  link: { created_at: string; expires_at: string } | null
}

/** One item as the public page shows it (frozen when the link was made). */
export type PublicItem = Pick<ShopItem, 'kind' | 'name' | 'set_name' | 'number' | 'variant' | 'condition' | 'language' | 'kind_name' | 'quantity' | 'image_url' | 'fallback_image_small' | 'fallback_image_large'> & {
  price_cents?: number
  liga_cents?: number
  liga_condition?: string
  /** For sorting on the page (0048; absent in older links). */
  release_date?: string | null
  number_sort?: number | null
}
export type PublicShop = { title?: string; description: string; priced_at: string; expires_at: string; items: PublicItem[] }

export type ShopPrice = { mode: PriceMode; cents?: number; percent?: number }

export function shopApi(client: RpcClient = supabase) {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      if (error.message.includes('Chave inválida')) throw new AccessError(error.message)
      throw new Error(friendlyError(error.message))
    }
    return data as T
  }
  return {
    get: (key: string) => call<Shop>('shop_get', { p_key: key }),
    /** Puts, changes or (quantity 0) takes out an item of the collection. */
    setItem: (key: string, kind: ShopKind, itemId: string, quantity: number, price: ShopPrice) =>
      call<ShopItem | null>('shop_set_item', {
        p_key: key, p_kind: kind, p_item_id: itemId, p_quantity: quantity,
        p_price_mode: price.mode, p_price_cents: price.cents ?? null, p_percent: price.percent ?? null,
      }),
    /** One % of the Liga for the whole shop, or (everything) the whole collection put in at it. */
    /** Puts these items in with all their copies, at a % of the Liga (null: "a combinar"). */
    putMany: (key: string, cardItems: string[], productItems: string[], percent: number | null) =>
      call<Shop>('shop_put_many', { p_key: key, p_card_items: cardItems, p_product_items: productItems, p_percent: percent }),
    applyPercent: (key: string, percent: number, everything: boolean) =>
      call<Shop>('shop_apply_percent', { p_key: key, p_percent: percent, p_everything: everything }),
    setSettings: (key: string, description: string, showLiga: boolean) =>
      call<Shop>('shop_set_settings', { p_key: key, p_description: description, p_show_liga: showLiga }),
    setTitle: (key: string, title: string) => call<Shop>('shop_set_title', { p_key: key, p_title: title }),
    publish: (key: string, days: 1 | 3 | 7) => call<{ token: string; expires_at: string }>('shop_publish', { p_key: key, p_days: days }),
    unpublish: (key: string) => call<null>('shop_unpublish', { p_key: key }),
    /** The only call the public page makes. */
    open: (token: string) => call<PublicShop>('shop_public', { p_token: token }),
  }
}

/** "/loja/<código>" → the code, or null on any other page. */
export function shopToken(pathname: string): string | null {
  return /^\/loja\/([0-9a-f]{64})\/?$/.exec(pathname)?.[1] ?? null
}

export function shopUrl(token: string, origin = window.location.origin): string {
  return `${origin}/loja/${token}`
}
