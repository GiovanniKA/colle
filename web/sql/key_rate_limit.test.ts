import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb } from './db.ts'

let KEY = ''

describe('wrong-key rate limit (migration 0017)', () => {
  let db: PGlite

  beforeEach(async () => {
    db = await migratedDb()
    KEY = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  it('blocks wrong keys after 10 in a minute, but the right key still enters (migration 0033)', async () => {
    for (let i = 0; i < 10; i++) {
      const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', ['errada'])
      expect(row.ok).toBe(false)
    }
    await expect(asAnon(db, 'select check_access($1)', ['errada'])).rejects.toThrow('Muitas tentativas')
    const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', [KEY])
    expect(row.ok).toBe(true)
  })

  it('blocks wrong keys from everywhere after 200 in a minute, never the right key (migration 0033)', async () => {
    // As if 200 wrong keys came this minute from many places: this IP's own group is still empty.
    await db.exec(`select setval('key_fail_all', floor(extract(epoch from clock_timestamp()) / 60)::bigint * 1000 + 200)`)
    await expect(asAnon(db, 'select check_access($1)', ['errada'])).rejects.toThrow('Muitas tentativas')
    const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', [KEY])
    expect(row.ok).toBe(true)
  })

  it('counts wrong keys even when the call fails with "Chave inválida"', async () => {
    for (let i = 0; i < 10; i++) {
      await expect(asAnon(db, 'select collection_list($1)', ['errada'])).rejects.toThrow('Chave inválida')
    }
    await expect(asAnon(db, 'select collection_list($1)', ['errada'])).rejects.toThrow('Muitas tentativas')
    await asAnon(db, 'select collection_list($1)', [KEY]) // the right key still works
  })

  it('the right key alone never blocks', async () => {
    for (let i = 0; i < 15; i++) {
      const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', [KEY])
      expect(row.ok).toBe(true)
    }
  })

  it('keeps the counters private', async () => {
    await expect(asAnon(db, "select setval('key_fail_0', 1)")).rejects.toThrow()
  })

  it('every function that takes the key can write the counter (volatile)', async () => {
    const { rows } = await db.query<{ proname: string }>(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and 'p_key' = any(p.proargnames) and p.provolatile <> 'v' and p.proname <> '_key_hash'`)
    expect(rows.map((r) => r.proname)).toEqual([])
  })

  it('only the app key (anon) runs the functions: signed-in users of Supabase cannot (migration 0031)', async () => {
    const { rows } = await db.query<{ proname: string }>(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute')`)
    expect(rows.map((r) => r.proname)).toEqual([])
  })

  it('refuses read-only calls, where the counter could not be written (migration 0021)', async () => {
    await db.exec('begin read only; set local role anon')
    await expect(db.query('select check_access($1)', ['errada'])).rejects.toThrow('Pedido inválido')
    await db.exec('rollback')
  })

  it('counts by the address Cloudflare saw, not the one the caller wrote (migration 0021)', async () => {
    const as = (ip: string, spoof: string) =>
      db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify({ 'cf-connecting-ip': ip, 'x-forwarded-for': `${spoof}, ${ip}` })])
    for (let i = 0; i < 10; i++) {
      await as('200.1.1.1', `10.0.0.${i}`)
      await asAnon(db, 'select check_access($1)', ['errada'])
    }
    await as('200.1.1.1', '10.0.0.99')
    await expect(asAnon(db, 'select check_access($1)', ['errada'])).rejects.toThrow('Muitas tentativas')
    await as('189.62.46.87', '200.1.1.1') // the owner, elsewhere, is not locked out
    const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', [KEY])
    expect(row.ok).toBe(true)
  })
})
