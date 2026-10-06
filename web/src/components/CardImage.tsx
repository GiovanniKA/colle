import { useState } from 'react'
import { cardImageSrc, type CardImages, type ImageQuality } from '../search/cardImage'

type Props = { card: CardImages; alt: string; quality: ImageQuality; className?: string }

/** Card art at the card's real proportions (63×88 mm); grey icon when there's no image. */
export function CardImage({ card, alt, quality, className = '' }: Props) {
  const [failed, setFailed] = useState(false)
  const src = cardImageSrc(card, quality)
  const frame = `aspect-[63/88] overflow-hidden rounded-[5%/3.6%] bg-placeholder ${className}`

  if (!src || failed) {
    return (
      <div className={`${frame} flex items-center justify-center text-off`} role="img" aria-label={`${alt} (sem imagem)`}>
        <svg viewBox="0 0 24 24" className="w-1/3" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M15 8h.01M7 3h10a4 4 0 0 1 4 4v10M19.5 19.5A4 4 0 0 1 17 21H7a4 4 0 0 1-4-4V7c0-1 .4-1.9 1-2.6M3 16l5-5c.9-.9 2-.9 3 0l5 5M14 14l1-1c.7-.7 1.5-.9 2.3-.6M3 3l18 18" />
        </svg>
      </div>
    )
  }

  return (
    <div className={frame}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  )
}
