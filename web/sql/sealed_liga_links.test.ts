import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

describe('sealed products linked to the Liga (migration 0016)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await db.exec(`insert into products (id, name, kind, group_id, set_name, price_cents) values (1, '151 Elite Trainer Box', 'ETB', 1, '151', 50000);
      insert into liga_products (pcode, name, language, category, price_cents, url) values
        (10, 'Coleção Treinador Avançado - 151', 'EN', 27, 90000, 'u10'),
        (11, 'Coleção Treinador Avançado - 151', 'PT', 27, 60000, 'u11')`)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('lists the Liga products of a shelf and links one, saving its price', async () => {
    const list = await rpc<{ pcode: number }[]>(db, 'liga_products_list', [key, 27, 'EN'])
    expect(list.map((l) => l.pcode)).toEqual([10])
    await rpc(db, 'product_link_liga', [key, 1, 'EN', 10])
    const latest = await rpc<{ language: string; price_cents: number }[]>(db, 'product_liga_latest', [key, 1])
    expect(latest).toEqual([expect.objectContaining({ language: 'EN', price_cents: 90000 })])
    await expect(rpc(db, 'product_link_liga', [key, 1, 'EN', 11])).rejects.toThrow(/neste idioma/) // 11 is Portuguese
  })

  it('refreshes linked prices after each collection, only when they change', async () => {
    await rpc(db, 'product_link_liga', [key, 1, 'EN', 10])
    expect((await db.query<{ n: number }>('select product_liga_refresh() as n')).rows[0].n).toBe(0)
    await db.exec(`update liga_products set price_cents = 85000, collected_at = now() where pcode = 10`)
    expect((await db.query<{ n: number }>('select product_liga_refresh() as n')).rows[0].n).toBe(1)
    await expect(asAnon(db, 'select product_liga_refresh()')).rejects.toThrow(/permission denied/)
    await expect(rpc(db, 'liga_products_list', ['errada', 27, 'EN'])).rejects.toThrow(/Chave inválida/)
  })

  it('returns the price history of a product, oldest first (migration 0019)', async () => {
    await rpc(db, 'product_link_liga', [key, 1, 'EN', 10])
    await db.exec(`update liga_products set price_cents = 85000, collected_at = now() + interval '1 day' where pcode = 10`)
    await db.query('select product_liga_refresh()')
    const history = await rpc<{ language: string; price_cents: number }[]>(db, 'product_liga_history', [key, 1])
    expect(history.map((h) => [h.language, h.price_cents])).toEqual([['EN', 90000], ['EN', 85000]])
    await expect(rpc(db, 'product_liga_history', ['errada', 1])).rejects.toThrow(/Chave inválida/)
  })
})
