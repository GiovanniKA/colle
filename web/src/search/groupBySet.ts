import type { CardResult } from './types'

export type SetGroup = { setId: string; setName: string; cards: CardResult[] }

/** Input is already sorted; groups keep the order of first appearance. */
export function groupBySet(cards: CardResult[]): SetGroup[] {
  const groups = new Map<string, SetGroup>()
  for (const card of cards) {
    let group = groups.get(card.set_id)
    if (!group) {
      group = { setId: card.set_id, setName: card.set_name, cards: [] }
      groups.set(card.set_id, group)
    }
    group.cards.push(card)
  }
  return [...groups.values()]
}

export function formatNumber(card: CardResult): string {
  return !card.card_count_official ? card.local_id : `${card.local_id}/${card.card_count_official}`
}
