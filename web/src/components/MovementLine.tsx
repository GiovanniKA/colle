import { CONDITIONS, type Condition } from '../collection/types'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant } from '../search/versionChips'
import { CardImage } from './CardImage'
import { MoneyInput } from './MoneyInput'
import { Segmented, Stepper } from './ui'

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
  const row = 'flex min-h-12 items-center justify-between gap-4 px-4 py-2'
  return (
    <div className="divide-y divide-border overflow-hidden rounded-group bg-surface">
      <div className="flex items-center gap-3 py-2 pr-1 pl-3">
        <CardImage card={line.card} alt={line.card.name} quality="low" className="w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{line.card.name}</p>
          <p className="truncate text-subhead text-muted">
            {formatNumber(line.card)}, {line.card.set_name}
          </p>
        </div>
        {rightText && <span className="shrink-0 text-right text-footnote font-semibold">{rightText}</span>}
        <button type="button" onClick={onRemove} aria-label={`Tirar ${line.card.name}`} className="grid h-11 w-11 shrink-0 place-items-center text-muted">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {variants.length > 1 && (
        <div className="px-4 py-2.5">
          <Segmented label="Versão" size="sm" options={variants.map((v) => ({ value: v, label: variantLabel(v) }))} value={line.variant} onChange={(v) => onChange({ ...line, variant: v })} />
        </div>
      )}
      <div className="px-4 py-2.5">
        <Segmented label="Condição" size="sm" options={CONDITIONS.map((c) => ({ value: c, label: c }))} value={line.condition} onChange={(c) => onChange({ ...line, condition: c as Condition })} />
      </div>
      <div className={row}>
        <span>Quantidade</span>
        <Stepper value={line.quantity} onChange={(n) => onChange({ ...line, quantity: n })} name={line.card.name} />
      </div>
      {valueLabel && <MoneyInput valueCents={line.valueCents} onChange={(c) => onChange({ ...line, valueCents: c })} label={valueLabel} />}
    </div>
  )
}
