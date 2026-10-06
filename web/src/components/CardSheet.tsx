import { useRef, useState, type PointerEvent } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'
import { SOURCE_LABELS, shortPrice, versionPrices } from '../prices/valuation'
import type { PriceQuote } from '../prices/types'
import type { CardResult } from '../search/types'
import { variantLabel, type Variant } from '../search/versionChips'
import { CardFacts } from './CardFacts'
import { CardImage } from './CardImage'

const CLOSE_DISTANCE = 80
const TAP_TOLERANCE = 8

type Props = {
  card: CardResult
  ownedCopies: number
  onClose: () => void
  onExpand: () => void
  /** This card's prices (absent without the personal key). */
  quotes?: PriceQuote[]
  variant?: Variant
}

/** Panel that slides up over the results. Drag down or tap outside to close; tap it to expand. */
export function CardSheet({ card, ownedCopies, onClose, onExpand, quotes, variant }: Props) {
  const start = useRef<number | null>(null)
  const [offset, setOffset] = useState(0)
  const panel = useDialogFocus<HTMLDivElement>()

  const down = (event: PointerEvent) => {
    start.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent) => {
    if (start.current !== null) setOffset(Math.max(0, event.clientY - start.current))
  }
  const up = (event: PointerEvent) => {
    if (start.current === null) return
    const moved = event.clientY - start.current
    start.current = null
    setOffset(0)
    if (moved > CLOSE_DISTANCE) onClose()
    else if (Math.abs(moved) < TAP_TOLERANCE) onExpand()
  }

  return (
    <div className="fixed inset-0 z-20" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div className="absolute inset-0 animate-[fade-in_150ms_ease-out] bg-black/50" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 mx-auto max-w-xl animate-[slide-up_220ms_ease-out] cursor-pointer touch-none outline-none rounded-t-3xl border-t border-border bg-surface px-5 pt-3 pb-8"
        style={{ transform: `translateY(${offset}px)` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          start.current = null
          setOffset(0)
        }}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" aria-hidden="true" />
        <div className="flex gap-4">
          <CardImage card={card} alt={card.name} quality="low" className="w-28 shrink-0" />
          <CardFacts card={card} titleId="sheet-title" variant={variant} />
        </div>
        {quotes && <SheetPrices card={card} quotes={quotes} />}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm text-muted">
            {ownedCopies > 0 ? `Na sua coleção: ${ownedCopies}` : 'Toque para ver mais'}
          </span>
          {/* The whole panel already expands on tap; this button makes it reachable by keyboard too. */}
          <button type="button" onClick={onExpand} className="rounded-xl bg-accent px-4 py-2 font-bold text-on-accent">
            {ownedCopies > 0 ? 'Ver detalhes e preços' : 'Adicionar à coleção'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Value of each version, in NM, with where it came from — enough to decide without opening the card. */
function SheetPrices({ card, quotes }: { card: CardResult; quotes: PriceQuote[] }) {
  const rows = versionPrices(quotes, card)
  if (!rows.some((r) => r.quote)) return <p className="mt-4 text-sm text-muted">Sem preço ainda.</p>
  return (
    <ul className="mt-4 divide-y divide-border rounded-xl border border-border" aria-label="Preço por versão (NM)">
      {rows.map(({ variant, quote }) => (
        <li key={variant} className="flex items-baseline justify-between gap-3 px-3 py-2">
          <span>{variantLabel(variant)}</span>
          {quote ? (
            <span className="text-right">
              <b>{shortPrice(quote)}</b>
              <span className="ml-1.5 text-xs text-muted">
                {SOURCE_LABELS[quote.source]}
                {quote.condition ? ` · ${quote.condition}` : ''}
              </span>
            </span>
          ) : (
            <span className="text-sm text-muted">sem preço</span>
          )}
        </li>
      ))}
    </ul>
  )
}
