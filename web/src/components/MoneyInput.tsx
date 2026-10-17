import { useId, useState } from 'react'
import { FIELD_ROW } from './MovementForm'

/** Reais field that reports cents. The owner types like "1.234,56"; the app keeps cents. */
export function MoneyInput({
  valueCents,
  onChange,
  label,
  autoFocus,
}: {
  valueCents: number
  onChange: (cents: number) => void
  label: string
  autoFocus?: boolean
}) {
  const id = useId()
  const [text, setText] = useState(valueCents ? centsToText(valueCents) : '')
  return (
    <label className={FIELD_ROW}>
      <span className="shrink-0">{label}</span>
      <div className="flex min-w-0 items-center">
        <span className="text-muted">R$</span>
        <input
          id={id}
          inputMode="decimal"
          aria-label={label}
          autoFocus={autoFocus}
          value={text}
          placeholder="0,00"
          onChange={(e) => {
            setText(e.target.value)
            onChange(textToCents(e.target.value))
          }}
          className="w-28 bg-transparent py-1 pl-1.5 text-right text-callout font-semibold text-text outline-none placeholder:font-normal placeholder:text-muted"
        />
      </div>
    </label>
  )
}

export function textToCents(text: string): number {
  const n = Number(text.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

function centsToText(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}
