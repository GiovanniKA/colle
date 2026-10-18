import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

describe('profiles, step 1 (migration 0041)', () => {
  let db: PGlite
  let key = ''

  beforeEach(async () => {
    db = await migratedDb()
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  const profileOf = async (k: string) => {
    await db.exec('begin')
    try {
      await db.query('select _require_access($1)', [k])
      return (await db.query<{ p: number }>('select _profile() as p')).rows[0].p
    } finally {
      await db.exec('rollback')
    }
  }

  it("today's key is profile 1, and a new profile gets its own key", async () => {
    expect(await profileOf(key)).toBe(1)
    const other = (await db.query<{ key: string }>("select new_profile('Revenda') as key")).rows[0].key
    expect(other).not.toBe(key)
    expect(await profileOf(other)).toBe(2)
    const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', [other])
    expect(row.ok).toBe(true)
  })

  it('nothing runs without a checked key, and the app cannot make profiles', async () => {
    await expect(db.query('select _profile()')).rejects.toThrow('Perfil não definido')
    await expect(asAnon(db, "select new_profile('x')")).rejects.toThrow()
    await expect(asAnon(db, 'select * from profiles')).rejects.toThrow()
  })

  it("today's data stays in profile 1", async () => {
    await seedCatalog(db)
    await asAnon(db, 'select collection_add($1, $2, $3, $4, $5)', [key, 'sv03.5-001', 'normal', 'NM', 1])
    const { rows } = await db.query<{ profile_id: number }>('select profile_id from collection_items')
    expect(rows).toEqual([{ profile_id: 1 }])
  })

  it('a new key for profile 1 replaces the old one there', async () => {
    const fresh = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    expect(await profileOf(fresh)).toBe(1)
    const [row] = await asAnon<{ ok: boolean }>(db, 'select check_access($1) as ok', [key])
    expect(row.ok).toBe(false)
  })
})

describe('profiles, step 2: collection and wishlist (migration 0042)', () => {
  it('each key sees and changes only its own collection and wishlist', async () => {
    const db = await migratedDb()
    await seedCatalog(db)
    const one = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    const two = (await db.query<{ key: string }>("select new_profile('Revenda') as key")).rows[0].key
    const add = (k: string, qty: number) =>
      asAnon<{ j: { id: string } }>(db, 'select collection_add($1, $2, $3, $4, $5) as j', [k, 'sv03.5-001', 'normal', 'NM', qty])
    const [mine] = await add(one, 3)
    await add(two, 1) // the same card can be in both
    const list = async (k: string) =>
      (await asAnon<{ j: { id: string; quantity: number }[] }>(db, 'select collection_list($1) as j', [k]))[0].j
    expect((await list(one)).map((i) => i.quantity)).toEqual([3])
    expect((await list(two)).map((i) => i.quantity)).toEqual([1])
    // Profile 2 cannot touch profile 1's copy, even knowing its id.
    await expect(asAnon(db, 'select collection_set_quantity($1, $2, $3)', [two, mine.j.id, 0])).rejects.toThrow('Item não encontrado')
    await expect(asAnon(db, 'select collection_move($1, $2, $3, $4, $5)', [two, mine.j.id, 1, 'reverse', 'NM'])).rejects.toThrow('Item não encontrado')
    expect((await list(one)).map((i) => i.quantity)).toEqual([3])

    await asAnon(db, 'select wishlist_set($1, $2, $3, $4, $5)', [two, 'sv03.5-199', 'holo', 'NM', 100])
    const wishes = async (k: string) => (await asAnon<{ j: unknown[] }>(db, 'select wishlist_list($1) as j', [k]))[0].j
    expect(await wishes(one)).toEqual([])
    expect(await wishes(two)).toHaveLength(1)
    await asAnon(db, 'select wishlist_remove($1, $2, $3)', [one, 'sv03.5-199', 'holo']) // not its wish: nothing happens
    expect(await wishes(two)).toHaveLength(1)
  })
})

describe('profiles, step 3: movements, wallet and sealed (migration 0043)', () => {
  it("a purchase in one profile never shows in the other's wallet, list or sealed", async () => {
    const db = await migratedDb()
    await seedCatalog(db)
    await db.exec(`insert into products (id, name, kind, group_id, set_name) values (1, 'Caixa', 'ETB', 1, '151')`)
    const one = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    const two = (await db.query<{ key: string }>("select new_profile('Revenda') as key")).rows[0].key
    await asAnon(db, 'select transaction_record_buy($1, $2)', [two, {
      happened_on: '2026-10-17', place: 'Loja', cash_cents: 5000, split_method: 'equal',
      acquired: [{ card_id: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 2 }],
    }])
    await asAnon(db, 'select product_add($1, $2, $3, $4, $5)', [two, 1, 'EN', 1, 30000])
    const summary = async (k: string) => (await asAnon<{ j: { invested_cents: number; copies: number; sealed: number } }>(db, 'select wallet_summary($1) as j', [k]))[0].j
    expect(await summary(two)).toMatchObject({ invested_cents: 35000, copies: 2, sealed: 1 })
    expect(await summary(one)).toMatchObject({ invested_cents: 0, copies: 0, sealed: 0 })
    const txs = async (k: string) => (await asAnon<{ j: unknown[] }>(db, 'select transactions_list($1) as j', [k]))[0].j
    expect(await txs(one)).toEqual([])
    expect(await txs(two)).toHaveLength(1)
    const sealed = async (k: string) => (await asAnon<{ j: { id: string }[] }>(db, 'select product_collection_list($1) as j', [k]))[0].j
    expect(await sealed(one)).toEqual([])
    const [box] = await sealed(two)
    await expect(asAnon(db, 'select product_sell($1, $2, $3, $4)', [one, box.id, 1, 100])).rejects.toThrow('Item não encontrado')
    // The daily wallet photo is one per profile.
    await db.query('select wallet_snapshot_after_collection()')
    const { rows } = await db.query<{ profile_id: number; invested_cents: number }>('select profile_id, invested_cents::int from wallet_snapshots order by 1')
    expect(rows).toEqual([{ profile_id: 1, invested_cents: 0 }, { profile_id: 2, invested_cents: 35000 }])
    const history = async (k: string) => (await asAnon<{ j: { invested_cents: number }[] }>(db, 'select wallet_history($1) as j', [k]))[0].j
    expect((await history(one)).map((d) => Number(d.invested_cents))).toEqual([0])
  })
})

describe('profiles, step 4: one shop per profile (migration 0044)', () => {
  it('each profile has its own shop, title and link, and a link shows only its items', async () => {
    const db = await migratedDb()
    await seedCatalog(db)
    const one = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    const two = (await db.query<{ key: string }>("select new_profile('Compras e Vendas') as key")).rows[0].key
    const add = async (k: string, card: string, variant: string) =>
      (await asAnon<{ j: { id: string } }>(db, 'select collection_add($1, $2, $3, $4, $5) as j', [k, card, variant, 'NM', 1]))[0].j.id
    const mine = await add(one, 'sv03.5-001', 'normal')
    const theirs = await add(two, 'sv03.5-199', 'holo')
    await asAnon(db, 'select shop_set_item($1, $2, $3, $4, $5, $6, $7)', [one, 'card', mine, 1, 'fixed', 500, null])
    await asAnon(db, 'select shop_set_item($1, $2, $3, $4, $5, $6, $7)', [two, 'card', theirs, 1, 'fixed', 90000, null])
    await expect(asAnon(db, 'select shop_set_item($1, $2, $3, $4, $5, $6, $7)', [two, 'card', mine, 1, 'fixed', 1, null]))
      .rejects.toThrow('não encontrado')
    await asAnon(db, 'select shop_set_title($1, $2)', [one, 'Lojinha do Gio'])
    await asAnon(db, 'select shop_set_title($1, $2)', [two, 'Compras e Vendas'])
    const shop = async (k: string) => (await asAnon<{ j: { title: string; items: { card_id: string }[] } }>(db, 'select shop_get($1) as j', [k]))[0].j
    expect(await shop(one)).toMatchObject({ title: 'Lojinha do Gio', items: [{ card_id: 'sv03.5-001' }] })
    expect(await shop(two)).toMatchObject({ title: 'Compras e Vendas', items: [{ card_id: 'sv03.5-199' }] })
    await asAnon(db, 'select shop_apply_percent($1, $2, $3)', [one, 90, true]) // touches only profile 1
    expect((await shop(two)).items).toHaveLength(1)
    const link = async (k: string) => (await asAnon<{ j: { token: string } }>(db, 'select shop_publish($1, $2) as j', [k, 1]))[0].j.token
    const a = await link(one)
    const b = await link(two) // both links live at once
    const page = async (t: string) => (await asAnon<{ j: { title: string; items: { name: string }[] } }>(db, 'select shop_public($1) as j', [t]))[0].j
    expect(await page(a)).toMatchObject({ title: 'Lojinha do Gio', items: [{ name: 'Bulbasaur' }] })
    expect(await page(b)).toMatchObject({ title: 'Compras e Vendas', items: [{ name: 'Charizard ex' }] })
    await asAnon(db, 'select shop_unpublish($1)', [two])
    await expect(page(b)).rejects.toThrow('expirou')
    expect((await page(a)).items).toHaveLength(1)
  })
})

describe('profiles, step 5: the app shows the profile name (migration 0045)', () => {
  it('each key gets its own profile name, never the key, and a wrong key gets nothing', async () => {
    const db = await migratedDb()
    const one = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    const two = (await db.query<{ key: string }>("select new_profile('Compras e Vendas') as key")).rows[0].key
    const get = async (k: string) => (await asAnon<{ j: unknown }>(db, 'select profile_get($1) as j', [k]))[0].j
    expect(await get(one)).toEqual({ id: 1, name: 'Pessoal' })
    expect(await get(two)).toEqual({ id: 2, name: 'Compras e Vendas' })
    await expect(get('errada')).rejects.toThrow('Chave inválida')
  })
})

describe('collection lots (migration 0046)', () => {
  it('each line says which purchase it came from, only within its own profile', async () => {
    const db = await migratedDb()
    await seedCatalog(db)
    const one = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    const two = (await db.query<{ key: string }>("select new_profile('Compras e Vendas') as key")).rows[0].key
    const buy = (k: string, day: string, note: string) =>
      asAnon(db, 'select transaction_record_buy($1, $2)', [k, {
        happened_on: day, note, cash_cents: 1000, split_method: 'equal',
        acquired: [{ card_id: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 1 }],
      }])
    await buy(two, '2026-10-01', 'Lote 1')
    await buy(two, '2026-10-18', 'Lote 2')
    await buy(one, '2026-10-20', 'Do outro perfil')
    await asAnon(db, 'select collection_add($1, $2, $3, $4, $5)', [two, 'sv03.5-199', 'holo', 'NM', 1]) // "Já tenho": no purchase
    type Line = { card_id: string; cost_cents: number; cost_quantity: number; lot: { note: string; happened_on: string } | null }
    const [row] = await asAnon<{ j: Line[] }>(db, 'select collection_list($1) as j', [two])
    const byCard = Object.fromEntries(row.j.map((i) => [i.card_id, i]))
    expect(byCard['sv03.5-001']).toMatchObject({ cost_cents: 2000, cost_quantity: 2, lot: { note: 'Lote 2', happened_on: '2026-10-18' } })
    expect(byCard['sv03.5-199'].lot).toBeNull()
  })
})

describe('profiles: guard for new functions', () => {
  it('every function with the key that touches owner data filters by profile', async () => {
    const db = await migratedDb()
    const { rows } = await db.query<{ proname: string }>(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prokind = 'f' and 'p_key' = any(p.proargnames)
        and pg_get_functiondef(p.oid) ~ '(collection_items|product_items|product_movements|\\mtransactions\\M|wallet_snapshots|wishlist_items|shop_items|shop_links|shop_settings)'
        and pg_get_functiondef(p.oid) !~ '_profile\\(\\)'
      order by 1`)
    // Purchases, sales and trades only write: new rows get the profile by default (0043), and the
    // copies they take come from _sell_copies/_add_copies, which filter by profile.
    expect(rows.map((r) => r.proname)).toEqual(['transaction_record_buy', 'transaction_record_sell', 'transaction_record_trade'])
  })
})
