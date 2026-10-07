import { useState, type ReactNode } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'

type Props = {
  /** Picture whose blur tints the top of the page (like an artist page in Apple Music). */
  art: string | null
  /** What sits on the tinted top: the card or the product photo, then its name. */
  hero: ReactNode
  /** Short name shown in the bar that appears once the top scrolls away. */
  title: string
  labelledBy: string
  onBack: () => void
  children: ReactNode
}

const BAR_AFTER = 260 // px scrolled: the picture is mostly gone, the bar takes over

/** Full-screen page shared by cards and sealed products. The page underneath stays mounted. */
export function ArtPage({ art, hero, title, labelledBy, onBack, children }: Props) {
  const ref = useDialogFocus<HTMLDivElement>()
  const [scrolled, setScrolled] = useState(false)
  return (
    <div
      ref={ref}
      tabIndex={-1}
      onScroll={(event) => setScrolled(event.currentTarget.scrollTop > BAR_AFTER)}
      className="fixed inset-0 z-30 overflow-y-auto bg-bg outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      {/* Top bar: just a round glass back button over the art; a blurred bar with the name after scrolling. */}
      <div
        className={`fixed inset-x-0 top-0 z-10 transition-colors ${scrolled ? 'border-b border-border bg-bg/80 backdrop-blur-xl' : 'pointer-events-none'}`}
      >
        <div className="mx-auto grid max-w-xl grid-cols-[2.75rem_1fr_2.75rem] items-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar"
            className={`pointer-events-auto grid h-11 w-11 place-items-center rounded-full ${scrolled ? 'text-accent' : 'bg-black/45 text-white backdrop-blur-xl'}`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <p className={`truncate text-center text-[17px] font-semibold transition-opacity ${scrolled ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
            {title}
          </p>
        </div>
      </div>
      <div className="relative isolate overflow-hidden">
        {art && (
          <img src={art} alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-(--art-tint) blur-2xl saturate-150" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-bg/0 via-bg/40 via-60% to-bg" aria-hidden="true" />
        <div className="mx-auto max-w-xl px-4 pt-[max(3.75rem,calc(env(safe-area-inset-top)+3.25rem))] pb-2">{hero}</div>
      </div>
      <div className="mx-auto max-w-xl px-4 pb-16">{children}</div>
    </div>
  )
}
