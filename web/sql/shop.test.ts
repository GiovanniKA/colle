import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

type Item = { id: string; kind: string; name: string; quantity: number; owned: number; liga_cents: number | null; final_cents: number | null }
type Shop = { description: string; show_liga: boolean; items: Item[]; link: { expires_at: string } | null }
type Snapshot = { description: string; priced_at: string; items: Record<string, unknown>[] }

describe('lojinha (migration 0022)', () => {
  let db: PGlite
  let key: string
  let charizard: string // collection item: 3 copies, Liga R$ 1.234,56 in NM
  let etb: string // sealed product item

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    await db.exec(`
      insert into price_quotes (card_id, variant, source, kind, condition, price_cents) values ('sv03.5-199', 'holo', 'liga', 'min', 'NM', 123456);
      insert into products (id, name, kind, group_id, set_name, price_cents) values (1, '151 Elite Trainer Box', 'ETB', 1, '151', 50000);
      insert into product_liga_prices (product_id, language, price_cents, url) values (1, 'PT', 60000, 'u')`)
    charizard = (await rpc<{ id: string }>(db, 'collection_add', [key, 'sv03.5-199', 'holo', 'NM', 3])).id
    await rpc(db, 'product_add', [key, 1, 'PT', 1, 40000, '2026-10-01', null])
    etb = (await rpc<{ id: string }[]>(db, 'product_collection_list', [key]))[0].id
  })

  it('puts items in the shop with fixed, % of the Liga or "a combinar" prices', async () => {
    const card = await rpc<Item>(db, 'shop_set_item', [key, 'card', charizard, 2, 'percent', null, 90])
    expect(card).toMatchObject({ kind: 'card', name: 'Charizard ex', quantity: 2, owned: 3, liga_cents: 123456, final_cents: 111100 })
    const sealed = await rpc<Item>(db, 'shop_set_item', [key, 'product', etb, 1, 'ask', null, null])
    expect(sealed).toMatchObject({ kind: 'product', liga_cents: 60000, final_cents: null })
    await rpc(db, 'shop_set_item', [key, 'card', charizard, 1, 'fixed', 99900, null])
    const shop = await rpc<Shop>(db, 'shop_get', [key])
    expect(shop.items.map((i) => [i.kind, i.quantity, i.final_cents])).toEqual([['card', 1, 99900], ['product', 1, null]])
    await expect(rpc(db, 'shop_set_item', [key, 'card', charizard, 4, 'ask', null, null])).rejects.toThrow(/você tem 3/)
    await rpc(db, 'shop_set_item', [key, 'card', charizard, 0, 'ask', null, null])
    expect((await rpc<Shop>(db, 'shop_get', [key])).items).toHaveLength(1)
    await expect(rpc(db, 'shop_get', ['errada'])).rejects.toThrow(/Chave inválida/)
  })

  it('publishes a frozen snapshot without costs, readable only with the code until it expires', async () => {
    await rpc(db, 'shop_set_settings', [key, 'Aceito troca e venda', true])
    await rpc(db, 'shop_set_item', [key, 'card', charizard, 2, 'percent', null, 90])
    await rpc(db, 'shop_set_item', [key, 'product', etb, 1, 'ask', null, null])
    const { token } = await rpc<{ token: string }>(db, 'shop_publish', [key, 3])
    expect(token).toMatch(/^[0-9a-f]{64}$/)

    const snap = await rpc<Snapshot>(db, 'shop_public', [token])
    expect(snap.description).toBe('Aceito troca e venda')
    expect(snap.items[0]).toMatchObject({ kind: 'card', name: 'Charizard ex', quantity: 2, price_cents: 111100, liga_cents: 123456 })
    expect(JSON.stringify(snap)).not.toMatch(/cost|40000|collection_item|product_item|"id"/)
    // What the page sorts by (0048): the set's release date and the card's place in it.
    expect(snap.items[0]).toMatchObject({ release_date: '2023-09-22' }) // number_sort too, when the catalog has it

    // the Liga moves: the link keeps the frozen price
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, condition, price_cents) values ('sv03.5-199', 'holo', 'liga', 'min', 'NM', 200000)`)
    expect((await rpc<Snapshot>(db, 'shop_public', [token])).items[0].price_cents).toBe(111100)

    // a new link stops the old one; turning it off stops the new one
    const second = (await rpc<{ token: string }>(db, 'shop_publish', [key, 1])).token
    await expect(rpc(db, 'shop_public', [token])).rejects.toThrow(/expirou/)
    expect((await rpc<Shop>(db, 'shop_get', [key])).link).not.toBeNull()
    await rpc(db, 'shop_unpublish', [key])
    await expect(rpc(db, 'shop_public', [second])).rejects.toThrow(/expirou/)
    expect((await rpc<Shop>(db, 'shop_get', [key])).link).toBeNull()
    await expect(rpc(db, 'shop_publish', [key, 30])).rejects.toThrow(/1, 3 ou 7/)
  })

  it('leaves the shop when the item leaves the collection', async () => {
    await rpc(db, 'shop_set_item', [key, 'card', charizard, 2, 'ask', null, null])
    await rpc(db, 'collection_set_quantity', [key, charizard, 1])
    expect((await rpc<Shop>(db, 'shop_get', [key])).items[0].quantity).toBe(1) // never more than owned
    await rpc(db, 'collection_set_quantity', [key, charizard, 0])
    expect((await rpc<Shop>(db, 'shop_get', [key])).items).toEqual([])
  })

  it('counts wrong codes in the same limit as wrong keys; the right code and key still enter (migration 0033)', async () => {
    const { token } = await rpc<{ token: string }>(db, 'shop_publish', [key, 3])
    for (let i = 0; i < 10; i++) await expect(rpc(db, 'shop_public', ['chute'])).rejects.toThrow(/expirou/)
    await expect(rpc(db, 'shop_public', ['chute'])).rejects.toThrow(/Muitas tentativas/)
    await expect(rpc(db, 'check_access', ['errada'])).rejects.toThrow(/Muitas tentativas/)
    expect(await rpc(db, 'check_access', [key])).toBe(true)
    expect(await rpc(db, 'shop_public', [token])).toHaveProperty('items')
  })

  it('keeps the shop tables private', async () => {
    await expect(asAnon(db, 'select * from shop_links')).rejects.toThrow(/permission denied/)
    await expect(asAnon(db, 'select * from shop_items')).rejects.toThrow(/permission denied/)
  })

  it('applies one % of the Liga to the shop, or puts the whole collection in at it (migration 0024)', async () => {
    await rpc(db, 'shop_set_item', [key, 'card', charizard, 1, 'fixed', 5000, null])
    let shop = await rpc<Shop>(db, 'shop_apply_percent', [key, 80, false])
    expect(shop.items.map((i) => [i.kind, i.quantity, i.final_cents])).toEqual([['card', 1, 98800]]) // 80% of R$ 1.234,56, whole reais
    shop = await rpc<Shop>(db, 'shop_apply_percent', [key, 50, true])
    expect(shop.items.map((i) => [i.kind, i.quantity, i.final_cents])).toEqual([['card', 3, 61700], ['product', 1, 30000]])
    await expect(rpc(db, 'shop_apply_percent', [key, 0, true])).rejects.toThrow(/Porcentagem/)
    await expect(rpc(db, 'shop_apply_percent', ['errada', 50, true])).rejects.toThrow(/Chave inválida/)
  })

  it('puts many items at once, with all copies, at a % of the Liga or "a combinar" (migration 0047)', async () => {
    let shop = await rpc<Shop>(db, 'shop_put_many', [key, [charizard], [etb], 90])
    const rows = (s: Shop) => s.items.map((i) => [i.kind, i.quantity, i.final_cents]).sort() // same instant: any order
    expect(rows(shop)).toEqual([['card', 3, 111100], ['product', 1, 54000]])
    shop = await rpc<Shop>(db, 'shop_put_many', [key, [charizard], [], null])
    expect(rows(shop)).toEqual([['card', 3, null], ['product', 1, 54000]])
    await expect(rpc(db, 'shop_put_many', [key, [charizard], [], 0])).rejects.toThrow(/Porcentagem/)
    // Another profile's items never go in, even by id.
    const other = (await db.query<{ key: string }>("select new_profile('Outro') as key")).rows[0].key
    expect((await rpc<Shop>(db, 'shop_put_many', [other, [charizard], [etb], 90])).items).toEqual([])
  })

  it('turns the link off only when there is one on (migration 0024)', async () => {
    await rpc(db, 'shop_unpublish', [key]) // nothing to turn off: fine
    const { token } = await rpc<{ token: string }>(db, 'shop_publish', [key, 1])
    await rpc(db, 'shop_unpublish', [key])
    await expect(rpc(db, 'shop_public', [token])).rejects.toThrow(/expirou/)
  })

  it('the shop name (0037) goes to the link, trimmed and limited', async () => {
    const shop = await rpc<{ title: string }>(db, 'shop_set_title', [key, '  Lojinha do Gio  '])
    expect(shop.title).toBe('Lojinha do Gio')
    await expect(rpc(db, 'shop_set_title', [key, 'x'.repeat(61)])).rejects.toThrow(/muito longo/)
    await expect(rpc(db, 'shop_set_title', ['errada', 'x'])).rejects.toThrow(/Chave inválida/)
    await rpc(db, 'shop_set_item', [key, 'card', charizard, 1, 'ask', null, null])
    const { token } = await rpc<{ token: string }>(db, 'shop_publish', [key, 1])
    expect(await rpc<{ title: string }>(db, 'shop_public', [token])).toMatchObject({ title: 'Lojinha do Gio' })
  })
})
