import { useState } from 'react'
import { applyAppearance, PALETTES, readAppearance, type Palette, type Theme } from '../lib/appearance'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]

/** Palette and light/dark choice, applied on the spot and remembered on this device. */
export function AppearancePicker() {
  const [choice, setChoice] = useState(readAppearance)
  const choose = (palette: Palette, theme: Theme) => {
    applyAppearance(palette, theme)
    setChoice({ palette, theme })
  }
  return (
    <section className="mt-10 border-t border-border pt-6" aria-labelledby="appearance-title">
      <h2 id="appearance-title" className="font-display text-lg font-bold">
        Aparência
      </h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Paleta de cores">
        {PALETTES.map((p) => (
          <button
            key={p.value}
            type="button"
            role="radio"
            aria-checked={choice.palette === p.value}
            onClick={() => choose(p.value, choice.theme)}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left ${choice.palette === p.value ? 'border-accent ring-1 ring-accent' : 'border-border'}`}
          >
            <span className="flex shrink-0 overflow-hidden rounded-md border border-border" aria-hidden="true">
              {p.swatch.map((c) => (
                <span key={c} className="h-8 w-4" style={{ background: c }} />
              ))}
            </span>
            <span className="min-w-0">
              <span className="block font-bold">{p.label}</span>
              <span className="block text-xs text-muted">{p.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 inline-flex overflow-hidden rounded-lg border border-border" role="radiogroup" aria-label="Claro ou escuro">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={choice.theme === t.value}
            onClick={() => choose(choice.palette, t.value)}
            className={`px-3 py-1.5 text-sm ${choice.theme === t.value ? 'bg-accent font-bold text-on-accent' : 'text-muted'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </section>
  )
}
