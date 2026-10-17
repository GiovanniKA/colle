import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeTransaction } from '../wallet/testWallet'
import { TransactionItemRow } from './TransactionItemRow'

describe('TransactionItemRow', () => {
  it('a trade shows what came in, what went out (sealed too), the money received and the profit', () => {
    const tx = makeTransaction({
      is_trade: true,
      cash_cents: 0,
      cash_received_cents: 5000,
      products: [{ id: 7, kind: 'sell', language: 'EN', quantity: 1, total_cents: 55000, realized_pl_cents: 15000, product_name: 'Pokemon TCG: 151 Elite Trainer Box' }],
    })
    render(<ul><TransactionItemRow tx={tx} /></ul>)
    expect(screen.getByText('Troca')).toBeInTheDocument()
    expect(screen.getByText(/Recebi: Charizard ex/)).toBeInTheDocument()
    expect(screen.getByText('Dei: 151 Elite Trainer Box (inglês)')).toBeInTheDocument()
    expect(screen.getByText(/\+R\$\s50,00/)).toBeInTheDocument()
    expect(screen.getByText(/\+R\$\s150,00/)).toBeInTheDocument()
  })
})
