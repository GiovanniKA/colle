import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

async function best(db: PGlite, card: string, variant: string, condition: string | null) {
  const [row] = (await db.query<{ p: number | null }>('select _best_price($1, $2, $3) as p', [card, variant, condition])).rows
  return row.p
}

describe('Liga collector SQL (migration 0007)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('keeps the new tables and helpers private', async () => {
    await expect(asAnon(db, 'select * from tracked_cards')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select * from price_requests')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, "select _best_price('sv03.5-001', 'normal', 'NM')")).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, "select _liga_value('sv03.5-001', 'normal', 'NM')")).rejects.toThrow(/permission denied/)
  })

  it('refuses an unknown condition', async () => {
    await expect(
      db.exec("insert into price_quotes (card_id, variant, source, kind, condition, price_cents) values ('sv03.5-001', 'normal', 'liga', 'min', 'XX', 1)"),
    ).rejects.toThrow(/check/)
  })

  describe('value of a copy', () => {
    beforeEach(async () => {
      // Latest collection (now) and an older one with a cheaper NM that must be ignored.
      await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values
        ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 50, now() - interval '7 days'),
        ('sv03.5-001', 'normal', 'liga', 'min', 'M', 900, now()),
        ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 300, now()),
        ('sv03.5-001', 'normal', 'liga', 'min', 'SP', 400, now()),
        ('sv03.5-001', 'normal', 'liga', 'min', 'D', 100, now()),
        ('sv03.5-001', 'normal', 'liga', 'min', null, 100, now()),
        ('sv03.5-001', 'reverse', 'liga', 'min', 'D', 80, now()),
        ('sv03.5-001', 'reverse', 'tcgplayer', 'market', null, 777, now())`)
    })

    it('is the lowest offer in the same condition, else in the next worse one, never a better one (migration 0027)', async () => {
      expect(await best(db, 'sv03.5-001', 'normal', 'NM')).toBe(300)
      expect(await best(db, 'sv03.5-001', 'normal', 'SP')).toBe(400) // its own condition, though NM is cheaper
      expect(await best(db, 'sv03.5-001', 'normal', 'MP')).toBe(100) // no MP nor HP: the D price
      expect(await best(db, 'sv03.5-001', 'normal', 'D')).toBe(100)
      const [pick] = (await db.query<{ condition: string }>("select (_liga_pick('sv03.5-001', 'normal', 'MP')).condition")).rows
      expect(pick.condition).toBe('D')
    })

    it('goes down to a worse condition before the next source', async () => {
      expect(await best(db, 'sv03.5-001', 'reverse', 'NM')).toBe(80) // only D sells: worse, so it counts
      expect(await best(db, 'sv03.5-001', 'reverse', 'D')).toBe(80)
      await db.exec("insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values ('sv03.5-001', 'holo', 'liga', 'min', 'NM', 5000, now())")
      await db.exec("update cards set has_holo = true where id = 'sv03.5-001'")
      expect(await best(db, 'sv03.5-001', 'holo', 'SP')).toBeNull() // only NM sells: better, never used
      // TCGplayer (and MYP) are good-condition prices: NM copies only (migration 0028)
      await db.exec("insert into price_quotes (card_id, variant, source, kind, price_cents) values ('sv03.5-001', 'holo', 'tcgplayer', 'market', 9000)")
      expect(await best(db, 'sv03.5-001', 'holo', 'SP')).toBeNull()
      await db.exec("update price_quotes set price_cents = 9000 where card_id = 'sv03.5-001' and variant = 'holo' and source = 'liga'")
      expect(await best(db, 'sv03.5-001', 'holo', 'NM')).toBe(9000)
    })

    it('uses the version summary when there is no per-condition collection', async () => {
      await db.exec("insert into price_quotes (card_id, variant, source, kind, price_cents) values ('sv03.5-199', 'holo', 'liga', 'min', 135000)")
      expect(await best(db, 'sv03.5-199', 'holo', 'NM')).toBe(135000)
    })

    it('keeps the two-argument version on the summary (buy split)', async () => {
      const [row] = (await db.query<{ p: number }>("select _best_price('sv03.5-001', 'normal') as p")).rows
      expect(row.p).toBe(100)
    })

    it('values the wallet by each copy condition', async () => {
      await db.exec(`insert into collection_items (card_id, variant, condition, quantity, cost_cents, cost_quantity) values
        ('sv03.5-001', 'normal', 'NM', 2, 500, 2),
        ('sv03.5-001', 'normal', 'D', 1, 0, 0),
        ('sv03.5-001', 'reverse', 'NM', 1, 0, 0)`)
      const summary = await rpc<{ market_cents: number; unrealized_cents: number; without_price: number }>(db, 'wallet_summary', [key])
      expect(summary.market_cents).toBe(2 * 300 + 100 + 80)
      expect(summary.unrealized_cents).toBe(2 * 300 - 500)
      expect(summary.without_price).toBe(0)
    })
  })

  it('lists the latest quote per condition too', async () => {
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 50, now() - interval '7 days'),
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 300, now()),
      ('sv03.5-001', 'normal', 'liga', 'min', 'SP', 400, now()),
      ('sv03.5-001', 'normal', 'liga', 'min', null, 100, now())`)
    const latest = await rpc<{ condition: string | null; price_cents: number }[]>(db, 'prices_latest', [key])
    expect(latest.map((q) => [q.condition, q.price_cents])).toEqual([['NM', 300], ['SP', 400], [null, 100]])
  })

  it('records price requests once per card and lists them', async () => {
    await rpc(db, 'price_request', [key, 'sv03.5-001'])
    await rpc(db, 'price_request', [key, 'sv03.5-199'])
    await rpc(db, 'price_request', [key, 'sv03.5-001'])
    expect(await rpc<string[]>(db, 'price_requests_pending', [key])).toEqual(['sv03.5-199', 'sv03.5-001'])
    await expect(rpc(db, 'price_request', [key, 'nope'])).rejects.toThrow(/não existe/)
    // Tried and not found on the Liga: not pending, and asking again within 7 days changes nothing.
    await db.exec("update price_requests set attempted_at = now() where card_id = 'sv03.5-199'")
    await rpc(db, 'price_request', [key, 'sv03.5-199'])
    expect(await rpc<string[]>(db, 'price_requests_pending', [key])).toEqual(['sv03.5-001'])
    await db.exec("update price_requests set attempted_at = now() - interval '8 days' where card_id = 'sv03.5-199'")
    await rpc(db, 'price_request', [key, 'sv03.5-199'])
    expect(await rpc<string[]>(db, 'price_requests_pending', [key])).toEqual(['sv03.5-001', 'sv03.5-199'])
    await expect(rpc(db, 'price_request', ['wrong', 'sv03.5-001'])).rejects.toThrow(/Chave inválida/)
  })
})
