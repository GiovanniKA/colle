import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeSummary, makeTransaction } from '../wallet/testWallet'
import { WalletScreen } from './WalletScreen'

const handlers = () => ({ onBuy: vi.fn(), onSell: vi.fn(), onRetry: vi.fn() })

describe('WalletScreen', () => {
  it('shows the profit with both parts, totals and history', () => {
    const h = handlers()
    render(<WalletScreen state={{ status: 'ready', summary: makeSummary(), transactions: [makeTransaction()], history: [] }} {...h} />)
    expect(screen.getByText(/realizado .* não realizado/)).toBeInTheDocument()
    expect(screen.getByText(/Investido/)).toBeInTheDocument()
    expect(screen.getByText("Valor de mercado")).toBeInTheDocument()
    expect(screen.getByText('Compra')).toBeInTheDocument()
  })

  it('invites movements from the empty history', () => {
    const h = handlers()
    render(<WalletScreen state={{ status: 'ready', summary: makeSummary(), transactions: [], history: [] }} {...h} />)
    expect(screen.getByText('Nenhuma movimentação ainda.')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Registrar compra'))
    expect(h.onBuy).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Registrar venda'))
    expect(h.onSell).toHaveBeenCalled()
  })

  it('asks for the key when idle', () => {
    render(<WalletScreen state={{ status: 'idle' }} {...handlers()} />)
    expect(screen.getByText(/Entre com sua chave/)).toBeInTheDocument()
  })
})
