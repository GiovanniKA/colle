import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeItem } from '../collection/testItems'
import { makeCard } from '../search/testCards'
import { makeQuote } from '../prices/testQuotes'
import { CollectionScreen } from './CollectionScreen'

const handlers = () => ({
  onUnlock: vi.fn().mockResolvedValue(true),
  onRetry: vi.fn(),
  onLock: vi.fn(),
  onSelect: vi.fn(),
  onGoToSearch: vi.fn(),
})

describe('CollectionScreen', () => {
  it('asks for the key and says when it was wrong', async () => {
    const h = handlers()
    render(<CollectionScreen quotes={[]} state={{ status: 'locked', keyRejected: true }} {...h} />)
    expect(screen.getByText(/A chave não confere/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Chave pessoal'), { target: { value: 'minha-chave' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(h.onUnlock).toHaveBeenCalledWith('minha-chave'))
  })

  it('shows the total and the items', () => {
    const items = [makeItem({ quantity: 2 }), makeItem({ id: 'b', card_id: 'x', card: makeCard({ id: 'x', name: 'Bulbasaur' }) })]
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items }} {...handlers()} />)
    expect(screen.getByText('3 cartas')).toBeInTheDocument()
    expect(screen.getByText('Bulbasaur')).toBeInTheDocument()
    expect(screen.getByText(/^2× NM/)).toBeInTheDocument() // one version only: no "Foil"
  })

  it('opens the card in its version when the row is tapped', () => {
    const h = handlers()
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items: [makeItem()] }} {...h} />)
    fireEvent.click(screen.getByText('Charizard ex'))
    expect(h.onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'sv03.5-199' }), 'holo')
  })

  it('shows what was paid and how much it moved, green or red, and can hide it', () => {
    localStorage.clear()
    const quotes = [makeQuote({ card_id: 'sv03.5-199', variant: 'holo', price_cents: 1500 }), makeQuote({ card_id: 'x', variant: 'holo', price_cents: 500 })]
    const items = [
      makeItem({ cost_cents: 2000, cost_quantity: 2 }),
      makeItem({ id: 'b', card_id: 'x', card: makeCard({ id: 'x', name: 'Bulbasaur' }), cost_cents: 1000, cost_quantity: 1 }),
    ]
    render(<CollectionScreen quotes={quotes} state={{ status: 'ready', items }} {...handlers()} />)
    expect(screen.getByText('+50%')).toHaveClass('text-ok')
    expect(screen.getByText('-50%')).toHaveClass('text-loss')
    expect(screen.getAllByText(/pago R\$\s?10,00/, { selector: 'span' })).toHaveLength(2) // per copy
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar valor pago e variação' }))
    expect(screen.queryByText('+50%')).not.toBeInTheDocument()
    expect(screen.queryByText(/pago R\$/)).not.toBeInTheDocument()
  })

  it('separates the cards by lot', () => {
    localStorage.clear()
    const lot = { id: 7, happened_on: '2026-10-18', note: 'Lote 1', place: null }
    const items = [makeItem({ cost_cents: 1000, cost_quantity: 1, lot }), makeItem({ id: 'b', card_id: 'x', card: makeCard({ id: 'x', name: 'Bulbasaur' }) })]
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items }} {...handlers()} />)
    fireEvent.change(screen.getByLabelText('Ordenar cartas'), { target: { value: 'lot' } })
    expect(screen.getByRole('heading', { name: 'Lote 1' })).toBeInTheDocument()
    expect(screen.getByText(/18\/10\/2026 · 1 carta · pago R\$/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sem compra registrada' })).toBeInTheDocument()
  })

  it('invites to search when empty', () => {
    const h = handlers()
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items: [] }} {...h} />)
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(h.onGoToSearch).toHaveBeenCalled()
  })
})
