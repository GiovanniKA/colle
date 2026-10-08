import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { asAnon, migratedDb, seedCatalog } from './db.ts'

async function rpc<T>(db: PGlite, fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ')
  const [row] = await asAnon<{ result: T }>(db, `select ${fn}(${placeholders}) as result`, args)
  return row.result
}

/** Give the catalog cards some Liga market prices (min = the value used for "how much it's worth"). */
async function seedPrices(db: PGlite, prices: [string, string, number][]) {
  for (const [card_id, variant, cents] of prices) {
    await db.exec(
      `insert into price_quotes (card_id, variant, source, kind, price_cents) values ('${card_id}', '${variant}', 'liga', 'min', ${cents})`,
    )
  }
}

type Summary = {
  invested_cents: number
  market_cents: number
  realized_cents: number
  unrealized_cents: number
  without_price: number
  without_cost: number
  copies: number
  cards: number
}
type Item = { card_id: string; variant: string; condition: string; quantity: number; cost_cents: number; cost_quantity: number }

async function items(db: PGlite): Promise<Item[]> {
  return (await db.query<Item>('select card_id, variant, condition, quantity, cost_cents, cost_quantity from collection_items order by card_id')).rows
}

describe('movements SQL (migration 0006)', () => {
  let db: PGlite
  let key: string

  beforeEach(async () => {
    db = await migratedDb()
    await seedCatalog(db)
    key = (await db.query<{ key: string }>('select new_access_key() as key')).rows[0].key
  })

  describe('schema and _best_price', () => {
    it('adds cost columns defaulting to zero', async () => {
      const cols = (
        await db.query<{ column_name: string; column_default: string }>(
          "select column_name, column_default from information_schema.columns where table_name = 'collection_items' and column_name in ('cost_cents', 'cost_quantity')",
        )
      ).rows
      expect(cols.map((c) => c.column_name).sort()).toEqual(['cost_cents', 'cost_quantity'])
    })

    it('keeps the tables and _best_price private', async () => {
      await expect(asAnon(db, 'select * from transactions')).rejects.toThrow(/permission denied/)
      await expect(asAnon(db, 'select * from transaction_lines')).rejects.toThrow(/permission denied/)
      await expect(asAnon(db, "select _best_price('sv03.5-199', 'holo')")).rejects.toThrow(/permission denied/)
    })

    it('picks the price by source order, newest within a source', async () => {
      await db.exec(`insert into price_quotes (card_id, variant, source, kind, price_cents) values
        ('sv03.5-199', 'holo', 'tcgplayer', 'market', 50000),
        ('sv03.5-199', 'holo', 'liga', 'min', 100000),
        ('sv03.5-199', 'holo', 'liga', 'min', 135000)`)
      const [row] = (await db.query<{ p: number }>("select _best_price('sv03.5-199', 'holo') as p")).rows
      expect(row.p).toBe(135000)
      const [none] = (await db.query<{ p: number | null }>("select _best_price('sv03.5-001', 'normal') as p")).rows
      expect(none.p).toBeNull()
    })
  })

  describe('buy', () => {
    it('splits cash + freight across cards proportional to market value, remainder on the first line', async () => {
      await seedPrices(db, [
        ['sv03.5-199', 'holo', 30000],
        ['sv03.5-001', 'normal', 10000],
      ])
      const result = await rpc<{ fell_back_to_equal: boolean }>(db, 'transaction_record_buy', [
        key,
        {
          happened_on: '2026-10-06',
          place: 'Loja X',
          freight_cents: 2000,
          cash_cents: 38000,
          split_method: 'proportional',
          acquired: [
            { card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 },
            { card_id: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 1 },
          ],
        },
      ])
      expect(result.fell_back_to_equal).toBe(false)
      // total = 40000; weights 30000:10000 → 30000 and 10000.
      const list = await items(db)
      expect(list.find((i) => i.card_id === 'sv03.5-199')?.cost_cents).toBe(30000)
      expect(list.find((i) => i.card_id === 'sv03.5-001')?.cost_cents).toBe(10000)
    })

    it('divides equally and puts the rounding remainder on the first line', async () => {
      await rpc(db, 'transaction_record_buy', [
        key,
        {
          happened_on: '2026-10-06',
          cash_cents: 10000,
          split_method: 'equal',
          acquired: [
            { card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 },
            { card_id: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 1 },
            { card_id: 'sm115-1', variant: 'normal', condition: 'NM', quantity: 1 },
          ],
        },
      ])
      const list = await items(db)
      // 10000/3 = 3333 each, remainder 1 on the first → 3334 + 3333 + 3333.
      expect(list.find((i) => i.card_id === 'sv03.5-199')?.cost_cents).toBe(3334)
      expect(list.reduce((s, i) => s + i.cost_cents, 0)).toBe(10000)
    })

    it('falls back to equal when a card has no market price', async () => {
      await seedPrices(db, [['sv03.5-199', 'holo', 30000]])
      const result = await rpc<{ fell_back_to_equal: boolean }>(db, 'transaction_record_buy', [
        key,
        {
          happened_on: '2026-10-06',
          cash_cents: 10000,
          split_method: 'proportional',
          acquired: [
            { card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 },
            { card_id: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 1 },
          ],
        },
      ])
      expect(result.fell_back_to_equal).toBe(true)
      const list = await items(db)
      expect(list.find((i) => i.card_id === 'sv03.5-199')?.cost_cents).toBe(5000)
    })

    it('rejects a manual split that does not sum to the total', async () => {
      await expect(
        rpc(db, 'transaction_record_buy', [
          key,
          {
            happened_on: '2026-10-06',
            cash_cents: 10000,
            split_method: 'manual',
            acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, value_cents: 9000 }],
          },
        ]),
      ).rejects.toThrow(/não fecha/)
    })

    it('counts a trade-in as a sale that helps pay for the new cards', async () => {
      // Own 2 reverse Bulbasaur bought at 1000 total (avg 500).
      await rpc(db, 'transaction_record_buy', [
        key,
        { happened_on: '2026-10-01', cash_cents: 1000, split_method: 'equal', acquired: [{ card_id: 'sv03.5-001', variant: 'reverse', condition: 'NM', quantity: 2 }] },
      ])
      // Buy a Charizard paying 10000 cash + giving 1 Bulbasaur valued at 2000.
      await rpc(db, 'transaction_record_buy', [
        key,
        {
          happened_on: '2026-10-06',
          cash_cents: 10000,
          split_method: 'equal',
          acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 }],
          tradein: [{ card_id: 'sv03.5-001', variant: 'reverse', condition: 'NM', quantity: 1, value_cents: 2000 }],
        },
      ])
      const list = await items(db)
      // Charizard cost = cash 10000 + tradein 2000 = 12000.
      expect(list.find((i) => i.card_id === 'sv03.5-199')?.cost_cents).toBe(12000)
      // Bulbasaur: 1 left, cost halved to 500.
      const bulba = list.find((i) => i.card_id === 'sv03.5-001')
      expect(bulba?.quantity).toBe(1)
      expect(bulba?.cost_cents).toBe(500)
      // Tradein realized P/L = 2000 (value) − 500 (basis) = 1500.
      const [tl] = (await db.query<{ pl: number }>("select realized_pl_cents as pl from transaction_lines where role = 'tradein'")).rows
      expect(tl.pl).toBe(1500)
    })

    it('records a pure trade (no money): the card received costs what the card given was worth', async () => {
      await rpc(db, 'transaction_record_buy', [
        key,
        { happened_on: '2026-10-01', cash_cents: 1000, split_method: 'equal', acquired: [{ card_id: 'sv03.5-001', variant: 'reverse', condition: 'NM', quantity: 1 }] },
      ])
      await rpc(db, 'transaction_record_buy', [
        key,
        {
          happened_on: '2026-10-06',
          cash_cents: 0,
          split_method: 'equal',
          acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 }],
          tradein: [{ card_id: 'sv03.5-001', variant: 'reverse', condition: 'NM', quantity: 1, value_cents: 3000 }],
        },
      ])
      const list = await items(db)
      expect(list.find((i) => i.card_id === 'sv03.5-199')?.cost_cents).toBe(3000)
      expect(list.find((i) => i.card_id === 'sv03.5-001')).toBeUndefined()
      const [tl] = (await db.query<{ pl: number }>("select realized_pl_cents as pl from transaction_lines where role = 'tradein'")).rows
      expect(tl.pl).toBe(2000)
    })

    it('falls back to equal when a card has a zero-cent price (not just null)', async () => {
      await db.exec(`insert into price_quotes (card_id, variant, source, kind, price_cents) values
        ('sv03.5-199', 'holo', 'liga', 'min', 30000), ('sv03.5-001', 'reverse', 'liga', 'min', 0)`)
      const result = await rpc<{ fell_back_to_equal: boolean }>(db, 'transaction_record_buy', [
        key,
        { happened_on: '2026-10-06', cash_cents: 10000, split_method: 'proportional', acquired: [
          { card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 },
          { card_id: 'sv03.5-001', variant: 'reverse', condition: 'NM', quantity: 1 },
        ] },
      ])
      expect(result.fell_back_to_equal).toBe(true)
      expect((await items(db)).find((i) => i.card_id === 'sv03.5-001')?.cost_cents).toBe(5000)
    })

    it('refuses going past 9999 copies, writing nothing', async () => {
      await rpc(db, 'transaction_record_buy', [key, { happened_on: '2026-10-01', cash_cents: 100, split_method: 'equal', acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 9000 }] }])
      await expect(
        rpc(db, 'transaction_record_buy', [key, { happened_on: '2026-10-06', cash_cents: 100, split_method: 'equal', acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 2000 }] }]),
      ).rejects.toThrow(/9999/)
      expect((await items(db)).find((i) => i.card_id === 'sv03.5-199')?.quantity).toBe(9000)
    })

    it('refuses a version the card does not have, writing nothing', async () => {
      await expect(
        rpc(db, 'transaction_record_buy', [
          key,
          { happened_on: '2026-10-06', cash_cents: 1000, split_method: 'equal', acquired: [{ card_id: 'sv03.5-199', variant: 'reverse', condition: 'NM', quantity: 1 }] },
        ]),
      ).rejects.toThrow(/versão não existe/)
      expect(await items(db)).toEqual([])
      expect((await db.query('select * from transactions')).rows).toEqual([])
    })

    it('refuses a trade-in of cards not owned, writing nothing', async () => {
      await expect(
        rpc(db, 'transaction_record_buy', [
          key,
          {
            happened_on: '2026-10-06',
            cash_cents: 10000,
            split_method: 'equal',
            acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 }],
            tradein: [{ card_id: 'sv03.5-001', variant: 'reverse', condition: 'NM', quantity: 1, value_cents: 2000 }],
          },
        ]),
      ).rejects.toThrow(/não tem tantas/)
      expect(await items(db)).toEqual([])
      expect((await db.query('select * from transaction_lines')).rows).toEqual([])
    })
  })

  describe('sell', () => {
    beforeEach(async () => {
      await rpc(db, 'transaction_record_buy', [
        key,
        { happened_on: '2026-10-01', cash_cents: 3000, split_method: 'equal', acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 3 }] },
      ])
    })

    it('reduces the collection and records realized profit vs average cost', async () => {
      const r = await rpc<{ realized_pl_cents: number }>(db, 'transaction_record_sell', [
        key,
        { happened_on: '2026-10-06', proceeds_cents: 2500, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 2, value_cents: 2500 }] },
      ])
      // avg cost 1000/copy; basis 2000; proceeds 2500 → +500.
      expect(r.realized_pl_cents).toBe(500)
      const bal = (await items(db)).find((i) => i.card_id === 'sv03.5-199')
      expect(bal?.quantity).toBe(1)
      expect(bal?.cost_cents).toBe(1000)
    })

    it('subtracts freight from the proceeds', async () => {
      const r = await rpc<{ realized_pl_cents: number }>(db, 'transaction_record_sell', [
        key,
        { happened_on: '2026-10-06', proceeds_cents: 2500, freight_cents: 500, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, value_cents: 2500 }] },
      ])
      // net 2000; basis 1000 → +1000.
      expect(r.realized_pl_cents).toBe(1000)
    })

    it('does not invent profit when selling a copy with no known cost', async () => {
      // Add one cost-less copy via the plain collection path.
      await rpc(db, 'collection_add', [key, 'sv03.5-199', 'holo', 'NM', 1])
      // Now 4 copies, only 3 with cost (avg 1000). Sell all 4 for 8000.
      const r = await rpc<{ realized_pl_cents: number }>(db, 'transaction_record_sell', [
        key,
        { happened_on: '2026-10-06', proceeds_cents: 8000, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 4, value_cents: 8000 }] },
      ])
      // cost-known 3 copies: proceeds share 8000*3/4=6000; basis 3000 → +3000. The 4th (no cost) adds nothing.
      expect(r.realized_pl_cents).toBe(3000)
      expect((await items(db))).toEqual([])
    })

    it('refuses a sale whose freight is bigger than the proceeds', async () => {
      await expect(
        rpc(db, 'transaction_record_sell', [key, { happened_on: '2026-10-06', proceeds_cents: 500, freight_cents: 800, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, value_cents: 500 }] }]),
      ).rejects.toThrow(/frete .* não pode ser maior/)
      expect((await items(db)).find((i) => i.card_id === 'sv03.5-199')?.quantity).toBe(3)
    })

    it('refuses selling more than owned, writing nothing', async () => {
      await expect(
        rpc(db, 'transaction_record_sell', [
          key,
          { happened_on: '2026-10-06', proceeds_cents: 9999, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 9, value_cents: 9999 }] },
        ]),
      ).rejects.toThrow(/não tem tantas/)
      expect((await items(db)).find((i) => i.card_id === 'sv03.5-199')?.quantity).toBe(3)
      expect((await db.query("select * from transactions where kind = 'sell'")).rows).toEqual([])
    })
  })

  describe('wallet_summary and transactions_list', () => {
    it('reports invested, market, realized and unrealized, never mixing in no-cost copies', async () => {
      await seedPrices(db, [['sv03.5-199', 'holo', 2000]])
      await rpc(db, 'transaction_record_buy', [
        key,
        { happened_on: '2026-10-01', cash_cents: 3000, split_method: 'equal', acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 3 }] },
      ])
      await rpc(db, 'transaction_record_sell', [
        key,
        { happened_on: '2026-10-06', proceeds_cents: 1500, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, value_cents: 1500 }] },
      ])
      const s = await rpc<Summary>(db, 'wallet_summary', [key])
      // 2 left, avg 1000, market 2000 each.
      expect(s.invested_cents).toBe(2000)
      expect(s.market_cents).toBe(4000)
      expect(s.realized_cents).toBe(500) // 1500 − 1000
      expect(s.unrealized_cents).toBe(2000) // 2*2000 − 2000
      expect(s.without_price).toBe(0)
      expect(s.without_cost).toBe(0)
      expect(s.copies).toBe(2)
    })

    it('lists transactions newest first with their lines and card data', async () => {
      await rpc(db, 'transaction_record_buy', [
        key,
        { happened_on: '2026-10-01', cash_cents: 1000, split_method: 'equal', acquired: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1 }] },
      ])
      await rpc(db, 'transaction_record_sell', [
        key,
        { happened_on: '2026-10-06', proceeds_cents: 1500, sold: [{ card_id: 'sv03.5-199', variant: 'holo', condition: 'NM', quantity: 1, value_cents: 1500 }] },
      ])
      const list = await rpc<{ kind: string; lines: { card: { name: string }; role: string }[] }[]>(db, 'transactions_list', [key, 50, 0])
      expect(list.map((t) => t.kind)).toEqual(['sell', 'buy'])
      expect(list[0].lines[0].card.name).toBe('Charizard ex')
      expect(list[0].lines[0].role).toBe('sold')
    })

    it('keeps the wallet behind the personal key', async () => {
      await expect(rpc(db, 'wallet_summary', ['errada'])).rejects.toThrow(/Chave inválida/)
      await expect(rpc(db, 'transactions_list', ['errada', 50, 0])).rejects.toThrow(/Chave inválida/)
      await expect(rpc(db, 'transaction_record_buy', ['errada', { acquired: [] }])).rejects.toThrow(/Chave inválida/)
    })
  })
})
