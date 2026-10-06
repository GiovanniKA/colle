import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant } from '../search/versionChips'

/** Only the versions this card has; the one being looked at (e.g. from the collection) stands out. */
export function VersionChips({ card, selected }: { card: CardResult; selected?: Variant }) {
  const variants = availableVariants(card)
  if (variants.length === 0) return null
  return (
    <div>
      <p className="mb-1.5 text-sm text-muted">{variants.length === 1 ? 'Versão' : 'Versões'}</p>
      <ul className="flex flex-wrap gap-1.5">
        {variants.map((variant) => (
          <li
            key={variant}
            aria-current={variant === selected ? 'true' : undefined}
            className={
              variant === selected
                ? 'rounded-lg bg-accent px-2.5 py-1 text-sm font-bold text-on-accent'
                : 'rounded-lg border border-border px-2.5 py-1 text-sm'
            }
          >
            {variantLabel(variant)}
            {variant === selected && <span className="sr-only"> (esta)</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
