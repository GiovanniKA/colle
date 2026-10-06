import { useId, useState } from 'react'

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
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      <div className="flex items-center rounded-xl border border-border bg-surface focus-within:border-accent">
        <span className="pl-3 text-muted">R$</span>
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
          className="w-full bg-transparent px-2 py-3 text-base text-text outline-none"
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
