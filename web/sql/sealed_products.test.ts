import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb } from './db.ts'

describe('sealed products SQL (migration 0010)', () => {
  let db: PGlite

  beforeEach(async () => {
    db = await migratedDb()
    await db.exec(`insert into products (id, name, kind, group_id, set_name, released_on, price_cents)
      values (644298, 'Mega Evolution Booster Box', 'Booster box', 24380, 'ME01: Mega Evolution', '2025-09-26', 125000)`)
  })

  it('is readable by everyone and writable by no one from the app', async () => {
    const rows = await asAnon<{ name: string }>(db, 'select name from products')
    expect(rows.map((r) => r.name)).toEqual(['Mega Evolution Booster Box'])
    await expect(asAnon(db, "update products set price_cents = 1")).rejects.toThrow(/permission denied/)
  })
})
