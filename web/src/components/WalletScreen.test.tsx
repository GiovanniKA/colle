import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeSummary, makeTransaction } from '../wallet/testWallet'
import { WalletScreen } from './WalletScreen'

const handlers = () => ({ onBuy: vi.fn(), onSell: vi.fn(), onRetry: vi.fn() })

describe('WalletScreen', () => {
  it('shows the total profit, its two parts and the history (cards and sealed)', () => {
    const h = handlers()
    const sealed = [{ id: 9, kind: 'buy' as const, language: 'EN' as const, quantity: 1, total_cents: 12000, realized_pl_cents: null, happened_on: '2026-08-06', place: null, product_name: "Pokemon TCG: Trainer's Toolkit (2025)" }]
    render(<WalletScreen state={{ status: 'ready', summary: makeSummary(), transactions: [makeTransaction()], history: [] }} sealedMoves={sealed} approx {...h} />)
    expect(screen.getByText('Valorização do que você tem')).toBeInTheDocument()
    expect(screen.getByText('Lucro com vendas')).toBeInTheDocument()
    expect(screen.getByText('Investido')).toBeInTheDocument()
    expect(screen.getByText(/^Compra, \d+ cartas?$/)).toBeInTheDocument()
    expect(screen.getByText('Compra, 1 lacrado')).toBeInTheDocument()
    expect(screen.getByText(/Trainer's Toolkit \(2025\) \(inglês\)/)).toBeInTheDocument()
    expect(screen.getByLabelText('aproximadamente')).toBeInTheDocument()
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
