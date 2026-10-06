import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { VersionChips } from './VersionChips'

/** Name, set, number, rarity and versions — shared by the sheet and the full view. */
export function CardFacts({ card, titleId }: { card: CardResult; titleId: string }) {
  return (
    <div className="min-w-0">
      <h2 id={titleId} className="font-display text-2xl font-bold leading-tight">
        {card.name}
      </h2>
      <p className="mt-1 text-muted">
        {card.set_name}
        <span className="mx-1.5" aria-hidden="true">
          ·
        </span>
        {formatNumber(card)}
      </p>
      {card.rarity && <p className="text-muted">{card.rarity}</p>}
      <div className="mt-4">
        <VersionChips card={card} />
      </div>
    </div>
  )
}
