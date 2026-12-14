import type { PGlite } from '@electric-sql/pglite'
import { SUPABASE_ROLES } from './roles.ts'

export const DEMO_KEY = 'teste'

// Set 151: [number, name, rarity, invented price in cents, foil only].
const CARDS: [string, string, string, number, boolean][] = [
  ['001', 'Bulbasaur', 'Common', 250, false], ['004', 'Charmander', 'Common', 400, false],
  ['006', 'Charizard ex', 'Double rare', 6900, true], ['007', 'Squirtle', 'Common', 300, false],
  ['009', 'Blastoise ex', 'Double rare', 2400, true], ['025', 'Pikachu', 'Common', 900, false],
  ['039', 'Jigglypuff', 'Common', 200, false], ['054', 'Psyduck', 'Common', 350, false],
  ['094', 'Gengar', 'Rare', 1200, false], ['133', 'Eevee', 'Common', 600, false],
  ['143', 'Snorlax', 'Uncommon', 450, false], ['150', 'Mewtwo', 'Rare', 1100, false],
  ['151', 'Mew ex', 'Double rare', 3800, true], ['166', 'Bulbasaur', 'Illustration rare', 14900, true],
  ['168', 'Charmander', 'Illustration rare', 21900, true], ['170', 'Squirtle', 'Illustration rare', 16900, true],
  ['173', 'Pikachu', 'Illustration rare', 25900, true], ['198', 'Venusaur ex', 'Special illustration rare', 38900, true],
  ['199', 'Charizard ex', 'Special illustration rare', 119900, true], ['200', 'Blastoise ex', 'Special illustration rare', 45900, true],
  ['201', 'Alakazam ex', 'Special illustration rare', 29900, true], ['202', 'Zapdos ex', 'Special illustration rare', 27900, true],
  ['205', 'Mew ex', 'Hyper rare', 8900, true],
]

// How much of today's price the card gained over the window (negative: it fell), and the cards
// that jumped since yesterday, so the price alert has something to show.
const GROWTH: Record<string, number> = { '199': 0.42, '173': 0.38, '006': 0.3, '166': 0.25, '151': -0.3 }
const SPIKE: Record<string, number> = { '170': 1.24, '173': 1.22, '151': 0.76 }
const HISTORY_DAYS = 120

const TODAY = `(now() at time zone 'America/Sao_Paulo')::date`

/** A number from -0.5 to 0.5, always the same for a card and a step. */
const noise = (step: string) => `((hashtext(p.card_id || ':' || (${step})) % 1000) / 2000.0)`

/**
 * One invented Liga collection per day, ending today. The daily wobble depends only on the calendar
 * day, so tomorrow shows the same past plus one new day.
 */
async function simulatePrices(db: PGlite) {
  await db.exec(`
    delete from price_quotes where source = 'liga';
    insert into price_quotes (card_id, variant, source, kind, condition, price_cents, collected_at)
    select p.card_id, p.variant, 'liga', 'min', c.condition,
      greatest(50, round(p.base_cents
        * (1 - p.growth * age / ${HISTORY_DAYS}.0)
        * (1 + 0.11 * (${noise('d.n / 9')} * (1 - d.n % 9 / 9.0) + ${noise('d.n / 9 + 1')} * (d.n % 9 / 9.0))
             + 0.025 * ${noise('d.n + 100000')})
        / case when age > 0 then p.spike else 1 end))::integer,
      now() - age * interval '1 day'
    from demo_prices p
    cross join generate_series(0, ${HISTORY_DAYS}) age
    cross join lateral (select (${TODAY} - date '2026-01-01') - age as n) d
    cross join (values (null), ('NM')) c (condition)`)
}

