import { useState } from 'react'
import { applyTheme, readTheme, type Theme } from '../lib/appearance'
import { Segmented } from './ui'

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
      <h2 id="appearance-title" className="text-subhead text-muted">
        Aparência
      </h2>
      <div className="mt-2">
        <Segmented
          label="Claro ou escuro"
          options={THEMES}
          value={theme}
          onChange={(t) => {
            applyTheme(t)
            setTheme(t)
          }}
        />
      </div>
    </section>
  )
}
