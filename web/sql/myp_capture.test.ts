import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

describe('MYP favorite SQL (migration 0009)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('saves one MYP price per version the card has, and needs the key', async () => {
    const save = (k: string, prices: object) =>
      asAnon<{ r: { saved: number } }>(db, 'select price_capture_myp($1, $2, $3, $4) as r', [k, 'sv03.5-199', 'https://mypcards.com/x', prices])
    await expect(save('wrong', { holo: 100 })).rejects.toThrow(/Chave inválida/)
    const [{ r }] = await save(key, { holo: 240000, normal: 5, reverse: 'x' })
    expect(r.saved).toBe(1) // Charizard ex 199 only has Foil; "x" is not a price
    const rows = await db.query<{ variant: string; source: string; condition: string | null; price_cents: number }>(
      "select variant, source, condition, price_cents from price_quotes where source = 'mypcards'",
    )
    expect(rows.rows).toEqual([{ variant: 'holo', source: 'mypcards', condition: null, price_cents: 240000 }])
  })
})
