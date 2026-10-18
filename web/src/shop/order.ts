import type { PublicItem } from './api'

export type ShopOrder = 'name' | 'set' | 'release' | 'price'
export type Direction = 'asc' | 'desc'

/** Each order and the direction it starts in (the arrow flips it). */
export const SHOP_ORDERS: { value: ShopOrder; label: string; start: Direction }[] = [
  { value: 'name', label: 'Nome', start: 'asc' },
  { value: 'set', label: 'Coleção', start: 'asc' },
  { value: 'release', label: 'Lançamento', start: 'desc' },
  { value: 'price', label: 'Preço', start: 'desc' },
]

const place = (i: PublicItem) => i.number_sort ?? (Number.parseInt(i.number ?? '', 10) || Infinity)
const byName = (a: PublicItem, b: PublicItem) => a.name.localeCompare(b.name, 'pt-BR')
const bySet = (a: PublicItem, b: PublicItem) => a.set_name.localeCompare(b.set_name, 'pt-BR') || place(a) - place(b) || byName(a, b)
const key: Record<ShopOrder, (a: PublicItem, b: PublicItem) => number | null> = {
  name: byName,
  set: bySet,
  release: (a, b) => (a.release_date && b.release_date ? a.release_date.localeCompare(b.release_date) : null),
  price: (a, b) => (a.price_cents != null && b.price_cents != null ? a.price_cents - b.price_cents : null),
}
const missing = (i: PublicItem, order: ShopOrder) => (order === 'release' ? !i.release_date : order === 'price' ? i.price_cents == null : false)

/** The shop's items in the visitor's order; missing values ("a combinar", old links without a date) always last. */
export function orderItems(items: PublicItem[], order: ShopOrder, direction: Direction): PublicItem[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    const gone = Number(missing(a, order)) - Number(missing(b, order))
    if (gone) return gone
    return sign * (key[order](a, b) ?? 0) || bySet(a, b)
  })
}
