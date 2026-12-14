import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { createClient } from '@supabase/supabase-js'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { demoFetch } from '../src/demo/fetch.ts'
import { buildDemo, DEMO_KEY, refreshDemo } from '../src/demo/seed.ts'

const MIGRATIONS = join(import.meta.dirname, '..', '..', 'supabase', 'migrations')

describe('demonstração no navegador', () => {
  it('answers the app calls with an invented collection, opened by the demo key only', async () => {
    const db = await PGlite.create({ extensions: { pg_trgm } })
    await buildDemo(db, readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(join(MIGRATIONS, f), 'utf8')))
    const client = createClient('http://demo.invalid', 'demo', { global: { fetch: demoFetch(Promise.resolve(db)) } })
    const rpc = async (fn: string, args: Record<string, unknown>) => {
      const { data, error } = await client.rpc(fn, args)
      if (error) throw new Error(error.message)
      return data
    }

    expect(await rpc('check_access', { p_key: DEMO_KEY })).toBe(true)
    await expect(rpc('collection_list', { p_key: 'errada' })).rejects.toThrow(/Chave inválida/)
    expect((await rpc('collection_list', { p_key: DEMO_KEY })).length).toBeGreaterThan(10)
    for (const fn of ['wallet_summary', 'wallet_history', 'transactions_list', 'wishlist_list', 'shop_get', 'price_moves', 'product_collection_list'])
      expect(await rpc(fn, { p_key: DEMO_KEY })).toBeTruthy()

    // Every visit rebuilds a daily history that ends today, without touching the collection.
    const today = async () => (await rpc('price_history', { p_key: DEMO_KEY, p_card_id: 'sv03.5-199' }))
    const before = await today()
    const collection = await rpc('collection_list', { p_key: DEMO_KEY })
    await refreshDemo(db)
    expect((await today()).map((p: { price_cents: number }) => p.price_cents)).toEqual(before.map((p: { price_cents: number }) => p.price_cents))
    expect(new Set(before.map((p: { collected_at: string }) => p.collected_at)).size).toBe(121)
    expect((await rpc('wallet_history', { p_key: DEMO_KEY })).length).toBeGreaterThan(90)
    expect((await rpc('collection_list', { p_key: DEMO_KEY })).length).toBe(collection.length)
    expect((await rpc('price_moves', { p_key: DEMO_KEY })).length).toBeGreaterThan(0)

    // The same table reads the search screen does (filters and order in the address).
    const sets = await client.from('sets').select('id,name').lte('release_date', '2026-01-01').order('release_date', { ascending: false }).limit(1)
    expect(sets.data).toEqual([{ id: 'sv03.5', name: '151' }])
    const found = await client.from('card_search').select('*').ilike('name_search', '%chari%').order('number_sort', { ascending: true, nullsFirst: false }).limit(10)
    expect(found.data?.map((c) => c.name)).toEqual(['Charizard ex', 'Charizard ex'])
  })
})
