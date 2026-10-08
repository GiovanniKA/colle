import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeCard } from '../search/testCards'
import { makeQuote } from '../prices/testQuotes'
import { BuyForm } from './BuyForm'

describe('BuyForm', () => {
  it('registers a simple buy of the prefilled card', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ transaction_id: 1, allocated: [], fell_back_to_equal: false })
    const onDone = vi.fn()
    render(<BuyForm quotes={[makeQuote()]} firstCard={makeCard()} onSubmit={onSubmit} onDone={onDone} />)
    fireEvent.change(screen.getByLabelText('Valor pago'), { target: { value: '100,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    const payload = onSubmit.mock.calls[0][0]
    expect(payload.cash_cents).toBe(10000)
    expect(payload.acquired[0].card_id).toBe('sv03.5-199')
    expect(onDone).toHaveBeenCalled()
  })

  it('blocks a manual split that does not sum to the total', async () => {
    render(<BuyForm quotes={[]} firstCard={makeCard()} onSubmit={vi.fn()} onDone={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Valor pago'), { target: { value: '100,00' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Eu informo' }))
    // Card cost left at 0, total 10000 → mismatch.
    expect(screen.getByText(/precisa bater com o total/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })

  it('cannot save with no acquired cards', () => {
    render(<BuyForm quotes={[]} onSubmit={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })

  it('in trade mode, asks for the cards given before saving', () => {
    render(<BuyForm quotes={[]} firstCard={makeCard()} onSubmit={vi.fn()} onDone={vi.fn()} trade />)
    expect(screen.getByText('Registrar troca')).toBeInTheDocument()
    expect(screen.getByText('Cartas que recebi')).toBeInTheDocument()
    expect(screen.getByLabelText('Volta que paguei')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled() // nothing given yet
  })
})
