import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeItem } from '../collection/testItems'
import type { PriceMove } from '../prices/moves'
import { makeCard } from '../search/testCards'
import { PriceMoves } from './PriceMoves'

const move = (item_id: string, before_cents: number, now_cents: number, liga_condition = 'NM'): PriceMove => ({
  item_id, card_id: 'x', variant: 'holo', condition: 'NM', liga_condition, before_cents, now_cents,
  before_at: '2026-10-06T12:00:00Z', now_at: '2026-10-13T12:00:00Z',
})

describe('PriceMoves', () => {
  it('lists the big changes with up/down and opens the card', async () => {
    const charizard = makeItem({ id: 'a', card: makeCard({ name: 'Charizard ex' }) })
    const pikachu = makeItem({ id: 'b', condition: 'HP', card: makeCard({ id: 'p', name: 'Pikachu' }) })
    const onSelect = vi.fn()
    const load = async () => [move('a', 10000, 13500), move('b', 4000, 2000, 'D'), move('c', 1000, 9000)]
    render(<PriceMoves accessKey="k" items={[charizard, pikachu]} onSelect={onSelect} load={load} />)

    expect(await screen.findByText('↑ 35%')).toBeInTheDocument()
    expect(screen.getByText('↓ 50%')).toBeInTheDocument()
    expect(screen.getByText(/HP \(preço de D\)/)).toBeInTheDocument()
    expect(screen.getByText(/Desde a coleta de 06\/10/)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2) // 'c' left the collection
    fireEvent.click(screen.getByRole('button', { name: /Charizard ex/ }))
    expect(onSelect).toHaveBeenCalledWith(charizard.card, 'holo')
  })

  it('shows nothing when nothing changed much', async () => {
    const load = vi.fn(async () => [move('a', 10000, 10500)])
    const { container } = render(<PriceMoves accessKey="k" items={[makeItem({ id: 'a' })]} onSelect={vi.fn()} load={load} />)
    await vi.waitFor(() => expect(load).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })
})
