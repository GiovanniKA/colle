import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

type Row = { id: string; variant: string; condition: string; quantity: number; cost_cents: number; cost_quantity: number }
const rows = (list: Row[]) => list.map((i) => [i.variant, i.condition, i.quantity, i.cost_cents, i.cost_quantity]).sort()

describe('editing a card of the collection (migration 0023)', () => {
  let db: PGlite
  let key: string
  let bulbasaur: string // 3 copies, normal NM, R$ 30,00 paid for the 3

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    bulbasaur = (await rpc<Row>(db, 'collection_add', [key, 'sv03.5-001', 'normal', 'NM', 3])).id
    await db.exec(`update collection_items set cost_cents = 3000, cost_quantity = 3 where id = '${bulbasaur}'`)
  })

  it('changes everything in place when nothing is there yet (same line)', async () => {
    const list = await rpc<Row[]>(db, 'collection_move', [key, bulbasaur, 3, 'reverse', 'SP'])
    expect(rows(list)).toEqual([['reverse', 'SP', 3, 3000, 3]])
    expect(list[0].id).toBe(bulbasaur)
  })

  it('moves some copies with their share of the cost', async () => {
    const list = await rpc<Row[]>(db, 'collection_move', [key, bulbasaur, 1, 'normal', 'SP'])
    expect(rows(list)).toEqual([['normal', 'NM', 2, 2000, 2], ['normal', 'SP', 1, 1000, 1]])
  })

  it('joins copies that already exist there, and the empty line goes', async () => {
    await rpc(db, 'collection_add', [key, 'sv03.5-001', 'normal', 'SP', 2]) // no cost
    const list = await rpc<Row[]>(db, 'collection_move', [key, bulbasaur, 3, 'normal', 'SP'])
    expect(rows(list)).toEqual([['normal', 'SP', 5, 3000, 3]])
  })

  it('refuses what cannot be', async () => {
    await expect(rpc(db, 'collection_move', [key, bulbasaur, 4, 'normal', 'SP'])).rejects.toThrow(/você tem 3/)
    await expect(rpc(db, 'collection_move', [key, bulbasaur, 1, 'holo', 'NM'])).rejects.toThrow(/versão não existe/)
    await expect(rpc(db, 'collection_move', [key, bulbasaur, 1, 'normal', 'XX'])).rejects.toThrow(/Condição/)
    await expect(rpc(db, 'collection_move', ['errada', bulbasaur, 1, 'normal', 'SP'])).rejects.toThrow(/Chave inválida/)
  })
})
