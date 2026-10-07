import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

type Item = { id: string; quantity: number; cost_cents: number; cost_quantity: number; product: { name: string }; liga: { price_cents: number } | null }

describe('sealed products in the collection (migration 0012)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await db.exec(`insert into products (id, name, kind, group_id, set_name, price_cents)
      values (1, '151 Elite Trainer Box', 'ETB', 1, '151', 50000)`)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('buys, sells at average cost and counts in the wallet', async () => {
    await rpc(db, 'product_add', [key, 1, 'EN', 1]) // already had one, no cost
    const item = await rpc<Item>(db, 'product_add', [key, 1, 'EN', 2, 60000, '2026-10-01', 'Loja'])
    expect(item).toMatchObject({ quantity: 3, cost_cents: 60000, cost_quantity: 2, product: { name: '151 Elite Trainer Box' } })

    let wallet = await rpc<Record<string, number>>(db, 'wallet_summary', [key])
    expect(wallet).toMatchObject({ invested_cents: 60000, market_cents: 150000, unrealized_cents: 40000, sealed: 3 })

    await rpc(db, 'product_capture_liga', [key, 1, 'EN', 70000, 'https://liga'])
    wallet = await rpc(db, 'wallet_summary', [key])
    expect(wallet.market_cents).toBe(210000) // the Liga price wins over the converted one

    // Selling 2, same rule as cards: the ones WITH cost go first, at the average cost (R$ 300 each).
    const after = await rpc<Item>(db, 'product_sell', [key, item.id, 2, 90000])
    expect(after).toMatchObject({ quantity: 1, cost_cents: 0, cost_quantity: 0 })
    wallet = await rpc(db, 'wallet_summary', [key])
    expect(wallet.realized_cents).toBe(90000 - 60000)
    await expect(rpc(db, 'product_sell', [key, item.id, 5, 1])).rejects.toThrow(/1 unidade/)
    const moves = await rpc<{ kind: string }[]>(db, 'product_movements_list', [key, 1])
    expect(moves.map((m) => m.kind).sort()).toEqual(['add', 'buy', 'sell'])
  })

  it('"−" takes the cost of the units removed too (the average price stays)', async () => {
    const item = await rpc<Item>(db, 'product_add', [key, 1, 'PT', 2, 20000])
    const after = await rpc<Item>(db, 'product_set_quantity', [key, item.id, 1])
    expect(after).toMatchObject({ quantity: 1, cost_cents: 10000, cost_quantity: 1 })
  })

  it('keeps everything behind the personal key', async () => {
    await expect(rpc(db, 'product_collection_list', ['errada'])).rejects.toThrow(/Chave inválida/)
    await expect(asAnon(db, 'select * from product_items')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, "select _product_price(1, 'EN')")).rejects.toThrow(/permission denied/)
  })
})

describe('latest Liga price of a product (migration 0013)', () => {
  it('gives the newest price per language, with the key', async () => {
    const db = await migratedDb()
    await db.exec(`insert into products (id, name, kind, group_id, set_name) values (1, 'ETB', 'ETB', 1, '151')`)
    const key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    await rpc(db, 'product_capture_liga', [key, 1, 'PT', 30000, 'u1'])
    await rpc(db, 'product_capture_liga', [key, 1, 'PT', 28000, 'u2'])
    const latest = await rpc<{ language: string; price_cents: number }[]>(db, 'product_liga_latest', [key, 1])
    expect(latest.map((l) => [l.language, l.price_cents])).toEqual([['PT', 28000]])
    await expect(rpc(db, 'product_liga_latest', ['errada', 1])).rejects.toThrow(/Chave inválida/)
  }, 60_000) // builds its own migrated database
})

describe('sealed movements in the wallet history (migration 0015)', () => {
  it('lists them newest first with the product name, behind the key', async () => {
    const db = await migratedDb()
    await db.exec(`insert into products (id, name, kind, group_id, set_name) values (1, 'Trainer''s Toolkit', 'Deck', 1, 'x')`)
    const key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    await rpc(db, 'product_add', [key, 1, 'EN', 1, 12000, '2026-08-06', null])
    await rpc(db, 'product_add', [key, 1, 'EN', 1, null, '2026-09-01', null])
    const rows = await rpc<{ kind: string; product_name: string }[]>(db, 'product_movements_recent', [key, 10])
    expect(rows.map((r) => [r.kind, r.product_name])).toEqual([['add', "Trainer's Toolkit"], ['buy', "Trainer's Toolkit"]])
    await expect(rpc(db, 'product_movements_recent', ['errada', 10])).rejects.toThrow(/Chave inválida/)
  }, 60_000)
})
