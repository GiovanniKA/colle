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
  for (const p of points) {
    if (p.variant !== variant) continue
    if (p.source === 'tcgplayer') converted.push({ x: Date.parse(p.collected_at), y: p.price_cents })
    else if (p.source === 'liga' && (!p.condition || NM_OR_BETTER.has(p.condition))) {
      const best = liga.get(p.collected_at)
      liga.set(p.collected_at, best === undefined ? p.price_cents : Math.min(best, p.price_cents))
    }
  }
  return {
    liga: [...liga].map(([at, y]) => ({ x: Date.parse(at), y })).sort((a, b) => a.x - b.x),
    converted: converted.sort((a, b) => a.x - b.x),
  }
}
