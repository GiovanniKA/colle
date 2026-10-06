import type { CardResult } from './types'

export type VersionChip = { label: string; exists: boolean }

export function versionChips(card: CardResult): VersionChip[] {
  return [
    { label: 'Normal', exists: card.has_normal },
    { label: 'Foil', exists: card.has_holo },
    { label: 'Reverse', exists: card.has_reverse },
    { label: '1ª edição', exists: card.has_first_edition },
    { label: 'Promo W', exists: card.has_w_promo },
  ]
}
