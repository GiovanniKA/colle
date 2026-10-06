import type { ReactNode } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'
import type { CardResult } from '../search/types'
import type { Variant } from '../search/versionChips'
import { CardFacts } from './CardFacts'
import { CardImage } from './CardImage'

/** Full-screen card. Results stay mounted underneath, so "Voltar" returns to the same scroll spot. */
type Props = { card: CardResult; variant?: Variant; onBack: () => void; children?: ReactNode }

export function CardFull({ card, variant, onBack, children }: Props) {
  const ref = useDialogFocus<HTMLDivElement>()
  return (
    <div ref={ref} tabIndex={-1} className="fixed inset-0 z-30 overflow-y-auto bg-bg outline-none" role="dialog" aria-modal="true" aria-labelledby="full-title">
      <div className="mx-auto max-w-xl px-4 pt-4 pb-12">
        <button type="button" onClick={onBack} className="-ml-2 flex items-center gap-1 rounded-lg px-2 py-2 font-bold text-accent">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Voltar
        </button>
        <CardImage card={card} alt={card.name} quality="high" className="mx-auto mt-2 w-full max-w-sm shadow-2xl shadow-black/30" />
        <div className="mt-6">
          <CardFacts card={card} titleId="full-title" variant={variant} />
        </div>
        {children}
      </div>
    </div>
  )
}
