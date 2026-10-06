import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { CardImage } from './CardImage'

export function CardTile({ card, onSelect }: { card: CardResult; onSelect: (card: CardResult) => void }) {
  return (
    <button type="button" onClick={() => onSelect(card)} className="group text-left">
      <CardImage url={card.image_url} alt={card.name} quality="low" className="transition-transform group-active:scale-[0.97]" />
      <span className="mt-1.5 line-clamp-2 block text-sm leading-tight">{card.name}</span>
      <span className="block text-xs text-muted">{formatNumber(card)}</span>
    </button>
  )
}
