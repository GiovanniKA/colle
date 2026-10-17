import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant } from '../search/versionChips'

/** Only the versions this card has; the one being looked at (e.g. from the collection) stands out. */
export function VersionChips({ card, selected }: { card: CardResult; selected?: Variant }) {
  const variants = availableVariants(card)
  if (variants.length <= 1) return null // one version: nothing to tell apart
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={variants.length === 1 ? 'Versão' : 'Versões'}>
      {variants.map((variant) => (
        <li
          key={variant}
          aria-current={variant === selected ? 'true' : undefined}
          className={`rounded-full px-3 py-1 text-footnote ${variant === selected ? 'bg-accent font-semibold text-on-accent' : 'bg-placeholder text-text'}`}
        >
          {variantLabel(variant)}
          {variant === selected && <span className="sr-only"> (esta)</span>}
        </li>
      ))}
    </ul>
  )
}
