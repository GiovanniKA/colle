import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeItem } from '../collection/testItems'
import { makeCard } from '../search/testCards'
import { CollectionScreen } from './CollectionScreen'

const handlers = () => ({
  onUnlock: vi.fn().mockResolvedValue(true),
  onSetQuantity: vi.fn().mockResolvedValue(undefined),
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

  it('shows totals and the items', () => {
    const items = [makeItem({ quantity: 2 }), makeItem({ id: 'b', card_id: 'x', card: makeCard({ id: 'x', name: 'Bulbasaur' }) })]
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items }} {...handlers()} />)
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText(/2 diferentes/)).toBeInTheDocument()
    expect(screen.getByText('Bulbasaur')).toBeInTheDocument()
    expect(screen.getAllByText('Foil · NM')).toHaveLength(2)
  })

  it('changes quantities and asks before removing the last copy', async () => {
    const h = handlers()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items: [makeItem({ quantity: 1 })] }} {...h} />)
    fireEvent.click(screen.getByLabelText('Aumentar'))
    await waitFor(() => expect(h.onSetQuantity).toHaveBeenCalledWith('item-1', 2))
    fireEvent.click(screen.getByLabelText('Remover'))
    expect(confirm).toHaveBeenCalled()
    expect(h.onSetQuantity).toHaveBeenCalledTimes(1)
    confirm.mockReturnValue(true)
    fireEvent.click(screen.getByLabelText('Remover'))
    await waitFor(() => expect(h.onSetQuantity).toHaveBeenCalledWith('item-1', 0))
    confirm.mockRestore()
  })

  it('opens the card in its version when the row is tapped', () => {
    const h = handlers()
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items: [makeItem()] }} {...h} />)
    fireEvent.click(screen.getByText('Charizard ex'))
    expect(h.onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'sv03.5-199' }), 'holo')
  })

  it('invites to search when empty', () => {
    const h = handlers()
    render(<CollectionScreen quotes={[]} state={{ status: 'ready', items: [] }} {...h} />)
    fireEvent.click(screen.getByText('Buscar uma carta'))
    expect(h.onGoToSearch).toHaveBeenCalled()
  })
})
