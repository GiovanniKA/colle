import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeItem } from '../collection/testItems'
import { makeQuote } from '../prices/testQuotes'
import type { ProductItem } from '../sealed/api'
import type { Product } from '../sealed/products'
import { makeCard } from '../search/testCards'
import { TradeForm } from './TradeForm'

const booster: Product = { id: 2, name: 'Pokemon TCG: Surging Sparks Booster Box', kind: 'Booster Box', set_name: 'Surging Sparks', released_on: null, image_url: null, url: null, price_usd: null, price_cents: 90000, fx_date: null }
const etb: ProductItem = {
  id: 'p-1', product_id: 1, language: 'EN', quantity: 2, cost_cents: 80000, cost_quantity: 2,
  product: { ...booster, id: 1, name: '151 Elite Trainer Box', kind: 'ETB', price_cents: 50000 },
  liga: { price_cents: 55000, collected_at: '2026-10-16', url: null },
}
vi.mock('../sealed/products', async (original) => ({ ...(await original<typeof import('../sealed/products')>()), loadProducts: async () => [booster] }))

const ok = { transaction_id: 1, realized_pl_cents: 0, fell_back_to_equal: false }

describe('TradeForm', () => {
  it('opened from an owned sealed product: it goes out at the Liga value; a card and money come in', async () => {
    const onSubmit = vi.fn().mockResolvedValue(ok)
    const onDone = vi.fn()
    render(
      <TradeForm quotes={[makeQuote({ price_cents: 30000 })]} ownedCards={[]} ownedProducts={[etb]} firstProduct={{ product: etb.product, language: 'EN' }} onSubmit={onSubmit} onDone={onDone} />,
    )
    expect(screen.getByText('151 Elite Trainer Box')).toBeInTheDocument()
    expect(screen.getByLabelText('Valor combinado')).toHaveValue('550,00')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled() // nothing received yet

    fireEvent.click(screen.getByRole('radio', { name: 'Lacrado' }))
    fireEvent.change(screen.getByPlaceholderText('Buscar lacrado para adicionar'), { target: { value: 'surging' } })
    fireEvent.click(await screen.findByRole('button', { name: /Surging Sparks Booster Box/ }))
    fireEvent.change(screen.getByLabelText('Dinheiro que recebi'), { target: { value: '50,00' } })
    expect(screen.getByText(/Custo do que recebi: R\$\s500,00/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      cash_received_cents: 5000,
      cash_paid_cents: 0,
      gave: [{ kind: 'product', item_id: 'p-1', quantity: 1, value_cents: 55000 }],
      got: [{ kind: 'product', product_id: 2, language: 'EN', quantity: 1 }],
    })
    expect(onDone).toHaveBeenCalled()
  })

  it('the value given follows the quantity until the owner types one', () => {
    render(<TradeForm quotes={[]} ownedCards={[]} ownedProducts={[etb]} firstProduct={{ product: etb.product, language: 'EN' }} onSubmit={vi.fn()} onDone={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }))
    expect(screen.getByLabelText('Valor combinado')).toHaveValue('1.100,00')
  })

  it('an owned card opened from its page goes out; one not owned comes in', () => {
    const { unmount } = render(<TradeForm quotes={[]} ownedCards={[makeItem()]} ownedProducts={[]} firstCard={makeCard()} onSubmit={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByLabelText('Valor combinado')).toBeInTheDocument() // in "O que dei"
    unmount()
    render(<TradeForm quotes={[]} ownedCards={[]} ownedProducts={[]} firstCard={makeCard()} onSubmit={vi.fn()} onDone={vi.fn()} />)
    expect(screen.queryByLabelText('Valor combinado')).not.toBeInTheDocument()
    expect(screen.getByText('Charizard ex')).toBeInTheDocument()
  })

  it('blocks money received above what was given', () => {
    render(<TradeForm quotes={[]} ownedCards={[]} ownedProducts={[etb]} firstProduct={{ product: etb.product, language: 'EN' }} onSubmit={vi.fn()} onDone={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Dinheiro que recebi'), { target: { value: '600,00' } })
    expect(screen.getByText(/passou do valor do que você deu/)).toBeInTheDocument()
  })
})
