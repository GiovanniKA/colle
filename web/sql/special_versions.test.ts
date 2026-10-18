import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

describe('special versions the Liga prices apart (migration 0036)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('a card can be owned as a Misprint, and a Misprint price can be saved', async () => {
    const item = await rpc<{ variant: string }>(db, 'collection_add', [key, 'sv03.5-001', 'misprint', 'NM', 1])
    expect(item.variant).toBe('misprint')
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents) values ('sv03.5-001', 'misprint', 'liga', 'min', 'NM', 25000)`)
    const wallet = await rpc<{ market_cents: number }>(db, 'wallet_summary', [key])
    expect(wallet.market_cents).toBe(25000)
  })

  it('still refuses made-up versions and plain versions the card does not have', async () => {
    await expect(rpc(db, 'collection_add', [key, 'sv03.5-001', 'golden', 'NM', 1])).rejects.toThrow(/não existe/)
    await expect(rpc(db, 'collection_add', [key, 'sv03.5-199', 'normal', 'NM', 1])).rejects.toThrow(/não existe/) // Charizard ex is Foil only
  })

  it('the search shows which special versions the Liga has for each card', async () => {
    await db.exec(`update cards set liga_extras = '{master_ball,poke_ball}' where id = 'sv03.5-001'`)
    const [row] = await asAnon<{ liga_extras: string[] }>(db, "select liga_extras from card_search where id = 'sv03.5-001'")
    expect(row.liga_extras).toEqual(['master_ball', 'poke_ball'])
  })
})
