import { useEffect, useState } from 'react'
import { listSets, type SetOption } from '../search/searchCards'
import { SELECT_CHEVRON, SELECT_ON, SELECT_PILL } from './ui'

/** Every released set, grouped by series: picking one shows the whole set (or narrows what is typed). */
export function SetPicker({ value, onChange }: { value: string | null; onChange: (setId: string | null) => void }) {
  const [sets, setSets] = useState<SetOption[]>([])
  useEffect(() => {
    listSets().then(setSets, () => setSets([]))
  }, [])
  const series = [...new Set(sets.map((s) => s.series_name ?? 'Outras'))]
  return (
    <select aria-label="Expansão" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={SELECT_PILL + (value ? SELECT_ON : '')} style={SELECT_CHEVRON}>
      <option value="">Todas as expansões</option>
      {series.map((name) => (
        <optgroup key={name} label={name}>
          {sets
            .filter((s) => (s.series_name ?? 'Outras') === name)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  )
}
