import type { CardResult } from './types'

export type Variant = 'normal' | 'holo' | 'reverse' | 'first_edition' | 'w_promo' | SpecialVariant

/**
 * Marks the Liga prices apart (its offer "extras"): a card printed or stamped differently is a
 * different collectible. The Liga says which exist for each card (`liga_extras`, 0036).
 */
export const SPECIAL_VARIANTS = [
  { key: 'stamped', label: 'Promo (selo)' },
  { key: 'prerelease', label: 'Pre-Release' },
  { key: 'staff', label: 'Staff' },
  { key: 'misprint', label: 'Misprint' },
  { key: 'shadowless', label: 'Shadowless' },
  { key: 'poke_ball', label: 'Poké Ball' },
  { key: 'master_ball', label: 'Master Ball' },
  { key: 'shattered_holo', label: 'Shattered Holo' },
  { key: 'textless', label: 'Sem texto' },
  { key: 'oversize', label: 'Oversize' },
  { key: 'signed', label: 'Assinada' },
  { key: 'altered', label: 'Alterada' },
] as const
export type SpecialVariant = (typeof SPECIAL_VARIANTS)[number]['key']

/** Every printing a card can have, in display order, with the catalog flag that says it exists. */
export const VARIANTS: { key: Variant; label: string; field: keyof CardResult }[] = [
  { key: 'normal', label: 'Normal', field: 'has_normal' },
  { key: 'holo', label: 'Foil', field: 'has_holo' },
  { key: 'reverse', label: 'Reverse', field: 'has_reverse' },
  { key: 'first_edition', label: '1ª edição', field: 'has_first_edition' },
  { key: 'w_promo', label: 'Promo W', field: 'has_w_promo' },
]

export function availableVariants(card: CardResult): Variant[] {
  const extras = card.liga_extras ?? []
  return [...VARIANTS.filter((v) => card[v.field] === true).map((v) => v.key), ...SPECIAL_VARIANTS.filter((v) => extras.includes(v.key)).map((v) => v.key)]
}

/** The special versions the Liga hasn't shown for this card (the owner may still have one). */
export function otherSpecialVariants(card: CardResult): SpecialVariant[] {
  const extras = card.liga_extras ?? []
  return SPECIAL_VARIANTS.filter((v) => !extras.includes(v.key)).map((v) => v.key)
}

export function variantLabel(variant: Variant): string {
  return [...VARIANTS, ...SPECIAL_VARIANTS].find((v) => v.key === variant)?.label ?? variant
}

/**
 * "Foil, " before the condition, or nothing when the card only exists in one version (then the
 * version says nothing: never "Normal" or "Versão" for those cards).
 */
export function versionPrefix(card: CardResult, variant: Variant): string {
  const special = SPECIAL_VARIANTS.some((v) => v.key === variant)
  return special || availableVariants(card).length > 1 ? `${variantLabel(variant)}, ` : ''
}
