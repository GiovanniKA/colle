import { describe, expect, it } from 'vitest'
import { cardImageSrc } from './cardImage'

const fallback = {
  fallback_image_small: 'https://images.pokemontcg.io/sm35/1.png',
  fallback_image_large: 'https://images.pokemontcg.io/sm35/1_hires.png',
}

describe('cardImageSrc', () => {
  it('prefers the TCGdex image', () => {
    const card = { image_url: 'https://assets.tcgdex.net/en/sm/sm3.5/1', ...fallback }
    expect(cardImageSrc(card, 'low')).toBe('https://assets.tcgdex.net/en/sm/sm3.5/1/low.webp')
    expect(cardImageSrc(card, 'high')).toBe('https://assets.tcgdex.net/en/sm/sm3.5/1/high.webp')
  })

  it('uses the fallback when TCGdex has no image', () => {
    const card = { image_url: null, ...fallback }
    expect(cardImageSrc(card, 'low')).toBe(fallback.fallback_image_small)
    expect(cardImageSrc(card, 'high')).toBe(fallback.fallback_image_large)
  })

  it('returns null without any image (also before the fallback columns exist)', () => {
    expect(cardImageSrc({ image_url: null }, 'low')).toBeNull()
  })
})
