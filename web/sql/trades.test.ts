import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

type Trade = { transaction_id: number; realized_pl_cents: number; fell_back_to_equal: boolean }

describe('trades with cards, sealed products and money both ways (migration 0035)', () => {
  let db: PGlite
  let key: string
  let etb: string // the owner's 151 ETB (EN), bought for R$ 400

  const trade = (payload: object) => rpc<Trade>(db, 'transaction_record_trade', [key, JSON.stringify(payload)])
  const card = async (id: string, variant: string, condition = 'NM') =>
    (await db.query<{ quantity: number; cost_cents: number; cost_quantity: number }>(
      `select quantity, cost_cents, cost_quantity from collection_items where card_id = '${id}' and variant = '${variant}' and condition = '${condition}'`,
    )).rows[0]
  const product = async (id: number, language: string) =>
    (await db.query<{ quantity: number; cost_cents: number; cost_quantity: number }>(
      `select quantity, cost_cents, cost_quantity from product_items where product_id = ${id} and language = '${language}'`,
    )).rows[0]

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    await db.exec(`insert into products (id, name, kind, group_id, set_name, price_cents) values
      (1, '151 Elite Trainer Box', 'ETB', 1, '151', 50000),
      (2, 'Surging Sparks Booster Box', 'Booster Box', 2, 'Surging Sparks', 90000)`)
    await db.exec(`insert into price_quotes (card_id, variant, source, kind, price_cents) values
      ('sv03.5-199', 'holo', 'liga', 'min', 30000), ('sv03.5-001', 'normal', 'liga', 'min', 1000)`)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
    etb = (await rpc<{ id: string }>(db, 'product_add', [key, 1, 'EN', 1, 40000])).id
  })

  it('sealed for sealed: the one given is sold at the agreed value, the one received costs that', async () => {
    const result = await trade({
      happened_on: '2026-10-17', place: 'Liga local',
      gave: [{ kind: 'product', item_id: etb, quantity: 1, value_cents: 55000 }],
      got: [{ kind: 'product', product_id: 2, language: 'PT', quantity: 1 }],
    })
    expect(result.realized_pl_cents).toBe(55000 - 40000)
    expect(await product(1, 'EN')).toBeUndefined()
    expect(await product(2, 'PT')).toMatchObject({ quantity: 1, cost_cents: 55000, cost_quantity: 1 })

    const wallet = await rpc<Record<string, number>>(db, 'wallet_summary', [key])
    expect(wallet.realized_cents).toBe(15000)
    expect(wallet.invested_cents).toBe(55000)
  })

  it('a card plus money received for a sealed product: the money lowers the cost of what came in', async () => {
    await rpc(db, 'collection_add', [key, 'sv03.5-199', 'holo', 'NM', 1])
    await db.exec(`update collection_items set cost_cents = 20000, cost_quantity = 1 where card_id = 'sv03.5-199'`)
    const result = await trade({
      happened_on: '2026-10-17',
      gave: [{ kind: 'card', card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, value_cents: 30000 }],
      got: [{ kind: 'product', product_id: 1, language: 'PT', quantity: 1 }],
      cash_received_cents: 5000,
    })
    expect(result.realized_pl_cents).toBe(10000) // sold the Charizard at R$ 300, it cost R$ 200
    expect(await card('sv03.5-199', 'holo')).toBeUndefined()
    expect(await product(1, 'PT')).toMatchObject({ cost_cents: 25000 }) // R$ 300 given − R$ 50 received
  })

  it('money paid, freight and a split by market value between a card and a sealed product', async () => {
    const result = await trade({
      happened_on: '2026-10-17',
      gave: [{ kind: 'product', item_id: etb, quantity: 1, value_cents: 50000 }],
      got: [
        { kind: 'card', card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 },
        { kind: 'product', product_id: 2, language: 'EN', quantity: 1 },
      ],
      cash_paid_cents: 65000, freight_cents: 5000,
    })
    // Total R$ 1.200 split by value: Charizard R$ 300 × ETB R$ 900 (converted price) → 1/4 and 3/4.
    expect(result.fell_back_to_equal).toBe(false)
    expect(await card('sv03.5-199', 'holo')).toMatchObject({ quantity: 1, cost_cents: 30000, cost_quantity: 1 })
    expect(await product(2, 'EN')).toMatchObject({ cost_cents: 90000 })
  })

  it('manual split must add up to the total', async () => {
    const payload = {
      happened_on: '2026-10-17', split_method: 'manual',
      gave: [{ kind: 'product', item_id: etb, quantity: 1, value_cents: 50000 }],
      got: [
        { kind: 'card', card_id: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 2, value_cents: 10000 },
        { kind: 'product', product_id: 2, language: 'EN', quantity: 1, value_cents: 30000 },
      ],
    }
    await expect(trade(payload)).rejects.toThrow(/não fecha/)
    payload.got[1].value_cents = 40000
    await trade(payload)
    expect(await card('sv03.5-001', 'normal')).toMatchObject({ quantity: 2, cost_cents: 10000 })
  })

  it('refuses what does not make sense, and changes nothing', async () => {
    const got = [{ kind: 'product', product_id: 2, language: 'EN', quantity: 1 }]
    await expect(trade({ happened_on: '2026-10-17', gave: [], got })).rejects.toThrow(/deu/)
    await expect(trade({ happened_on: '2026-10-17', gave: [{ kind: 'product', item_id: etb, quantity: 1, value_cents: 100 }], got: [] })).rejects.toThrow(/recebeu/)
    await expect(
      trade({ happened_on: '2026-10-17', gave: [{ kind: 'product', item_id: etb, quantity: 1, value_cents: 1000 }], got, cash_received_cents: 2000 }),
    ).rejects.toThrow(/maior/)
    await expect(trade({ happened_on: '2026-10-17', gave: [{ kind: 'product', item_id: etb, quantity: 2, value_cents: 1000 }], got })).rejects.toThrow(/1 unidade/)
    expect(await product(1, 'EN')).toMatchObject({ quantity: 1, cost_cents: 40000 })
    expect(await product(2, 'EN')).toBeUndefined()
  })

  it('the history shows the trade once, with its sealed products inside', async () => {
    await trade({
      happened_on: '2026-10-17',
      gave: [{ kind: 'product', item_id: etb, quantity: 1, value_cents: 55000 }],
      got: [{ kind: 'card', card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 }],
      cash_received_cents: 1000,
    })
    const [tx] = await rpc<{ is_trade: boolean; cash_received_cents: number; lines: { role: string }[]; products: { kind: string; product_name: string }[] }[]>(
      db, 'transactions_list', [key],
    )
    expect(tx).toMatchObject({ is_trade: true, cash_received_cents: 1000, lines: [{ role: 'acquired' }], products: [{ kind: 'sell', product_name: '151 Elite Trainer Box' }] })
    const sealed = await rpc<{ kind: string }[]>(db, 'product_movements_recent', [key])
    expect(sealed.map((m) => m.kind)).toEqual(['buy']) // the first purchase only; the traded one lives in the trade
  })

  it('needs the key', async () => {
    await expect(rpc(db, 'transaction_record_trade', ['errada', '{}'])).rejects.toThrow(/Chave inválida/)
  })
})
