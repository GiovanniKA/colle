import { describe, expect, it } from 'vitest'
import { filterProducts, type Product } from './products'

const p = (id: number, name: string, kind: string, set_name: string, released_on: string) =>
  ({ id, name, kind, set_name, released_on, image_url: null, url: null, price_usd: null, price_cents: null, fx_date: null }) as Product

describe('filterProducts', () => {
  const all = [
    p(1, 'Mega Evolution Elite Trainer Box [Mega Gardevoir]', 'ETB', 'ME01: Mega Evolution', '2025-09-26'),
    p(2, 'Mega Evolution Booster Box', 'Booster Box', 'ME01: Mega Evolution', '2025-09-26'),
    p(3, '151 Elite Trainer Box', 'ETB', 'SV: Scarlet & Violet 151', '2023-09-22'),
  ]
  it('groups by set and filters by words, type and year', () => {
    expect(filterProducts(all, { text: '', kind: null, year: null }).map((g) => [g.setName, g.products.length])).toEqual([
      ['ME01: Mega Evolution', 2],
      ['SV: Scarlet & Violet 151', 1],
    ])
    expect(filterProducts(all, { text: 'elite 151', kind: null, year: null })[0].products.map((x) => x.id)).toEqual([3])
    expect(filterProducts(all, { text: '', kind: 'ETB', year: '2025' })[0].products.map((x) => x.id)).toEqual([1])
  })
})
