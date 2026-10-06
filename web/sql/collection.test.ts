import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

let KEY = ''
type Json = Record<string, unknown> & { card: Record<string, unknown> }

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

describe('collection SQL (migration 0004)', () => {
  let db: PGlite

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    KEY = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('checks the personal key', async () => {
    expect(await rpc(db, 'check_access', [KEY])).toBe(true)
    expect(await rpc(db, 'check_access', ['errada'])).toBe(false)
  })

  it('generates a long random key and a new one replaces the old', async () => {
    expect(KEY).toMatch(/^[0-9a-f]{5}(-[0-9a-f]{5}){3}$/)
    const { rows } = await db.query<{ key: string }>('select new_access_key() as key')
    expect(rows[0].key).not.toBe(KEY)
    expect(await rpc(db, 'check_access', [KEY])).toBe(false)
    expect(await rpc(db, 'check_access', [rows[0].key])).toBe(true)
  })

  it('stores only a hash of the key', async () => {
    const { rows } = await db.query<{ key_hash: string }>('select key_hash from app_access')
    expect(rows[0].key_hash).not.toContain(KEY)
    expect(rows[0].key_hash).toHaveLength(64)
  })

  it('adds a card and lists it with the card data', async () => {
    const item = await rpc<Json>(db, 'collection_add', [KEY, 'sv03.5-199', 'holo', 'NM', 1])
    expect(item.quantity).toBe(1)
    expect(item.card.name).toBe('Charizard ex')
    expect(item.card.set_name).toBe('151')
    const list = await rpc<Json[]>(db, 'collection_list', [KEY])
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe(item.id)
  })

  it('sums the quantity for the same card, version and condition', async () => {
    await rpc(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 1])
    const item = await rpc<Json>(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 2])
    expect(item.quantity).toBe(3)
    await rpc(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'SP', 1])
    expect(await rpc<Json[]>(db, 'collection_list', [KEY])).toHaveLength(2)
  })

  it('refuses versions that do not exist for the card', async () => {
    await expect(rpc(db, 'collection_add', [KEY, 'sv03.5-199', 'reverse', 'NM', 1])).rejects.toThrow(/versão não existe/)
  })

  it('refuses bad conditions and quantities', async () => {
    await expect(rpc(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'XX', 1])).rejects.toThrow(/Condição inválida/)
    await expect(rpc(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 10000])).rejects.toThrow(/Quantidade/)
    await expect(rpc(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 0])).rejects.toThrow(/Quantidade/)
  })

  it('changes the quantity and removes at zero', async () => {
    const item = await rpc<Json>(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 1])
    const updated = await rpc<Json>(db, 'collection_set_quantity', [KEY, item.id, 4])
    expect(updated.quantity).toBe(4)
    expect(await rpc(db, 'collection_set_quantity', [KEY, item.id, 0])).toBeNull()
    expect(await rpc<Json[]>(db, 'collection_list', [KEY])).toEqual([])
    await expect(rpc(db, 'collection_set_quantity', [KEY, item.id, 0])).rejects.toThrow(/não encontrado/)
  })

  it('never goes above 9999 copies', async () => {
    await rpc(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 9999])
    const item = await rpc<Json>(db, 'collection_add', [KEY, 'sv03.5-001', 'normal', 'NM', 5])
    expect(item.quantity).toBe(9999)
  })

  it('refuses everything with a wrong key', async () => {
    await expect(rpc(db, 'collection_list', ['errada'])).rejects.toThrow(/Chave inválida/)
    await expect(rpc(db, 'collection_add', ['errada', 'sv03.5-001', 'normal', 'NM', 1])).rejects.toThrow(/Chave inválida/)
  })

  it('keeps the tables closed to the public key', async () => {
    await expect(asAnon(db, 'select * from collection_items')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select * from app_access')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select new_access_key()')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, "select _require_access('x')")).rejects.toThrow(/permission denied/)
  })

  it('still lets the public key search the catalog', async () => {
    const rows = await asAnon<{ name: string }>(db, "select name from card_search where name_search ilike '%charizard ex%'")
    expect(rows.map((r) => r.name)).toEqual(['Charizard ex'])
    await expect(asAnon(db, "delete from cards")).rejects.toThrow(/permission denied/)
  })
})