/** The wallet's daily line before today, from the purchases and sales and each day's price. */
async function simulateWallet(db: PGlite) {
  await db.exec(`
    delete from wallet_snapshots;
    insert into wallet_snapshots (profile_id, day, invested_cents, market_cents, realized_cents)
    with days as (select ${TODAY} - age as day from generate_series(1, ${HISTORY_DAYS}) age),
    moves as (
      select t.happened_on, l.card_id, l.role, l.quantity, l.unit_value_cents, coalesce(l.realized_pl_cents, 0) as pl
      from transaction_lines l join transactions t on t.id = l.transaction_id where t.profile_id = 1
    ),
    held as (
      select d.day, m.card_id,
        sum(case when m.role = 'sold' then -m.quantity else m.quantity end) as quantity,
        coalesce(max(m.unit_value_cents) filter (where m.role <> 'sold'), 0) as cost,
        sum(m.pl) as pl
      from days d join moves m on m.happened_on <= d.day
      group by d.day, m.card_id
    ),
    prices as (
      select card_id, (collected_at at time zone 'America/Sao_Paulo')::date as day, price_cents
      from price_quotes where condition = 'NM'
    )
    select 1, h.day, sum(h.quantity * h.cost), sum(h.quantity * q.price_cents), sum(h.pl)
    from held h join prices q using (card_id, day)
    group by h.day`)
  await db.query('select _wallet_take_snapshot(1::smallint)')
}

/** Run on every visit: prices and history always end today. */
export async function refreshDemo(db: PGlite) {
  await db.transaction(async (tx) => {
    const run = tx as unknown as PGlite // exec and query are all the two need
    await simulatePrices(run)
    await simulateWallet(run)
  })
}

const id = (number: string) => `sv03.5-${number}`

/** Creates the database from the real migrations and fills it with an invented collection. */
export async function buildDemo(db: PGlite, migrations: string[]) {
  await db.exec(SUPABASE_ROLES)
  for (const sql of migrations) await db.exec(sql)

  await db.exec('create table demo_prices (card_id text primary key, variant text, base_cents integer, growth real, spike real)')
  await db.exec(`insert into sets (id, name, series_name, release_date, card_count_official) values ('sv03.5', '151', 'Scarlet & Violet', '2023-09-22', 165)`)
  for (const [number, name, rarity, cents, foil] of CARDS) {
    await db.query(
      `insert into cards (id, set_id, local_id, number_key, number_sort, name, name_search, rarity, image_url, has_normal, has_holo, has_reverse)
       values ($1, 'sv03.5', $2, $3, $4, $5, lower($5), $6, $7, $8, $9, $8)`,
      [id(number), number, String(Number(number)), Number(number), name, rarity, `https://assets.tcgdex.net/en/sv/sv03.5/${number}`, !foil, foil],
    )
    await db.query('insert into demo_prices values ($1, $2, $3, $4, $5)',
      [id(number), foil ? 'holo' : 'normal', cents, GROWTH[number] ?? ((Number(number) % 7) - 1) / 14, SPIKE[number] ?? 1])
  }
  await simulatePrices(db)

  await db.query(`update profiles set key_hash = _key_hash($1), name = 'Demonstração' where id = 1`, [DEMO_KEY])
  const call = (fn: string, ...args: unknown[]) => db.query(`select ${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')})`, args)

  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
  const card = (number: string, quantity = 1) => {
    const foil = CARDS.find((c) => c[0] === number)![4]
    return { card_id: id(number), variant: foil ? 'holo' : 'normal', condition: 'NM', quantity }
  }
  const buy = (ago: number, place: string, cash: number, numbers: string[]) =>
    call('transaction_record_buy', DEMO_KEY, { happened_on: day(ago), place, freight_cents: 0, cash_cents: cash, split_method: 'proportional', acquired: numbers.map((n) => card(n)) })

  await buy(96, 'Loja do bairro', 90000, ['199', '006', '009'])
  await buy(64, 'Feira de cartas', 52000, ['173', '168', '166', '170'])
  await buy(37, 'Lote de um colega', 4000, ['001', '004', '007', '025', '039', '054', '133', '143'])
  await buy(16, 'Loja online', 9000, ['151', '094', '150'])
  await call('transaction_record_sell', DEMO_KEY, { happened_on: day(5), place: 'Encontro de colecionadores', freight_cents: 0, proceeds_cents: 3500, sold: [{ ...card('009'), value_cents: 3500 }] })

  await call('wishlist_set', DEMO_KEY, id('200'), 'holo', 'NM', 40000)
  await call('wishlist_set', DEMO_KEY, id('198'), 'holo', 'NM', 42000)

  await call('shop_set_settings', DEMO_KEY, 'Cartas repetidas e trocas. Dados de demonstração.', true)
  for (const number of ['006', '166', '025']) {
    const [item] = (await db.query<{ id: string }>('select id from collection_items where card_id = $1', [id(number)])).rows
    await call('shop_set_item', DEMO_KEY, 'card', item.id, 1, 'percent', null, 90)
  }

  await simulateWallet(db)
}
