import { CONDITIONS, type Condition } from '../collection/types'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant } from '../search/versionChips'
import { CardImage } from './CardImage'
import { MoneyInput } from './MoneyInput'
import { Stepper } from './AddToCollection'

export type Line = {
  card: CardResult
  variant: Variant
  condition: Condition
  quantity: number
  valueCents: number
}

/** Makes a line for a card with sensible defaults (first existing version, NM, 1). */
export function newLine(card: CardResult): Line {
  return { card, variant: availableVariants(card)[0] ?? 'normal', condition: 'NM', quantity: 1, valueCents: 0 }
}

type Props = {
  line: Line
  onChange: (line: Line) => void
  onRemove: () => void
  /** A money field (sale/agreed value, or manual cost) with this label, or none. */
  valueLabel?: string
  /** Read-only text shown on the right (e.g. the allocated cost in a proportional buy). */
  rightText?: string
}

/** One editable card line inside a buy/sell form: version, condition, quantity, optional value. */
export function MovementLine({ line, onChange, onRemove, valueLabel, rightText }: Props) {
  const variants = availableVariants(line.card)
  return (
    <div className="rounded-2xl border border-border p-3">
      <div className="flex items-start gap-2">
        <CardImage card={line.card} alt={line.card.name} quality="low" className="w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{line.card.name}</p>
          <p className="truncate text-sm text-muted">
            {line.card.set_name} · {formatNumber(line.card)}
          </p>
        </div>
        {rightText && <span className="shrink-0 text-right text-sm font-bold">{rightText}</span>}
        <button type="button" onClick={onRemove} aria-label="Remover carta" className="shrink-0 rounded-lg px-2 py-1 text-muted">
          ✕
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {variants.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={line.variant === v}
            onClick={() => onChange({ ...line, variant: v })}
            className={`rounded-lg border px-2.5 py-1 text-sm font-bold ${line.variant === v ? 'border-accent bg-accent text-on-accent' : 'border-border'}`}
          >
            {variantLabel(v)}
          </button>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-muted">Condição</span>
          <select
            value={line.condition}
            onChange={(e) => onChange({ ...line, condition: e.target.value as Condition })}
            className="rounded-lg border border-border bg-surface px-2 py-2"
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <Stepper value={line.quantity} onChange={(n) => onChange({ ...line, quantity: n })} label="Quantidade" />
        {valueLabel && (
          <div className="min-w-32 flex-1">
            <MoneyInput valueCents={line.valueCents} onChange={(c) => onChange({ ...line, valueCents: c })} label={valueLabel} />
          </div>
        )}
      </div>
    </div>
  )
}
