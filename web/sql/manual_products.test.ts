import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

type Product = { id: number; name: string; kind: string; released_on: string | null; manual: boolean; typed_price_cents: number | null; image_url: string | null }

describe('sealed products registered by hand (migration 0020)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await db.exec(`insert into products (id, name, kind, group_id, set_name, price_cents) values (1, '151 Elite Trainer Box', 'ETB', 1, '151', 50000);
      insert into liga_products (pcode, name, language, category, price_cents, image_url, url) values
        (20, 'Kit Banca - Pikachu', 'PT', 38, 8000, 'img20', 'u20')`)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('creates a private product with a negative id', async () => {
    const p = await rpc<Product>(db, 'product_manual_create', [key, '  Kit banca  ', 'Kit', 2025, 9900])
    expect(p).toMatchObject({ id: -1, name: 'Kit banca', kind: 'Kit', released_on: '2025-01-01', manual: true, typed_price_cents: 9900 })
    expect(await asAnon(db, 'select id from products')).toEqual([{ id: 1 }]) // the public catalog never shows it
    expect((await rpc<Product[]>(db, 'product_manual_list', [key])).map((x) => x.id)).toEqual([-1])
    await expect(rpc(db, 'product_manual_list', ['errada'])).rejects.toThrow(/Chave inválida/)
    await expect(rpc(db, 'product_manual_create', [key, 'x', null, null, null])).rejects.toThrow(/nome/)
    await expect(rpc(db, 'product_manual_create', [key, 'Kit', null, 1800, null])).rejects.toThrow(/Ano/)
  })

  it('the typed price never counts in the wallet; the Liga link does, with its name and photo', async () => {
    const p = await rpc<Product>(db, 'product_manual_create', [key, 'Kit que vale ouro', null, null, 999999])
    await rpc(db, 'product_add', [key, p.id, 'PT', 1, null, null, null])
    const before = await rpc<{ sealed_market_cents?: number; market_cents: number }>(db, 'wallet_summary', [key])
    expect(before.market_cents).toBe(0)
    await expect(rpc(db, 'product_capture_liga', [key, p.id, 'PT', 999999, 'u'])).rejects.toThrow(/Escolher na Liga/)

    const linkedNow = await rpc<{ product: Product }>(db, 'product_link_liga', [key, p.id, 'PT', 20])
    expect(linkedNow.product).toMatchObject({ name: 'Kit Banca - Pikachu', image_url: 'img20' }) // the app shows it right away
    const after = await rpc<{ market_cents: number }>(db, 'wallet_summary', [key])
    expect(after.market_cents).toBe(8000)
    const [linked] = await rpc<Product[]>(db, 'product_manual_list', [key])
    expect(linked).toMatchObject({ name: 'Kit Banca - Pikachu', image_url: 'img20' })
  })

  it('linking a catalog product keeps its name', async () => {
    await db.exec(`insert into liga_products (pcode, name, language, category, price_cents, url) values (21, 'Outro nome', 'EN', 27, 1, 'u')`)
    await rpc(db, 'product_link_liga', [key, 1, 'EN', 21])
    expect((await db.query<{ name: string }>('select name from products where id = 1')).rows[0].name).toBe('151 Elite Trainer Box')
  })
})
