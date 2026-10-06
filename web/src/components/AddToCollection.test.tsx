import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeItem } from '../collection/testItems'
import { makeCard } from '../search/testCards'
import { AddToCollection } from './AddToCollection'

const reverseCard = makeCard({ id: 'sv03.5-001', name: 'Bulbasaur', has_normal: true, has_holo: false, has_reverse: true })

function setup(props: Partial<Parameters<typeof AddToCollection>[0]> = {}) {
  const onAdd = vi.fn().mockResolvedValue({})
  const onGoToCollection = vi.fn()
  render(<AddToCollection card={reverseCard} owned={[]} status="ready" onAdd={onAdd} onGoToCollection={onGoToCollection} {...props} />)
  return { onAdd, onGoToCollection }
}

describe('AddToCollection', () => {
  it('offers only the versions the card has, with the first one and NM chosen', () => {
    setup()
    expect(screen.getByLabelText('Normal')).toBeChecked()
    expect(screen.getByLabelText('Reverse')).not.toBeChecked()
    expect(screen.queryByLabelText('Foil')).toBeNull()
    expect(screen.getByLabelText('NM')).toBeChecked()
  })

  it('adds the chosen version, condition and quantity', async () => {
    const { onAdd } = setup()
    fireEvent.click(screen.getByLabelText('Reverse'))
    fireEvent.click(screen.getByLabelText('SP'))
    fireEvent.click(screen.getByLabelText('Aumentar'))
    fireEvent.click(screen.getByText('Adicionar'))
    await waitFor(() => expect(screen.getByText(/Adicionada à coleção/)).toBeInTheDocument())
    expect(onAdd).toHaveBeenCalledWith({ cardId: 'sv03.5-001', variant: 'reverse', condition: 'SP', quantity: 2 })
  })

  it('says when adding failed', async () => {
    setup({ onAdd: vi.fn().mockRejectedValue(new Error('offline')) })
    fireEvent.click(screen.getByText('Adicionar'))
    await waitFor(() => expect(screen.getByText(/Não deu para adicionar/)).toBeInTheDocument())
  })

  it('lists the copies already owned', () => {
    setup({ owned: [makeItem({ variant: 'reverse', condition: 'NM', quantity: 2 })] })
    expect(screen.getByText('2×').parentElement).toHaveTextContent('2× Reverse · NM')
  })

  it('asks for the key when the collection is locked', () => {
    const { onGoToCollection } = setup({ status: 'locked' })
    expect(screen.queryByText('Adicionar')).toBeNull()
    fireEvent.click(screen.getByText('Coleção'))
    expect(onGoToCollection).toHaveBeenCalled()
  })

  it('waits for the collection to load before offering the form', () => {
    setup({ status: 'loading' })
    expect(screen.queryByText('Adicionar')).toBeNull()
    expect(screen.getByText(/Carregando/)).toBeInTheDocument()
  })

  it('explains when the catalog has no versions for the card', () => {
    setup({ card: makeCard({ has_holo: false }) })
    expect(screen.getByText(/não informa as versões/)).toBeInTheDocument()
  })
})
