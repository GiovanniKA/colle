import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeCard } from '../search/testCards'
import { makeItem } from '../collection/testItems'
import { SellForm } from './SellForm'

describe('SellForm', () => {
  it('registers a sale of the prefilled card', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ transaction_id: 1, realized_pl_cents: 500 })
    const onDone = vi.fn()
    render(<SellForm firstCard={makeCard()} onSubmit={onSubmit} onDone={onDone} />)
    const received = screen.getByLabelText('Recebido no total')
    fireEvent.change(received, { target: { value: '25,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    const payload = onSubmit.mock.calls[0][0]
    expect(payload.proceeds_cents).toBe(2500)
    expect(payload.sold[0].card_id).toBe('sv03.5-199')
    expect(onDone).toHaveBeenCalled()
  })

  it('shows the server error (e.g. selling more than owned) and stays open', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Você não tem tantas cópias'))
    const onDone = vi.fn()
    render(<SellForm firstCard={makeCard()} onSubmit={onSubmit} onDone={onDone} />)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.getByText(/não tem tantas cópias/)).toBeInTheDocument())
    expect(onDone).not.toHaveBeenCalled()
  })

  it('defaults the line to a version the owner actually has', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ transaction_id: 1, realized_pl_cents: 0 })
    const card = makeCard({ has_normal: true, has_holo: true })
    render(<SellForm firstCard={card} owned={[makeItem({ card_id: card.id, variant: 'holo', condition: 'SP' })]} onSubmit={onSubmit} onDone={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Recebido no total'), { target: { value: '10,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].sold[0]).toMatchObject({ variant: 'holo', condition: 'SP' })
  })

  it('cannot save with no cards', () => {
    render(<SellForm onSubmit={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })
})
