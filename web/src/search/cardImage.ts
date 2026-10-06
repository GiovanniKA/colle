import type { CardResult } from './types'

export type CardImages = Pick<CardResult, 'image_url' | 'fallback_image_small' | 'fallback_image_large'>
export type ImageQuality = 'low' | 'high'

/** TCGdex image when there is one, otherwise the pokemontcg.io fallback, otherwise null. */
export function cardImageSrc(card: CardImages, quality: ImageQuality): string | null {
  if (card.image_url) return `${card.image_url}/${quality}.webp`
  const fallback = quality === 'low' ? card.fallback_image_small : card.fallback_image_large
  return fallback ?? null
}
