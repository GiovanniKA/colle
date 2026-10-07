import { useState } from 'react'
import { applyTheme, readTheme, type Theme } from '../lib/appearance'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

/** Light/dark choice, applied on the spot and remembered on this device. */
export function AppearancePicker() {
  const [theme, setTheme] = useState(readTheme)
  return (
    <section className="mt-10" aria-labelledby="appearance-title">
      <h2 id="appearance-title" className="text-sm text-muted">
        Aparência
      </h2>
      <div className="mt-2 grid grid-cols-3 rounded-[10px] bg-placeholder p-0.5" role="radiogroup" aria-label="Claro ou escuro">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={theme === t.value}
            onClick={() => {
              applyTheme(t.value)
              setTheme(t.value)
            }}
            className={`rounded-lg py-1.5 text-sm font-semibold ${theme === t.value ? 'bg-surface shadow-sm' : 'text-muted'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </section>
  )
}
