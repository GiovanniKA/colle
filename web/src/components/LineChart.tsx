import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatBRL } from '../prices/valuation'
import { Segmented } from './ui'

export type Series = { label: string; color: string; points: { x: number; y: number }[]; dashed?: boolean }

type Props = {
  series: Series[]
  /** Text for screen readers (what the chart shows). */
  description: string
  height?: number
  formatX?: (x: number) => string
}

const PAD = { top: 10, right: 62, bottom: 18, left: 6 } // room on the right for the values
const DAY = 86_400_000
const PERIODS = [
  { label: '1M', days: 31 },
  { label: '3M', days: 92 },
  { label: '6M', days: 183 },
  { label: '1A', days: 366 },
  { label: 'Tudo', days: Infinity },
]

const shortDate = (x: number) => new Date(x).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const fullDate = (x: number) => new Date(x).toLocaleDateString('pt-BR')
const nearest = (points: Series['points'], x: number) =>
  points.reduce<Series['points'][number] | undefined>((best, p) => (best && Math.abs(best.x - x) <= Math.abs(p.x - x) ? best : p), undefined)

/**
 * Line chart like the brokerage apps: a light scale, the starting value, period buttons when there is
 * history to cut, and a day picked by dragging on it (or with the arrow keys).
 */
export function LineChart({ series, description, height = 150, formatX = shortDate }: Props) {
  const [period, setPeriod] = useState('Tudo')
  const [picked, setPicked] = useState<number | null>(null)
  // The drawing is as wide as it shows on screen, so the text keeps its size on a computer too.
  const [W, setWidth] = useState(320)
  const measure = useCallback((svg: SVGSVGElement | null) => {
    if (!svg || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => entry.contentRect.width && setWidth(entry.contentRect.width))
    observer.observe(svg)
    return () => observer.disconnect()
  }, [])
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

  // The days that can be picked: every one with a point, of any line.
  const allDays = [...new Set(xs)].sort((a, b) => a - b)
  const at = picked !== null && picked >= minX && picked <= maxX ? picked : maxX
  const first = shown[0].points[0]
  function pickAt(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = minX + (((event.clientX - box.left) / box.width) * W - PAD.left) / (W - PAD.left - PAD.right) * (maxX - minX)
    setPicked(nearest(allDays.map((d) => ({ x: d, y: 0 })), x)!.x)
  }
  function pickByKey(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (event.key === 'Escape') return setPicked(null)
    if (!step) return
    event.preventDefault()
    setPicked(allDays[Math.min(allDays.length - 1, Math.max(0, allDays.indexOf(at) + step))])
  }

  return (
    <figure className="m-0">
      <div role="status" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-caption1 text-muted">
        <span>{fullDate(at)}</span>
        {shown.map((s) => {
          const point = nearest(s.points, at)
          return (
            <span key={s.label} className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
              {point && <span className="text-subhead font-semibold text-text">{formatBRL(point.y)}</span>}
            </span>
          )
        })}
      </div>
      <svg
        ref={measure}
        height={height}
        viewBox={`0 0 ${W} ${height}`}
        className="mt-2 w-full touch-pan-y select-none overflow-visible"
        role="img"
        aria-label={`${description}. Use as setas para escolher o dia.`}
        tabIndex={0}
        onPointerDown={pickAt}
        onPointerMove={pickAt}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(null)}
        onKeyDown={pickByKey}
      >
        {[maxY, (minY + maxY) / 2, minY].map((value) => (
          <g key={value}>
            <line x1={PAD.left} x2={W - PAD.right} y1={sy(value)} y2={sy(value)} stroke="var(--muted)" strokeOpacity="0.2" />
            <text x={W} y={sy(value) + 3} fontSize="10" fill="var(--muted)" textAnchor="end">
              {formatBRL(Math.round(value))}
            </text>
          </g>
        ))}
        {shown.map((s) => {
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
          const point = nearest(s.points, at)
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '4 4' : undefined} />
              {point && <circle cx={sx(point.x)} cy={sy(point.y)} r="3.5" fill={s.color} />}
            </g>
          )
        })}
        {picked !== null && <line x1={sx(at)} x2={sx(at)} y1={PAD.top} y2={height - PAD.bottom} stroke="var(--muted)" strokeDasharray="3 3" />}
        <text x={PAD.left} y={height - 2} fontSize="10" fill="var(--muted)">
          {formatX(minX)}
        </text>
        {maxX !== minX && (
          <>
            <text x={sx((minX + maxX) / 2)} y={height - 2} fontSize="10" fill="var(--muted)" textAnchor="middle">
              {formatX((minX + maxX) / 2)}
            </text>
            <text x={W - PAD.right} y={height - 2} fontSize="10" fill="var(--muted)" textAnchor="end">
              {formatX(maxX)}
            </text>
          </>
        )}
      </svg>
      {first && (
        <p className="mt-1 text-caption1 text-muted">
          Começou em {formatBRL(first.y)} ({fullDate(first.x)})
        </p>
      )}
      {periods.length > 1 && (
        <div className="mt-3">
          <Segmented
            label="Período"
            size="sm"
            options={periods.map((p) => ({ value: p.label, label: p.label }))}
            value={period}
            onChange={(p) => {
              setPeriod(p)
              setPicked(null)
            }}
          />
        </div>
      )}
    </figure>
  )
}
