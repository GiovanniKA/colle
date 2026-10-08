import { supabase } from '../lib/supabase'
import { normalizeName } from '../search/normalize'

/** A sealed product (booster box, ETB, tin...) from TCGplayer's catalog, price converted by PTAX. */
export type Product = {
  id: number
  name: string
  kind: string
  set_name: string
  released_on: string | null
  image_url: string | null
  url: string | null
  price_usd: number | null
  price_cents: number | null
  fx_date: string | null
  /** Registered by hand by the owner (negative id, private). Its typed price never counts. */
  manual?: boolean
  typed_price_cents?: number | null
}

export type SealedFilters = { text: string; kind: string | null; year: string | null }

export async function loadProducts(client: Pick<typeof supabase, 'from'> = supabase): Promise<Product[]> {
  const { data, error } = await client.from('products').select('*').order('released_on', { ascending: false, nullsFirst: false }).order('name')
  if (error) throw new Error(error.message)
  return (data ?? []) as Product[]
}

/** Products that match, grouped by set in release order (newest first, as loaded). */
export function filterProducts(products: Product[], f: SealedFilters): { setName: string; products: Product[] }[] {
  const words = normalizeName(f.text).split(' ').filter(Boolean)
  const groups = new Map<string, Product[]>()
  for (const p of products) {
    const name = normalizeName(`${p.name} ${p.set_name}`)
    if (f.kind && p.kind !== f.kind) continue
    if (f.year && !p.released_on?.startsWith(f.year)) continue
    if (!words.every((w) => name.includes(w))) continue
    groups.set(p.set_name, [...(groups.get(p.set_name) ?? []), p])
  }
  return [...groups].map(([setName, list]) => ({ setName, products: list }))
}
