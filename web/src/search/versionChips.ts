import type { CardResult } from './types'

export type Variant = 'normal' | 'holo' | 'reverse' | 'first_edition' | 'w_promo'

/** Every printing a card can have, in display order, with the catalog flag that says it exists. */
export const VARIANTS: { key: Variant; label: string; field: keyof CardResult }[] = [
  { key: 'normal', label: 'Normal', field: 'has_normal' },
  { key: 'holo', label: 'Foil', field: 'has_holo' },
  { key: 'reverse', label: 'Reverse', field: 'has_reverse' },
  { key: 'first_edition', label: '1ª edição', field: 'has_first_edition' },
  { key: 'w_promo', label: 'Promo W', field: 'has_w_promo' },
]

export function availableVariants(card: CardResult): Variant[] {
  return VARIANTS.filter((v) => card[v.field] === true).map((v) => v.key)
}

export function variantLabel(variant: Variant): string {
  return VARIANTS.find((v) => v.key === variant)?.label ?? variant
}

/**
 * "Foil, " before the condition, or nothing when the card only exists in one version (then the
 * version says nothing: never "Normal" or "Versão" for those cards).
 */
export function versionPrefix(card: CardResult, variant: Variant): string {
  return availableVariants(card).length > 1 ? `${variantLabel(variant)}, ` : ''
}
