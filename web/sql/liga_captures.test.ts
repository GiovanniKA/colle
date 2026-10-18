import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb } from './db.ts'

const CARD = 'https://www.ligapokemon.com.br/?view=cards/card&card=Charizard%20ex%20(199/165)&ed=MEW&num=199'

describe('Liga pages saved by the browser extension (migration 0038)', () => {
  let db: PGlite
  let key = ''

  beforeEach(async () => {
    db = await migratedDb()
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('saves a page with the key, never without it', async () => {
    const [row] = await asAnon<{ id: number }>(db, 'select liga_capture_save($1, $2, $3, $4) as id', [key, CARD, 'card', 'var cards_stock = [];\n'])
    expect(row.id).toBeGreaterThan(0)
    await expect(asAnon(db, 'select liga_capture_save($1, $2, $3, $4)', ['errada', CARD, 'card', 'x'])).rejects.toThrow('Chave inválida')
    const { rows } = await db.query<{ kind: string; processed_at: string | null }>('select kind, processed_at from liga_captures')
    expect(rows).toEqual([{ kind: 'card', processed_at: null }])
  })

  it('only takes Liga addresses, known kinds and pages of reasonable size', async () => {
    const save = (url: string, kind: string, payload: string) => asAnon(db, 'select liga_capture_save($1, $2, $3, $4)', [key, url, kind, payload])
    await expect(save('https://evil.example/?x', 'card', 'x')).rejects.toThrow('formato inesperado')
    await expect(save(CARD, 'qualquer', 'x')).rejects.toThrow('formato inesperado')
    await expect(save(CARD, 'card', 'x'.repeat(3_000_001))).rejects.toThrow('formato inesperado')
  })

  it('the app key cannot read the pages or the queue directly', async () => {
    await expect(asAnon(db, 'select * from liga_captures')).rejects.toThrow()
    await expect(asAnon(db, 'select * from liga_queue')).rejects.toThrow()
  })

  it('lists the queue for the extension, leaving out pages saved after the queue was made', async () => {
    await db.exec(`insert into liga_queue (url, kind, rank, updated_at) values
      ('${CARD}', 'card', 2, now() - interval '1 hour'),
      ('https://www.ligapokemon.com.br/?view=cards/search&card=edid%3D411%20ed%3DMEW', 'set', 1, now() - interval '1 hour')`)
    let [row] = await asAnon<{ q: { url: string; kind?: string }[] }>(db, 'select liga_queue_list($1) as q', [key])
    expect(row.q.map((x) => x.kind)).toEqual(['set', 'card'])
    expect(row.q.map((x) => (x as { rank?: number }).rank)).toEqual([1, 2]) // the extension groups by it (0040)
    await asAnon(db, 'select liga_capture_save($1, $2, $3, $4)', [key, CARD, 'card', 'x'])
    ;[row] = await asAnon<{ q: { url: string; kind?: string }[] }>(db, 'select liga_queue_list($1) as q', [key])
    expect(row.q.map((x) => x.url)).not.toContain(CARD)
    await expect(asAnon(db, 'select liga_queue_list($1)', ['errada'])).rejects.toThrow('Chave inválida')
  })
})

describe('key only for the extension (migration 0039)', () => {
  it('saves pages and reads the queue, but opens nothing else', async () => {
    const db = await migratedDb()
    await db.query('select new_access_key()')
    const ext = (await db.query<{ key: string }>('select new_extension_key() as key')).rows[0].key
    await asAnon(db, 'select liga_capture_save($1, $2, $3, $4)', [ext, CARD, 'card', 'x'])
    await asAnon(db, 'select liga_queue_list($1)', [ext])
    await expect(asAnon(db, 'select collection_list($1)', [ext])).rejects.toThrow('Chave inválida')
    await expect(asAnon(db, 'select new_extension_key()')).rejects.toThrow()
  })
})
