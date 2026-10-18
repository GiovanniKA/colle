import type { CardResult } from '../search/types'
import { availableVariants, otherSpecialVariants, variantLabel, type Variant } from '../search/versionChips'
import { Segmented } from './ui'

const SELECT = 'min-h-11 w-full rounded-control bg-fill px-3 text-footnote font-semibold text-text'

/**
 * Picks the version of a card: the ones it has (plus the special ones the Liga shows for it), in a
 * segmented control when they are few, or a list when many; and, apart, the other special
 * versions (Misprint, selo...) the Liga hasn't shown for this card but the owner may have.
 */
export function VersionPicker({ card, value, onChange, label = 'Versão' }: { card: CardResult; value: Variant; onChange: (v: Variant) => void; label?: string }) {
  const known = availableVariants(card)
  const others = otherSpecialVariants(card)
  const options = known.includes(value) ? known : [...known, value]
  const rest = others.filter((v) => !options.includes(v))
  return (
    <div className="space-y-2">
      {options.length > 4 ? (
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Variant)} className={SELECT}>
          {options.map((v) => (
            <option key={v} value={v}>
              {variantLabel(v)}
            </option>
          ))}
        </select>
      ) : (
        options.length > 1 && <Segmented label={label} size="sm" options={options.map((v) => ({ value: v, label: variantLabel(v) }))} value={value} onChange={onChange} />
      )}
      {rest.length > 0 && (
        <select
          aria-label="Outra versão especial"
          value=""
          onChange={(e) => e.target.value && onChange(e.target.value as Variant)}
          className="min-h-8 bg-transparent text-footnote font-semibold text-accent"
        >
          <option value="">Outra versão (Misprint, selo…)</option>
          {rest.map((v) => (
            <option key={v} value={v}>
              {variantLabel(v)}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
