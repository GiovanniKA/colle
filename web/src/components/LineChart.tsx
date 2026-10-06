import { formatBRL } from '../prices/valuation'

export type Series = { label: string; color: string; points: { x: number; y: number }[]; dashed?: boolean }

type Props = {
  series: Series[]
  /** Text for screen readers (what the chart shows). */
  description: string
  height?: number
  formatX?: (x: number) => string
}

const W = 320
const PAD = { top: 12, right: 8, bottom: 22, left: 8 }

const shortDate = (x: number) => new Date(x).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

/** Small line chart (no library): one line per series, first/last dates and the last values. */
export function LineChart({ series, description, height = 140, formatX = shortDate }: Props) {
  const all = series.flatMap((s) => s.points)
  if (all.length === 0) return null
  const xs = all.map((p) => p.x)
  const ys = all.map((p) => p.y)
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)]
  let [minY, maxY] = [Math.min(...ys), Math.max(...ys)]
  if (minY === maxY) [minY, maxY] = [minY * 0.9, maxY * 1.1 || 1]
  const sx = (x: number) => PAD.left + (maxX === minX ? 0.5 : (x - minX) / (maxX - minX)) * (W - PAD.left - PAD.right)
  const sy = (y: number) => PAD.top + (1 - (y - minY) / (maxY - minY)) * (height - PAD.top - PAD.bottom)

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={description}>
        <line x1={PAD.left} x2={W - PAD.right} y1={height - PAD.bottom} y2={height - PAD.bottom} stroke="var(--border)" />
        {series.map((s) => {
          const pts = [...s.points].sort((a, b) => a.x - b.x)
          const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
          const last = pts[pts.length - 1]
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
              {pts.length === 1 && <circle cx={sx(last.x)} cy={sy(last.y)} r="3.5" fill={s.color} />}
              <circle cx={sx(last.x)} cy={sy(last.y)} r="3" fill={s.color} />
            </g>
          )
        })}
        <text x={PAD.left} y={height - 6} fontSize="10" fill="var(--muted)">
          {formatX(minX)}
        </text>
        {maxX !== minX && (
          <text x={W - PAD.right} y={height - 6} fontSize="10" fill="var(--muted)" textAnchor="end">
            {formatX(maxX)}
          </text>
        )}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {series.map((s) => {
          const last = [...s.points].sort((a, b) => a.x - b.x).at(-1)
          return (
            <span key={s.label} className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
              {last && <b className="text-text">{formatBRL(last.y)}</b>}
            </span>
          )
        })}
      </figcaption>
    </figure>
  )
}
