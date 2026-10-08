import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
    expect(screen.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Reverse' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByRole('radio', { name: 'Foil' })).toBeNull()
    expect(screen.getByRole('radio', { name: 'NM' })).toHaveAttribute('aria-checked', 'true')
  })

  it('adds the chosen version, condition and quantity', async () => {
    const { onAdd } = setup()
    fireEvent.click(screen.getByRole('radio', { name: 'Reverse' }))
    fireEvent.click(screen.getByRole('radio', { name: 'SP' }))
    fireEvent.click(screen.getByLabelText('Aumentar'))
    fireEvent.click(screen.getByText('Adicionar à coleção'))
    await waitFor(() => expect(screen.getByText(/Adicionada à coleção/)).toBeInTheDocument())
    expect(onAdd).toHaveBeenCalledWith({ cardId: 'sv03.5-001', variant: 'reverse', condition: 'SP', quantity: 2 })
  })

  it('says when adding failed', async () => {
    setup({ onAdd: vi.fn().mockRejectedValue(new Error('offline')) })
    fireEvent.click(screen.getByText('Adicionar à coleção'))
    await waitFor(() => expect(screen.getByText(/Não deu para adicionar/)).toBeInTheDocument())
  })

  it('lists the copies already owned and changes their quantity', () => {
    const onSetQuantity = vi.fn().mockResolvedValue(undefined)
    setup({ owned: [makeItem({ variant: 'reverse', condition: 'NM', quantity: 2 })], onSetQuantity })
    expect(screen.getByText('Na sua coleção: 2')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(/^NM/) // the item's card has a single version
    fireEvent.click(screen.getAllByLabelText('Diminuir')[0])
    expect(onSetQuantity).toHaveBeenCalledWith(expect.any(String), 1)
  })

  it('asks before removing the last copy', () => {
    const onSetQuantity = vi.fn().mockResolvedValue(undefined)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    setup({ owned: [makeItem({ quantity: 1 })], onSetQuantity })
    fireEvent.click(screen.getByLabelText('Remover'))
    expect(onSetQuantity).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    fireEvent.click(screen.getByLabelText('Remover'))
    expect(onSetQuantity).toHaveBeenCalledWith('item-1', 0)
    confirm.mockRestore()
  })

  it('sends "Comprei" and "Vendi" to the movement forms', () => {
    const onBuy = vi.fn()
    const onSell = vi.fn()
    setup({ owned: [makeItem({ quantity: 1 })], onBuy, onSell })
    fireEvent.click(screen.getByRole('radio', { name: 'Vendi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar venda' }))
    expect(onSell).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: 'Comprei' }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar compra' }))
    expect(onBuy).toHaveBeenCalled()
  })

  it('asks for the key when the collection is locked', () => {
    const { onGoToCollection } = setup({ status: 'locked' })
    expect(screen.queryByText('Adicionar à coleção')).toBeNull()
    fireEvent.click(screen.getByText('Coleção'))
    expect(onGoToCollection).toHaveBeenCalled()
  })

  it('waits for the collection to load before offering the form', () => {
    setup({ status: 'loading' })
    expect(screen.queryByText('Adicionar à coleção')).toBeNull()
    expect(screen.getByText(/Carregando/)).toBeInTheDocument()
  })

  it('explains when the catalog has no versions for the card', () => {
    setup({ card: makeCard({ has_holo: false }) })
    expect(screen.getByText(/não informa as versões/)).toBeInTheDocument()
  })

  it('edits an owned line: some copies to another condition', async () => {
    const onMove = vi.fn().mockResolvedValue(undefined)
    const owned = [makeItem({ id: 'i1', card: reverseCard, card_id: reverseCard.id, variant: 'normal', condition: 'NM', quantity: 3 })]
    setup({ owned, onMove })
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    const save = screen.getByRole('button', { name: 'Salvar' })
    expect(save).toBeDisabled() // nothing changed yet
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Nova condição' })).getByRole('radio', { name: 'SP' }))
    const editStepper = screen.getAllByRole('group', { name: 'Quantidade de Bulbasaur' })[0] // the add form's comes after
    fireEvent.click(within(editStepper).getByLabelText('Diminuir'))
    fireEvent.click(within(editStepper).getByLabelText('Diminuir'))
    fireEvent.click(save)
    await waitFor(() => expect(onMove).toHaveBeenCalledWith('i1', 1, 'normal', 'SP'))
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
  })
})
