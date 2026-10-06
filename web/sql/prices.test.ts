import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

type Quote = { card_id: string; variant: string; source: string; kind: string; price_cents: number }

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

const charizardPage = {
  set_name: '151',
  number: '199',
  url: 'https://www.ligapokemon.com.br/?view=cards/card&ed=MEW&num=199',
  prices: { '0': { p: '2030.00', m: '2030.00', g: '2030.00' }, '2': { p: '1350.00', m: '3275.31', g: '6250.00' }, '47': { p: '1', m: '1', g: '1' } },
}

describe('prices SQL (migration 0005)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('saves min/avg/max of the versions the card has, skipping the others', async () => {
    const result = await rpc<{ card_id: string; saved: number }>(db, 'price_capture_liga', [key, charizardPage])
    // Charizard ex 199 only exists in Foil: the unmarked "0" listing and the unknown "47" are skipped.
    expect(result).toEqual({ card_id: 'sv03.5-199', name: 'Charizard ex', saved: 3, skipped: ['0', '47'] })
    const { rows } = await db.query<Quote>("select variant, kind, price_cents from price_quotes where variant = 'holo' order by kind")
    expect(rows).toEqual([
      { variant: 'holo', kind: 'avg', price_cents: 327531 },
      { variant: 'holo', kind: 'max', price_cents: 625000 },
      { variant: 'holo', kind: 'min', price_cents: 135000 },
    ])
  })

  it('saves Normal and Reverse of a common card, ignoring zero prices', async () => {
    const page = { ...charizardPage, number: '001', prices: { '0': { p: '2.40', m: '5.15', g: '19.99' }, '2': { p: '9', m: '9', g: '9' }, '3': { p: '0.00', m: '22.79', g: '39.99' } } }
    const result = await rpc<{ saved: number; skipped: string[] }>(db, 'price_capture_liga', [key, page])
    expect(result.saved).toBe(5)
    expect(result.skipped).toEqual(['2'])
  })

  it('refuses a payload without prices', async () => {
    await expect(rpc(db, 'price_capture_liga', [key, { ...charizardPage, prices: 'x' }])).rejects.toThrow(/formato inesperado/)
  })

  it('matches numbers with leading zeros', async () => {
    const result = await rpc<{ card_id: string }>(db, 'price_capture_liga', [key, { ...charizardPage, number: '001', prices: {} }])
    expect(result.card_id).toBe('sv03.5-001')
  })

  it('finds cards of sets the Liga names differently (aliases)', async () => {
    // The migration only inserts aliases for sets that exist, so add this one after seeding.
    await db.exec("insert into liga_set_aliases values ('Hidden Fates', 'sma')")
    const capture = (number: string) => ({ ...charizardPage, set_name: 'Hidden Fates', number, prices: {} })
    expect((await rpc<{ card_id: string }>(db, 'price_capture_liga', [key, capture('SV49')])).card_id).toBe('sma-SV49')
    expect((await rpc<{ card_id: string }>(db, 'price_capture_liga', [key, capture('1')])).card_id).toBe('sm115-1')
  })

  it('says when the card is not in the catalog', async () => {
    await expect(rpc(db, 'price_capture_liga', [key, { ...charizardPage, set_name: 'Base Set' }])).rejects.toThrow(/Não achei a carta Base Set #199/)
    // Same number in both Hidden Fates sets would be ambiguous: refuse instead of guessing.
    await db.exec("insert into cards (id, set_id, local_id, number_key, name, name_search) values ('sma-1', 'sma', '1', '1', 'X', 'x')")
    await db.exec("insert into liga_set_aliases values ('Hidden Fates', 'sma')")
    await expect(rpc(db, 'price_capture_liga', [key, { ...charizardPage, set_name: 'Hidden Fates', number: '1' }])).rejects.toThrow(/Não achei/)
  })

  it('lists only the latest quote of each kind', async () => {
    await rpc(db, 'price_capture_liga', [key, charizardPage])
    await db.exec("update price_quotes set collected_at = now() - interval '1 day'")
    await rpc(db, 'price_capture_liga', [key, { ...charizardPage, prices: { '2': { p: '1400.00', m: '3000.00', g: '6000.00' } } }])
    const latest = await rpc<Quote[]>(db, 'prices_latest', [key])
    const holoMin = latest.find((q) => q.variant === 'holo' && q.kind === 'min')
    expect(holoMin?.price_cents).toBe(140000)
    expect(latest.filter((q) => q.variant === 'holo')).toHaveLength(3)
    expect(latest.filter((q) => q.variant === 'normal')).toHaveLength(0)
  })

  it('keeps prices behind the personal key', async () => {
    await expect(asAnon(db, 'select * from price_quotes')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select * from liga_set_aliases')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, "select _liga_sets('151')")).rejects.toThrow(/permission denied/)
    await expect(rpc(db, 'prices_latest', ['errada'])).rejects.toThrow(/Chave inválida/)
    await expect(rpc(db, 'price_capture_liga', ['errada', charizardPage])).rejects.toThrow(/Chave inválida/)
  })
})
