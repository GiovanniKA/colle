import type { CardResult } from '../search/types'
import { versionChips } from '../search/versionChips'

export function VersionChips({ card }: { card: CardResult }) {
  return (
    <div>
      <p className="mb-1.5 text-sm text-muted">Versões que existem</p>
      <ul className="flex flex-wrap gap-1.5">
        {versionChips(card).map((chip) => (
          <li
            key={chip.label}
            className={
              chip.exists
                ? 'rounded-lg bg-ok-bg px-2.5 py-1 text-sm font-bold text-ok'
                : 'rounded-lg border border-border px-2.5 py-1 text-sm text-off line-through'
            }
          >
            {chip.label}
            <span className="sr-only">{chip.exists ? ' (existe)' : ' (não existe)'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
