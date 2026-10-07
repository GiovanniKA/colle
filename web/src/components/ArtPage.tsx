import type { ReactNode } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'

type Props = {
  /** Picture whose blur tints the top of the page (like an artist page in Apple Music). */
  art: string | null
  /** What sits on the tinted top: the card or the product photo. */
  hero: ReactNode
  labelledBy: string
  onBack: () => void
  children: ReactNode
}

/** Full-screen page shared by cards and sealed products. The page underneath stays mounted. */
export function ArtPage({ art, hero, labelledBy, onBack, children }: Props) {
  const ref = useDialogFocus<HTMLDivElement>()
  return (
    <div ref={ref} tabIndex={-1} className="fixed inset-0 z-30 overflow-y-auto bg-bg outline-none" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      {/* Glass pill that stays put while the page scrolls, readable over any art. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 mx-auto max-w-xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onBack}
          className="pointer-events-auto -ml-1 flex items-center gap-0.5 rounded-full bg-black/35 py-1.5 pr-3.5 pl-2 text-[15px] font-semibold text-white backdrop-blur-xl"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Voltar
        </button>
      </div>
      <div className="relative isolate overflow-hidden">
        {art && <img src={art} alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover blur-2xl saturate-150" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-bg/0 via-bg/30 to-bg" aria-hidden="true" />
        <div className="mx-auto max-w-xl px-4 pt-[max(3.75rem,calc(env(safe-area-inset-top)+3rem))]">{hero}</div>
      </div>
      <div className="mx-auto max-w-xl px-4 pb-16">{children}</div>
    </div>
  )
}
