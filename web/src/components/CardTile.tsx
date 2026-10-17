import { shortPrice } from '../prices/valuation'
import type { PriceQuote } from '../prices/types'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { CardImage } from './CardImage'

type Props = { card: CardResult; price?: PriceQuote | null; onSelect: (card: CardResult) => void }

export function CardTile({ card, price, onSelect }: Props) {
  return (
    <button type="button" onClick={() => onSelect(card)} className="group text-left">
      <CardImage card={card} alt={card.name} quality="low" className="transition-transform group-active:scale-[0.97]" />
      <span className="mt-1.5 line-clamp-2 block min-h-[2lh] text-footnote">{card.name}</span>
      <span className="block text-caption1 text-muted">{formatNumber(card)}</span>
      {price && <span className="mt-0.5 block text-footnote font-semibold">{shortPrice(price)}</span>}
    </button>
  )
}
