import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import type { Variant } from '../search/versionChips'
import { VersionChips } from './VersionChips'
import { rarityLabel } from '../search/rarity'

/** Name, set, number, rarity and versions — shared by the sheet and the full view. */
export function CardFacts({ card, titleId, variant }: { card: CardResult; titleId: string; variant?: Variant }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted">{card.set_name}</p>
      <h2 id={titleId} className="font-display text-[28px] leading-tight font-bold tracking-tight">
        {card.name}
      </h2>
      <p className="mt-0.5 text-muted">
        {formatNumber(card)}
        {card.rarity && `, ${rarityLabel(card.rarity)}`}
      </p>
      <div className="mt-3">
        <VersionChips card={card} selected={variant} />
      </div>
    </div>
  )
}
