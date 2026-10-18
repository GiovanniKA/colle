import { describe, expect, it } from 'vitest'
import type { PublicItem } from './api'
import { orderItems } from './order'

const item = (name: string, set_name: string, number: string, release_date?: string, price_cents?: number): PublicItem =>
  ({ kind: 'card', name, set_name, number, release_date, price_cents, quantity: 1, image_url: null }) as PublicItem

const items = [
  item('Charizard ex', '151', '199', '2023-09-22', 100000),
  item('Bulbasaur', '151', '1', '2023-09-22'), // a combinar
  item('Victini', 'White Flare', '172', '2025-07-18', 150000),
  item('Old link', 'Base', '4', undefined, 5000), // a link made before 0048
]
const names = (list: PublicItem[]) => list.map((i) => i.name)

describe('orderItems (the shop link)', () => {
  it('sorts by name, or by set in card order, both ways', () => {
    expect(names(orderItems(items, 'name', 'asc'))).toEqual(['Bulbasaur', 'Charizard ex', 'Old link', 'Victini'])
    expect(names(orderItems(items, 'name', 'desc'))).toEqual(['Victini', 'Old link', 'Charizard ex', 'Bulbasaur'])
    expect(names(orderItems(items, 'set', 'asc'))).toEqual(['Bulbasaur', 'Charizard ex', 'Old link', 'Victini'])
    expect(names(orderItems(items, 'set', 'desc'))).toEqual(['Victini', 'Old link', 'Charizard ex', 'Bulbasaur'])
  })

  it('sorts by release and price both ways, with missing values always last', () => {
    expect(names(orderItems(items, 'release', 'desc'))).toEqual(['Victini', 'Bulbasaur', 'Charizard ex', 'Old link'])
    expect(names(orderItems(items, 'release', 'asc'))).toEqual(['Bulbasaur', 'Charizard ex', 'Victini', 'Old link'])
    expect(names(orderItems(items, 'price', 'desc'))).toEqual(['Victini', 'Charizard ex', 'Old link', 'Bulbasaur'])
    expect(names(orderItems(items, 'price', 'asc'))).toEqual(['Old link', 'Charizard ex', 'Victini', 'Bulbasaur'])
  })
})
