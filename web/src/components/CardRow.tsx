import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { CardImage } from './CardImage'

export function CardRow({ card, onSelect }: { card: CardResult; onSelect: (card: CardResult) => void }) {
  const details = card.rarity ? `${formatNumber(card)} · ${card.rarity}` : formatNumber(card)
  return (
    <button
      type="button"
      onClick={() => onSelect(card)}
      className="flex w-full items-center gap-3 border-b border-border py-2 text-left active:bg-surface"
    >
      <CardImage url={card.image_url} alt={card.name} quality="low" className="w-11 shrink-0" />
      <span className="min-w-0">
        <span className="block truncate">{card.name}</span>
        <span className="block truncate text-sm text-muted">{details}</span>
      </span>
    </button>
  )
}
