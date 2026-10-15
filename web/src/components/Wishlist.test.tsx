import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeCard } from '../search/testCards'
import type { Wish } from '../wishlist/api'
import { CardWish, WishAlert, WishlistSection } from './Wishlist'

const card = makeCard({ name: 'Charizard ex' }) // only Foil
const wish = (over: Partial<Wish> = {}): Wish => ({
  id: 'w1', card_id: card.id, variant: 'holo', condition: 'NM', target_cents: 100000, created_at: '2026-10-15T12:00:00Z',
  liga_cents: 90000, liga_condition: 'NM', liga_at: '2026-10-13T12:00:00Z', card, ...over,
})

describe('CardWish', () => {
  it('puts the card in the list with the minimum condition, empty target = Liga of today', async () => {
    const onSave = vi.fn(async () => {})
    render(<CardWish card={card} wishes={[]} onSave={onSave} onRemove={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pôr na lista de desejos' }))
    const editor = within(screen.getByRole('alertdialog'))
    fireEvent.click(editor.getByRole('radio', { name: 'SP' }))
    fireEvent.click(editor.getByRole('button', { name: 'Pôr na lista' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(card, 'holo', 'SP', null))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('shows a wish and takes it out', async () => {
    const onRemove = vi.fn(async () => {})
    render(<CardWish card={card} wishes={[wish()]} onSave={vi.fn()} onRemove={onRemove} />)
    expect(screen.getByText('NM ou melhor')).toBeInTheDocument() // one version only: no version name
    expect(screen.getByText('↓ 10% abaixo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /lista de desejos|outra versão/ })).toBeNull() // the only version is wanted
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tirar da lista' }))
    await waitFor(() => expect(onRemove).toHaveBeenCalledWith(wish()))
  })
})

describe('WishlistSection and WishAlert', () => {
  it('puts what dropped first and says how many dropped', () => {
    const cheap = wish({ id: 'a', liga_cents: 80000 })
    const same = wish({ id: 'b', card: makeCard({ id: 'p', name: 'Pikachu' }), card_id: 'p', liga_cents: 120000 })
    const waiting = wish({ id: 'c', card: makeCard({ id: 'm', name: 'Mew' }), card_id: 'm', liga_cents: null, target_cents: null })
    render(
      <>
        <WishAlert wishes={[same, cheap, waiting]} />
        <WishlistSection wishes={[same, cheap, waiting]} onSelect={vi.fn()} />
      </>,
    )
    expect(screen.getByText(/1 carta da lista de desejos baixou/)).toBeInTheDocument()
    const names = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(names[0]).toMatch(/Charizard ex.*↓ 20% abaixo/)
    expect(names[1]).toMatch(/Pikachu.*aviso abaixo de R\$\s1\.000,00/)
    expect(names[2]).toMatch(/Mew.*sem preço.*buscando na Liga/)
  })
})
