import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

type Flags = { id: string; has_normal: boolean; has_holo: boolean; has_reverse: boolean }
const flags = async (db: PGlite, id: string) =>
  (await db.query<Flags>('select id, has_normal, has_holo, has_reverse from cards where id = $1', [id])).rows[0]

describe('versions the catalog lacks (migration 0026)', () => {
  let db: PGlite
  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
  })

  it('adds the fixed versions on every write, and leaves the other cards alone', async () => {
    await db.exec(`insert into card_variant_fixes (card_id, variant) values ('sv03.5-199', 'reverse'), ('sv03.5-199', 'normal')`)
    await db.exec(`update cards set has_reverse = false where id = 'sv03.5-199'`) // like the weekly copy from TCGdex
    expect(await flags(db, 'sv03.5-199')).toMatchObject({ has_normal: true, has_holo: true, has_reverse: true })
    expect(await flags(db, 'sv03.5-001')).toMatchObject({ has_normal: true, has_holo: false, has_reverse: true })
    await db.exec(`update cards set has_holo = false where id = 'sv03.5-001'`)
    expect(await flags(db, 'sv03.5-001')).toMatchObject({ has_normal: true, has_holo: false, has_reverse: true })
  })

  it('keeps the fixes private', async () => {
    await expect(asAnon(db, 'select * from card_variant_fixes')).rejects.toThrow(/permission denied/)
  })
})
