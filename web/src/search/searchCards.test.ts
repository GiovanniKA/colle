import { describe, expect, it } from 'vitest'
import { searchCards, type SearchClient } from './searchCards'
import { makeCard } from './testCards'
import type { CardResult } from './types'

function fakeClient(result: { data: CardResult[] | null; error: unknown }) {
  const calls: [string, ...unknown[]][] = []
  const builder: Record<string, unknown> = {}
  for (const method of ['select', 'ilike', 'eq', 'order', 'limit']) {
    builder[method] = (...args: unknown[]) => {
      calls.push([method, ...args])
      return builder
    }
  }
  builder.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve)
  const client = {
    from: (table: string) => {
      calls.push(['from', table])
      return builder
    },
  } as unknown as SearchClient
  return { client, calls }
}

const none = { name: null, numberKey: null, total: null }

describe('searchCards', () => {
  it('filters by name with a contains pattern on the card_search view', async () => {
    const { client, calls } = fakeClient({ data: [], error: null })
    await searchCards({ ...none, name: 'charizard' }, client)
    expect(calls).toContainEqual(['from', 'card_search'])
    expect(calls).toContainEqual(['ilike', 'name_search', '%charizard%'])
    expect(calls.some((c) => c[0] === 'eq')).toBe(false)
  })

  it('filters by number and set total', async () => {
    const { client, calls } = fakeClient({ data: [], error: null })
    await searchCards({ name: null, numberKey: '199', total: 165 }, client)
    expect(calls).toContainEqual(['eq', 'number_key', '199'])
    expect(calls).toContainEqual(['eq', 'card_count_official', 165])
    expect(calls.some((c) => c[0] === 'ilike')).toBe(false)
  })

  it('limits the search to one set when a set is chosen, even without a name', async () => {
    const { client, calls } = fakeClient({ data: [], error: null })
    await searchCards({ ...none, setId: 'sv03.5' }, client)
    expect(calls).toContainEqual(['eq', 'set_id', 'sv03.5'])
    expect(calls.some((c) => c[0] === 'ilike')).toBe(false)
  })

  it('orders newest set first, then by number, and asks for 501 rows', async () => {
    const { client, calls } = fakeClient({ data: [], error: null })
    await searchCards({ ...none, name: 'pikachu' }, client)
    const orders = calls.filter((c) => c[0] === 'order')
    expect(orders).toEqual([
      ['order', 'release_date', { ascending: false, nullsFirst: false }],
      ['order', 'number_sort', { ascending: true, nullsFirst: false }],
      ['order', 'local_id', { ascending: true }],
    ])
    expect(calls).toContainEqual(['limit', 501])
  })

  it('flags too many results and returns only 500', async () => {
    const rows = Array.from({ length: 501 }, (_, i) => makeCard({ id: `x-${i}` }))
    const { client } = fakeClient({ data: rows, error: null })
    const result = await searchCards({ ...none, name: 'a' }, client)
    expect(result.tooMany).toBe(true)
    expect(result.cards).toHaveLength(500)
  })

  it('treats LIKE wildcards in the typed name as plain text', async () => {
    const { client, calls } = fakeClient({ data: [], error: null })
    await searchCards({ ...none, name: '50%_off,(x)\\' }, client)
    expect(calls).toContainEqual(['ilike', 'name_search', '%50\\%\\_off,(x)\\\\%'])
  })

  it('throws when the database returns an error', async () => {
    const { client } = fakeClient({ data: null, error: { message: 'offline' } })
    await expect(searchCards({ ...none, name: 'pikachu' }, client)).rejects.toThrow()
  })
})
