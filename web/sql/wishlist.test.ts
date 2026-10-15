import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

type Wish = { card_id: string; variant: string; condition: string; target_cents: number | null; liga_cents: number | null; liga_condition: string | null; card: { name: string } }

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

describe('wishlist SQL (migration 0030)', () => {
  let db: PGlite
  let key: string
  const list = () => rpc<Wish[]>(db, 'wishlist_list', [key])

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('needs the key and keeps the table private', async () => {
    await expect(rpc(db, 'wishlist_list', ['wrong'])).rejects.toThrow(/Chave inválida/)
    await expect(rpc(db, 'wishlist_set', ['wrong', 'sv03.5-199', 'holo', 'NM', null])).rejects.toThrow(/Chave inválida/)
    await expect(asAnon(db, 'select * from wishlist_items')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, `select _wish_pick('a', 'normal', 'NM')`)).rejects.toThrow(/permission denied/)
  })

  it('adds a card, asks the Mac for its price and later shows the cheapest Liga offer in that condition or better', async () => {
    const added = await rpc<Wish>(db, 'wishlist_set', [key, 'sv03.5-199', 'holo', 'SP', null])
    expect(added).toMatchObject({ card_id: 'sv03.5-199', condition: 'SP', liga_cents: null, card: { name: 'Charizard ex' } })
    expect((await db.query('select card_id from price_requests')).rows).toEqual([{ card_id: 'sv03.5-199' }])

    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values
      ('sv03.5-199', 'holo', 'liga', 'min', 'NM', 9000, now()),
      ('sv03.5-199', 'holo', 'liga', 'min', 'SP', 8000, now()),
      ('sv03.5-199', 'holo', 'liga', 'min', 'MP', 5000, now()),   -- worse than wanted: never
      ('sv03.5-199', 'holo', 'liga', 'min', 'SP', 1000, now() - interval '7 days')`) // old collection
    // No "avisar abaixo de" yet: the first Liga price seen becomes it.
    expect(await list()).toEqual([expect.objectContaining({ liga_cents: 8000, liga_condition: 'SP', target_cents: 8000 })])
  })

  it('changes, takes out and puts back a wish', async () => {
    await rpc(db, 'wishlist_set', [key, 'sv03.5-001', 'normal', 'NM', 500])
    await rpc(db, 'wishlist_set', [key, 'sv03.5-001', 'normal', 'MP', 700])
    expect(await list()).toEqual([expect.objectContaining({ condition: 'MP', target_cents: 700 })])
    await rpc(db, 'wishlist_remove', [key, 'sv03.5-001', 'normal'])
    expect(await list()).toEqual([])
    await rpc(db, 'wishlist_set', [key, 'sv03.5-001', 'normal', 'NM', null])
    expect(await list()).toEqual([expect.objectContaining({ condition: 'NM', target_cents: null })])
  })
})
