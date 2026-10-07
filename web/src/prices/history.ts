import type { Variant } from '../search/versionChips'
import type { HistoryPoint } from './api'

const NM_OR_BETTER = new Set(['M', 'NM'])

/**
 * Chart lines for one version of a card: the Liga's lowest store price in NM or better at each
 * collection (or the version summary from the favorite, when there is no condition), and the
 * converted foreign price. Each collection is one point.
 */
export function historySeries(points: HistoryPoint[], variant: Variant) {
  const liga = new Map<string, number>()
  const converted: { x: number; y: number }[] = []
  const mine = points.filter((p) => p.variant === variant)
  // The collector also saves the Liga's summary (no condition: lowest of any condition, HP and D
  // included) next to the per-condition prices; it only counts when a collection has nothing else.
  const withCondition = new Set(mine.filter((p) => p.source === 'liga' && p.condition).map((p) => p.collected_at))
  for (const p of mine) {
    if (p.source === 'tcgplayer') converted.push({ x: Date.parse(p.collected_at), y: p.price_cents })
    else if (p.source === 'liga' && (p.condition ? NM_OR_BETTER.has(p.condition) : !withCondition.has(p.collected_at))) {
      const best = liga.get(p.collected_at)
      liga.set(p.collected_at, best === undefined ? p.price_cents : Math.min(best, p.price_cents))
    }
  }
  return {
    liga: [...liga].map(([at, y]) => ({ x: Date.parse(at), y })).sort((a, b) => a.x - b.x),
    converted: converted.sort((a, b) => a.x - b.x),
  }
}
