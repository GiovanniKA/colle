import type { CollectionItem } from '../collection/types'
import type { CardResult } from '../search/types'
import { availableVariants, type Variant } from '../search/versionChips'
import { PRICE_CONDITIONS, type PriceCondition, type PriceKind, type PriceQuote, type PriceSource } from './types'

/**
 * The price that says "how much is it worth", per source, in order of preference:
 * Liga (lowest store price) → MYP (lowest store price) → manual → TCGplayer converted (last resort).
 */
export const VALUE_RULES: { source: PriceSource; kind: PriceKind }[] = [
  { source: 'liga', kind: 'min' },
  { source: 'mypcards', kind: 'min' },
  { source: 'manual', kind: 'market' },
  { source: 'tcgplayer', kind: 'market' },
]

export const SOURCE_LABELS: Record<PriceSource, string> = {
  liga: 'Liga',
  mypcards: 'MYP',
  manual: 'Manual',
  tcgplayer: 'TCGplayer convertido',
}

export const KIND_LABELS: Record<PriceKind, string> = { min: 'menor', avg: 'médio', max: 'maior', market: 'mercado' }

const rank = (condition: PriceCondition) => PRICE_CONDITIONS.indexOf(condition)

/** Per-condition Liga quotes of the card's latest collection (all versions), or [] if never collected. */
export function latestLigaByCondition(quotes: PriceQuote[], cardId: string): PriceQuote[] {
  const rows = quotes.filter((q) => q.card_id === cardId && q.source === 'liga' && q.kind === 'min' && q.condition)
  const batch = rows.reduce((latest, q) => (q.collected_at > latest ? q.collected_at : latest), '')
  return rows.filter((q) => q.collected_at === batch)
}

/**
 * Liga value of a copy (same rule as _liga_pick in SQL, owner's rule of 08/10): the lowest store
 * offer in the copy's own condition; with none, in the next WORSE condition that has one (NM → SP →
 * MP → HP → D), never a better one. From the card's latest collection. Never collected by condition:
 * the version summary (lowest of all offers). The quote says which condition it came from.
 */
export function ligaValue(quotes: PriceQuote[], cardId: string, variant: string, condition: PriceCondition | null): PriceQuote | null {
  if (condition) {
    const latest = latestLigaByCondition(quotes, cardId)
    if (latest.length) {
      return (
        latest
          .filter((q) => q.variant === variant && rank(q.condition!) >= rank(condition))
          .sort((a, b) => rank(a.condition!) - rank(b.condition!) || a.price_cents - b.price_cents)[0] ?? null
      )
    }
  }
  return quotes.find((q) => q.card_id === cardId && q.variant === variant && q.source === 'liga' && q.kind === 'min' && !q.condition) ?? null
}

/** ", preço de D" when the value came from a worse condition than the copy's (nothing sold in its own). */
export function conditionNote(quote: PriceQuote | null, condition: string | null): string {
  return quote?.condition && condition && quote.condition !== condition ? `, preço de ${quote.condition}` : ''
}

function valueOf(quotes: PriceQuote[], cardId: string, variant: string, condition: PriceCondition | null): PriceQuote | null {
  // MYP (kept in NM) and TCGplayer (market, good condition) only for NM copies: never a better
  // condition's price for a worse copy. The manual price counts always (same as _best_price in SQL).
  const goodCopy = !condition || rank(condition) <= rank('NM')
  for (const rule of VALUE_RULES) {
    if (!goodCopy && (rule.source === 'mypcards' || rule.source === 'tcgplayer')) continue
    const quote =
      rule.source === 'liga'
        ? ligaValue(quotes, cardId, variant, condition)
        : quotes.find((q) => q.card_id === cardId && q.variant === variant && q.source === rule.source && q.kind === rule.kind)
    if (quote) return quote
  }
  return null
}

/** Best available value of one collection line (per copy, by its condition), or null when there's no price yet. */
export function itemValue(item: CollectionItem, quotes: PriceQuote[]): PriceQuote | null {
  return valueOf(quotes, item.card_id, item.variant, item.condition)
}

/**
 * Totals per source, never mixed: each line counts in the source of its best value.
 * Converted prices are kept apart so the owner always knows what is Brazilian and what isn't.
 */
export function totalsBySource(items: CollectionItem[], quotes: PriceQuote[]) {
  const totals = new Map<PriceSource, { cents: number; copies: number }>()
  let unpriced = 0
  for (const item of items) {
    const value = itemValue(item, quotes)
    if (!value) {
      unpriced += item.quantity
      continue
    }
    const total = totals.get(value.source) ?? { cents: 0, copies: 0 }
    total.cents += value.price_cents * item.quantity
    total.copies += item.quantity
    totals.set(value.source, total)
  }
  return {
    bySource: VALUE_RULES.map((r) => r.source)
      .filter((source) => totals.has(source))
      .map((source) => ({ source, ...totals.get(source)! })),
    unpriced,
  }
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}



/** Market price (cents) for one card+variant, any condition, like _best_price(card, variant) in SQL. */
export function bestPriceCents(quotes: PriceQuote[], cardId: string, variant: string): number | null {
  return valueOf(quotes, cardId, variant, null)?.price_cents ?? null
}

/** Value of each version that exists for the card, for a copy in NM (the usual reference). */
export function versionPrices(quotes: PriceQuote[], card: CardResult): { variant: Variant; quote: PriceQuote | null }[] {
  return availableVariants(card).map((variant) => ({ variant, quote: valueOf(quotes, card.id, variant, 'NM') }))
}

/** The one value shown under a card in the search: the cheapest version, in NM. */
export function headlinePrice(quotes: PriceQuote[], card: CardResult): PriceQuote | null {
  return versionPrices(quotes, card)
    .map((v) => v.quote)
    .filter((q): q is PriceQuote => q !== null)
    .sort((a, b) => a.price_cents - b.price_cents)[0] ?? null
}

/** "R$ 12,34", or "≈ R$ 12,34" when it is a converted foreign price. */
export function shortPrice(quote: PriceQuote): string {
  return `${quote.source === 'tcgplayer' ? '≈ ' : ''}${formatBRL(quote.price_cents)}`
}
