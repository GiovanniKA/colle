import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeQuote } from '../prices/testQuotes'
import { makeCard } from '../search/testCards'
import { PricePanel } from './PricePanel'

const card = makeCard()

describe('PricePanel', () => {
  it('shows the Liga lowest price per condition of the latest collection', () => {
    const quotes = [
      makeQuote({ condition: 'NM', price_cents: 300000, collected_at: '2026-10-11T12:00:00Z' }),
      makeQuote({ condition: 'D', price_cents: 135000, collected_at: '2026-10-11T12:00:00Z' }),
      makeQuote({ condition: 'SP', price_cents: 1, collected_at: '2026-10-04T12:00:00Z' }), // older collection
      makeQuote({ condition: null, price_cents: 135000 }),
    ]
    render(<PricePanel card={card} quotes={quotes} ready onRequest={vi.fn()} />)
    const list = screen.getByRole('list', { name: /Liga, .* por condição/ })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent?.replace(/\s/g, ' '))).toEqual([
      'NM R$ 3.000,00',
      'D R$ 1.350,00',
    ])
    expect(screen.getByText(/menor, todas as condições/)).toBeInTheDocument()
  })

  it('asks the Mac for a card with no Liga price and shows it as pending', () => {
    const onRequest = vi.fn()
    const { rerender } = render(<PricePanel card={card} quotes={[]} ready onRequest={onRequest} />)
    expect(onRequest).toHaveBeenCalledWith(card.id)
    rerender(<PricePanel card={card} quotes={[]} ready pending={[card.id]} onRequest={onRequest} />)
    expect(onRequest).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Pendente: buscando na Liga')).toBeInTheDocument()
    expect(screen.getByText('Ver na Liga agora')).toHaveAttribute('href', expect.stringContaining('ligapokemon.com.br'))
  })

  it('does not ask when there is a Liga price, or before the key is in', () => {
    const onRequest = vi.fn()
    render(<PricePanel card={card} quotes={[makeQuote()]} ready onRequest={onRequest} />)
    render(<PricePanel card={card} quotes={[]} ready={false} onRequest={onRequest} />)
    expect(onRequest).not.toHaveBeenCalled()
  })
})
