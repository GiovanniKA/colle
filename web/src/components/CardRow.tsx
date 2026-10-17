import { shortPrice } from '../prices/valuation'
import type { PriceQuote } from '../prices/types'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { CardImage } from './CardImage'
import { rarityLabel } from '../search/rarity'

type Props = { card: CardResult; price?: PriceQuote | null; onSelect: (card: CardResult) => void }

export function CardRow({ card, price, onSelect }: Props) {
  const details = card.rarity ? `${formatNumber(card)}, ${rarityLabel(card.rarity)}` : formatNumber(card)
  return (
    <button
      type="button"
      onClick={() => onSelect(card)}
      className="flex w-full items-center gap-3 border-b border-border py-2 text-left active:bg-surface"
    >
      <CardImage card={card} alt={card.name} quality="low" className="w-11 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{card.name}</span>
        <span className="block truncate text-subhead text-muted">{details}</span>
      </span>
      {price && <span className="shrink-0 font-semibold">{shortPrice(price)}</span>}
    </button>
  )
}
