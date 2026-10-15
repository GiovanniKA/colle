import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

type Move = { card_id: string; condition: string; liga_condition: string; now_cents: number; before_cents: number }

describe('price moves SQL (migration 0029)', () => {
  let db: PGlite
  let key: string
  const moves = async (k = key) => (await asAnon<{ r: Move[] }>(db, 'select price_moves($1) as r', [k]))[0].r

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    await db.exec(`insert into collection_items (card_id, variant, condition, quantity) values
      ('sv03.5-001', 'normal', 'NM', 1), ('sv03.5-199', 'holo', 'SP', 2), ('sm115-1', 'normal', 'NM', 1)`)
  })

  it('needs the key and keeps the helper private', async () => {
    await expect(moves('wrong')).rejects.toThrow(/Chave inválida/)
    await expect(asAnon(db, `select _liga_pick_at('a', 'normal', 'NM', now())`)).rejects.toThrow(/permission denied/)
  })

  it('compares the latest Liga value with the one of a collection at least a day older, in the same condition', async () => {
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 1000, now() - interval '7 days'),
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 1500, now() - interval '2 hours'), -- an app request, too recent: skipped
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 2000, now()),
      ('sv03.5-001', 'normal', 'liga', 'min', 'M', 100, now()), -- better than the copy: never used
      ('sv03.5-199', 'holo', 'liga', 'min', 'MP', 30000, now() - interval '7 days'),
      ('sv03.5-199', 'holo', 'liga', 'min', 'SP', 50000, now()), -- SP had no offer before: not comparable
      ('sm115-1', 'normal', 'liga', 'min', 'NM', 700, now())     -- only one collection`)
    expect(await moves()).toEqual([
      expect.objectContaining({ card_id: 'sv03.5-001', condition: 'NM', liga_condition: 'NM', now_cents: 2000, before_cents: 1000 }),
    ])
  })
})
