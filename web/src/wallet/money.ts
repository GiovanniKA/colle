import type { Variant } from '../search/versionChips'
import { formatBRL } from '../prices/valuation'

export type SplitMethod = 'proportional' | 'equal' | 'manual'

export type AcquiredLine = { cardId: string; variant: Variant; quantity: number; valueCents?: number }

/**
 * Splits `totalCents` across `lines`, mirroring the SQL so the live preview matches:
 * proportional to market value (falls back to equal if any card has no price), equal, or the
 * manual per-line values. The rounding remainder goes to the first line so the sum is exact.
 */
export function allocate(
  totalCents: number,
  lines: AcquiredLine[],
  method: SplitMethod,
  priceOf: (line: AcquiredLine) => number | null,
): { perLine: number[]; fellBackToEqual: boolean } {
  if (method === 'manual') {
    return { perLine: lines.map((l) => l.valueCents ?? 0), fellBackToEqual: false }
  }
  let fellBackToEqual = false
  let weights: number[]
  if (method === 'proportional') {
    const prices = lines.map(priceOf)
    if (prices.some((p) => p == null || p <= 0)) {
      fellBackToEqual = true
      weights = lines.map((l) => l.quantity)
    } else {
      weights = lines.map((l, i) => (prices[i] as number) * l.quantity)
    }
  } else {
    weights = lines.map((l) => l.quantity)
  }
  return { perLine: splitByWeights(totalCents, weights), fellBackToEqual }
}

/** Integer split by weights; remainder on the first entry so the parts sum to `total`. */
export function splitByWeights(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + w, 0)
  if (sum <= 0) return weights.map(() => 0)
  const out = weights.map((w) => Math.floor((total * w) / sum))
  out[0] += total - out.reduce((s, v) => s + v, 0)
  return out
}

/** "+R$ 1.234,00" for a gain, "-R$ 10,00" for a loss, "R$ 0,00" for zero. */
export function formatSignedBRL(cents: number): string {
  return cents > 0 ? `+${formatBRL(cents)}` : formatBRL(cents)
}

/** "+R$ 1.234,00 (realizado +R$ 400,00 · não realizado +R$ 834,00)" */
export function formatProfit(p: { realized: number; unrealized: number }): string {
  const total = p.realized + p.unrealized
  return `${formatSignedBRL(total)} (realizado ${formatSignedBRL(p.realized)} · não realizado ${formatSignedBRL(p.unrealized)})`
}


/** Today's date as YYYY-MM-DD in the viewer's own timezone (not UTC). */
export function todayLocal(): string {
  return new Date().toLocaleDateString('en-CA')
}
