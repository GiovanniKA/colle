import type { ReactNode } from 'react'
import { cardImageSrc } from '../search/cardImage'
import type { CardResult } from '../search/types'
import type { Variant } from '../search/versionChips'
import { ArtPage } from './ArtPage'
import { CardFacts } from './CardFacts'
import { CardImage } from './CardImage'

/** Full-screen card. Results stay mounted underneath, so "Voltar" returns to the same scroll spot. */
type Props = { card: CardResult; variant?: Variant; onBack: () => void; children?: ReactNode }

export function CardFull({ card, variant, onBack, children }: Props) {
  return (
    <ArtPage
      art={cardImageSrc(card, 'low')}
      title={card.name}
      labelledBy="full-title"
      onBack={onBack}
      hero={
        <>
          <CardImage card={card} alt={card.name} quality="high" className="mx-auto mt-2 w-3/5 max-w-[17rem] shadow-2xl shadow-black/40" />
          <div className="mt-6">
            <CardFacts card={card} titleId="full-title" variant={variant} />
          </div>
        </>
      }
    >
      {children}
    </ArtPage>
  )
}
