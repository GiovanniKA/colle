import { useState } from 'react'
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
const PAD = { top: 10, right: 6, bottom: 18, left: 6 }
const DAY = 86_400_000
const PERIODS = [
  { label: '1M', days: 31 },
  { label: '3M', days: 92 },
  { label: '6M', days: 183 },
  { label: '1A', days: 366 },
  { label: 'Tudo', days: Infinity },
]

const shortDate = (x: number) => new Date(x).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

/** Thin line chart like the brokerage apps: no axes, period buttons when there is history to cut. */
export function LineChart({ series, description, height = 150, formatX = shortDate }: Props) {
  const [period, setPeriod] = useState('Tudo')
  const allX = series.flatMap((s) => s.points.map((p) => p.x))
  const lastX = Math.max(...allX)
  const span = lastX - Math.min(...allX)
  if (span < DAY) return null // one day of data is a dot, not a trend
  // Buttons only for periods shorter than the history, plus "Tudo".
  const periods = PERIODS.filter((p) => p.days * DAY < span || p.days === Infinity)
  const days = (periods.find((p) => p.label === period) ?? PERIODS[PERIODS.length - 1]).days
  const shown = series.map((s) => ({ ...s, points: s.points.filter((p) => p.x >= lastX - days * DAY).sort((a, b) => a.x - b.x) }))

  const all = shown.flatMap((s) => s.points)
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
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full overflow-visible" role="img" aria-label={description}>
        {shown.map((s) => {
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
          const last = s.points.at(-1)
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '4 4' : undefined} opacity={s.dashed ? 0.7 : 1} />
              {last && !s.dashed && <circle cx={sx(last.x)} cy={sy(last.y)} r="3.5" fill={s.color} />}
            </g>
          )
        })}
        <text x={PAD.left} y={height - 2} fontSize="10" fill="var(--muted)">
          {formatX(minX)}
        </text>
        {maxX !== minX && (
          <text x={W - PAD.right} y={height - 2} fontSize="10" fill="var(--muted)" textAnchor="end">
            {formatX(maxX)}
          </text>
        )}
      </svg>
      {periods.length > 1 && (
        <div className="mt-2 flex justify-between" role="radiogroup" aria-label="Período">
          {periods.map((p) => (
            <button
              key={p.label}
              type="button"
              role="radio"
              aria-checked={period === p.label}
              onClick={() => setPeriod(p.label)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${period === p.label ? 'bg-accent text-on-accent' : 'text-muted'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {series.length > 1 && (
        <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {shown.map((s) => {
            const last = s.points.at(-1)
            return (
              <span key={s.label} className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} aria-hidden="true" />
                {s.label}
                {last && <span className="text-text">{formatBRL(last.y)}</span>}
              </span>
            )
          })}
        </figcaption>
      )}
    </figure>
  )
}
