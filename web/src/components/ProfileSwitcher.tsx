import type { SavedProfile } from '../collection/accessKey'
import { SELECT_CHEVRON, SELECT_ON, SELECT_PILL } from './ui'

type Props = {
  profiles: SavedProfile[]
  current: string | null
  onSwitch: (key: string) => void
  onAdd: () => void
}

const ADD = 'add'

/** The open profile on top of Coleção and Carteira; picking another opens it with one tap. Keys never show. */
export function ProfileSwitcher({ profiles, current, onSwitch, onAdd }: Props) {
  const index = profiles.findIndex((p) => p.key === current)
  if (index < 0) return null
  return (
    <select
      aria-label="Perfil"
      value={index}
      onChange={(e) => (e.target.value === ADD ? onAdd() : onSwitch(profiles[Number(e.target.value)].key))}
      className={SELECT_PILL + SELECT_ON}
      style={SELECT_CHEVRON}
    >
      {profiles.map((p, i) => (
        <option key={p.key} value={i}>
          {p.name ?? 'Perfil'}
        </option>
      ))}
      <option value={ADD}>Adicionar perfil…</option>
    </select>
  )
}
