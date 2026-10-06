import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

const prices = { '2': { p: '1350.00', m: '3275.31', g: '6250.00' } }

describe('prices everywhere SQL (migration 0008)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('keeps helpers and snapshots private', async () => {
    await expect(asAnon(db, 'select * from wallet_snapshots')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select _wallet_take_snapshot()')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select wallet_snapshot_after_collection()')).rejects.toThrow(/permission denied/)
    await expect(rpc(db, 'prices_for_cards', ['wrong', ['sv03.5-001']])).rejects.toThrow(/Chave inválida/)
  })

  it('gives the latest prices of only the asked cards', async () => {
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 50, now() - interval '7 days'),
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 300, now()),
      ('sv03.5-001', 'normal', 'tcgplayer', 'market', null, 250, now()),
      ('sv03.5-199', 'holo', 'liga', 'min', 'NM', 9999, now())`)
    const rows = await rpc<{ card_id: string; source: string; price_cents: number }[]>(db, 'prices_for_cards', [key, ['sv03.5-001']])
    expect(rows.map((r) => [r.card_id, r.source, r.price_cents])).toEqual([
      ['sv03.5-001', 'liga', 300],
      ['sv03.5-001', 'tcgplayer', 250],
    ])
    expect(await rpc(db, 'prices_for_cards', [key, []])).toEqual([])
  })

  it('compares names like the collector does', async () => {
    const key = async (name: string) => (await db.query<{ k: string }>('select _card_name_key($1) as k', [name])).rows[0].k
    expect(await key('Charizard ex (199/165)')).toBe('charizardex')
    expect(await key('Flabébé')).toBe('flabebe')
    expect(await key('Basic Metal Energy')).toBe(await key('Metal Energy (099/064)'))
    expect(await key('Pikachu (World Championships 2025) (#225/∞)')).toBe('pikachu')
  })

  describe('Liga favorite with the card name', () => {
    beforeEach(async () => {
      // A set numbered differently on the Liga: catalog 001 Charizard, Liga 004/30.
      await db.exec(`
        insert into sets (id, name) values ('30th-c', '30th Classic Collection');
        insert into cards (id, set_id, local_id, number_key, name, name_search, has_holo) values
          ('30th-c-001', '30th-c', '001', '1', 'Charizard', 'charizard', true),
          ('30th-c-004', '30th-c', '004', '4', 'Genesect EX', 'genesect ex', true);
        insert into liga_set_aliases values ('30th Celebration Classic Cards', '30th-c');`)
    })

    const capture = (number: string, name?: string) => ({
      set_name: '30th Celebration Classic Cards', number, url: 'u', prices, ...(name ? { name } : {}),
    })

    it('uses the name when the number points to another card', async () => {
      const result = await rpc<{ card_id: string }>(db, 'price_capture_liga', [key, capture('004', 'Charizard (004/30)')])
      expect(result.card_id).toBe('30th-c-001')
    })

    it('still matches by number and name when both agree', async () => {
      const result = await rpc<{ card_id: string }>(db, 'price_capture_liga', [key, { set_name: '151', number: '199', url: 'u', prices, name: 'Charizard ex (199/165)' }])
      expect(result.card_id).toBe('sv03.5-199')
    })

    it('keeps old favorites (no name) on the number', async () => {
      const result = await rpc<{ card_id: string }>(db, 'price_capture_liga', [key, capture('004')])
      expect(result.card_id).toBe('30th-c-004')
    })

    it('refuses when neither number nor name match', async () => {
      await expect(rpc(db, 'price_capture_liga', [key, capture('004', 'Mewtwo (009/30)')])).rejects.toThrow(/Não achei/)
    })
  })

  it('returns the price history of a card, oldest first', async () => {
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at) values
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 300, now()),
      ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 250, now() - interval '7 days'),
      ('sv03.5-001', 'normal', 'liga', 'avg', null, 999, now()),
      ('sv03.5-001', 'normal', 'tcgplayer', 'market', null, 280, now())`)
    const history = await rpc<{ source: string; price_cents: number }[]>(db, 'price_history', [key, 'sv03.5-001'])
    expect(history.map((h) => [h.source, h.price_cents])).toEqual([['liga', 250], ['liga', 300], ['tcgplayer', 280]])
  })

  it('takes one wallet snapshot per day and lists them', async () => {
    await db.exec(`
      insert into price_quotes (card_id, variant, source, kind, condition, price_cents) values ('sv03.5-001', 'normal', 'liga', 'min', 'NM', 300);
      insert into collection_items (card_id, variant, condition, quantity, cost_cents, cost_quantity) values ('sv03.5-001', 'normal', 'NM', 2, 400, 2);`)
    await rpc(db, 'wallet_history', [key])
    const history = await rpc<{ market_cents: number; invested_cents: number }[]>(db, 'wallet_history', [key])
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({ market_cents: 600, invested_cents: 400, realized_cents: 0 })
  })
})
