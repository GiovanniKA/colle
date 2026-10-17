import { friendlyError } from '../wallet/friendlyError'
import { AccessError, type RpcClient } from '../collection/api'
import { supabase } from '../lib/supabase'
import type { Product } from './products'

export type Language = 'EN' | 'PT'
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'EN', label: 'Inglês' },
  { value: 'PT', label: 'Português' },
]

/** A sealed product in the collection, in one language, with its latest Liga price (if any). */
export type ProductItem = {
  id: string
  product_id: number
  language: Language
  quantity: number
  cost_cents: number
  cost_quantity: number
  product: Product
  liga: { price_cents: number; collected_at: string; url: string | null } | null
}

export type ProductMovement = {
  id: number
  kind: 'add' | 'buy' | 'sell'
  language: Language
  quantity: number
  total_cents: number
  realized_pl_cents: number | null
  happened_on: string
  place: string | null
  /** Part of a trade (0035): shown inside it in the wallet history. */
  transaction_id?: number | null
}

export type LigaProduct = { pcode: number; name: string; language: Language; price_cents: number | null; image_url: string | null; url: string }

export type Purchase = { totalCents: number; happenedOn: string; place: string }

export function productsApi(client: RpcClient = supabase) {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      if (error.message.includes('Chave inválida')) throw new AccessError(error.message)
      throw new Error(friendlyError(error.message))
    }
    return data as T
  }
  return {
    list: (key: string) => call<ProductItem[]>('product_collection_list', { p_key: key }),
    /** Without `paid`, an entry with no cost ("already had it"). */
    add: (key: string, productId: number, language: Language, quantity: number, paid?: Purchase) =>
      call<ProductItem>('product_add', {
        p_key: key, p_product_id: productId, p_language: language, p_quantity: quantity,
        p_total_cents: paid?.totalCents ?? null, p_happened_on: paid?.happenedOn ?? null, p_place: paid?.place ?? null,
      }),
    sell: (key: string, itemId: string, quantity: number, sale: Purchase) =>
      call<ProductItem | null>('product_sell', {
        p_key: key, p_item_id: itemId, p_quantity: quantity, p_total_cents: sale.totalCents, p_happened_on: sale.happenedOn, p_place: sale.place,
      }),
    setQuantity: (key: string, itemId: string, quantity: number) =>
      call<ProductItem | null>('product_set_quantity', { p_key: key, p_item_id: itemId, p_quantity: quantity }),
    /** The latest sealed movements of every product, for the wallet history. */
    recent: (key: string) => call<(ProductMovement & { product_id: number; product_name: string; image_url: string | null })[]>('product_movements_recent', { p_key: key, p_limit: 50 }),
    movements: (key: string, productId: number) => call<ProductMovement[]>('product_movements_list', { p_key: key, p_product_id: productId }),
    ligaLatest: (key: string, productId: number) =>
      call<{ language: Language; price_cents: number; collected_at: string; url: string | null }[]>('product_liga_latest', { p_key: key, p_product_id: productId }),
    /** Every Liga price saved for this product (all languages), oldest first: the price chart. */
    ligaHistory: (key: string, productId: number) =>
      call<{ language: Language; price_cents: number; collected_at: string }[]>('product_liga_history', { p_key: key, p_product_id: productId }),
    /** Products the owner registered by hand (kits only sold in Brazil...). */
    manualList: (key: string) => call<Product[]>('product_manual_list', { p_key: key }),
    manualCreate: (key: string, name: string, kind: string, year: number | null, typedCents: number | null) =>
      call<Product>('product_manual_create', { p_key: key, p_name: name, p_kind: kind, p_year: year, p_typed_price_cents: typedCents }),
    /** Liga products of one shelf and language, to pick which one this product is. */
    ligaShelf: (key: string, category: number, language: Language) => call<LigaProduct[]>('liga_products_list', { p_key: key, p_category: category, p_language: language }),
    /** Links this product (in a language) to a Liga product: its price then updates every week. */
    linkLiga: (key: string, productId: number, language: Language, pcode: number) =>
      call<{ price_cents: number | null; product: Product }>('product_link_liga', { p_key: key, p_product_id: productId, p_language: language, p_pcode: pcode }),
    captureLiga: (key: string, productId: number, language: Language, priceCents: number, url: string) =>
      call<{ saved: number }>('product_capture_liga', { p_key: key, p_product_id: productId, p_language: language, p_price_cents: priceCents, p_url: url }),
  }
}

/** The Liga shelf for this kind of product (its search is by category, in Portuguese names). */
const LIGA_CATEGORY: Record<string, number> = {
  ETB: 27, 'ETB Pokémon Center': 27, 'Booster Box': 10, 'Booster Bundle': 28, Blister: 25, Lata: 24,
  'Build & Battle': 38, "Trainer's Toolkit": 38, Kit: 38, Deck: 26, 'Caixa especial': 28,
}

/** The Liga shelf (category) where this kind of product is sold. */
export function ligaCategory(kind: string): number {
  return LIGA_CATEGORY[kind] ?? 28
}

export function ligaProductUrl(product: Pick<Product, 'kind'>): string {
  const categ = ligaCategory(product.kind)
  return `https://www.ligapokemon.com.br/?view=cards/search&card=${encodeURIComponent(`categ=${categ} searchprod=1`)}`
}

/** Value of one unit: the Liga's lowest in that language, else the converted TCGplayer price. */
export function productValue(item: Pick<ProductItem, 'liga' | 'product'>): { cents: number; source: 'liga' | 'tcgplayer' } | null {
  if (item.liga) return { cents: item.liga.price_cents, source: 'liga' }
  return item.product.price_cents !== null ? { cents: item.product.price_cents, source: 'tcgplayer' } : null
}

const TARGET_KEY = 'liga-product-target'

/** The product (and language) the owner went to look up on the Liga, for the favorite's return. */
export function rememberProductTarget(product: Product, language: Language) {
  try {
    localStorage.setItem(TARGET_KEY, JSON.stringify({ product, language }))
  } catch {
    // Storage blocked: the favorite will ask to open the Liga from the product again.
  }
}

export function forgetProductTarget() {
  try {
    localStorage.removeItem(TARGET_KEY)
  } catch {
    // nothing remembered
  }
}

export function readProductTarget(): { product: Product; language: Language } | null {
  try {
    return JSON.parse(localStorage.getItem(TARGET_KEY) ?? 'null')
  } catch {
    return null
  }
}

/** "#ligaprod=..." sent by the favorite on a Liga product page: its lowest store price. */
export function readLigaProductCapture(hash: string): { url: string; cents: number } | null {
  const match = /^#ligaprod=(.+)$/.exec(hash)
  if (!match) return null
  try {
    const data = JSON.parse(decodeURIComponent(match[1]))
    const cents = Math.round(Number(data?.p) * 100)
    return cents > 0 ? { url: String(data.url ?? ''), cents } : null
  } catch {
    return null
  }
}

/** "Pokemon TCG: Trainer's Toolkit (2025)" -> "Trainer's Toolkit (2025)"; "Pokemon" gets its accent. */
export function displayProductName(name: string): string {
  return name.replace(/^Pok[eé]mon TCG:\s*/i, '').replace(/\bPokemon\b/g, 'Pokémon')
}

/** TCGplayer's group names, in words the owner uses. */
export function displaySetName(name: string): string {
  return name === 'Miscellaneous Cards & Products' ? 'Outros produtos' : name
}
