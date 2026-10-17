import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AccessError } from '../collection/api'
import { makeSummary, makeTransaction } from './testWallet'
import type { WalletApi } from './api'
import { useWallet } from './useWallet'

function fakeApi(overrides: Partial<WalletApi> = {}): WalletApi {
  return {
    summary: vi.fn(async () => makeSummary()),
    list: vi.fn(async () => [makeTransaction()]),
    history: vi.fn(async () => []),
    recordBuy: vi.fn(async () => ({ transaction_id: 2, allocated: [], fell_back_to_equal: false })),
    recordSell: vi.fn(async () => ({ transaction_id: 3, realized_pl_cents: 500 })),
    recordTrade: vi.fn(async () => ({ transaction_id: 4, realized_pl_cents: 0, fell_back_to_equal: false })),
    ...overrides,
  }
}

describe('useWallet', () => {
  it('is idle without a key', () => {
    const { result } = renderHook(() => useWallet(null, vi.fn(), fakeApi()))
    expect(result.current.state.status).toBe('idle')
  })

  it('loads summary and history with a key', async () => {
    const api = fakeApi()
    const { result } = renderHook(() => useWallet('k', vi.fn(), api))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    expect(api.summary).toHaveBeenCalledWith('k')
    if (result.current.state.status === 'ready') expect(result.current.state.transactions).toHaveLength(1)
  })

  it('reloads after a buy and after a sell', async () => {
    const api = fakeApi()
    const { result } = renderHook(() => useWallet('k', vi.fn(), api))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    await act(async () => {
      await result.current.recordBuy({ happened_on: '2026-10-06', freight_cents: 0, cash_cents: 1000, split_method: 'equal', acquired: [] })
    })
    await act(async () => {
      await result.current.recordSell({ happened_on: '2026-10-06', freight_cents: 0, proceeds_cents: 1000, sold: [] })
    })
    await waitFor(() => expect((api.summary as ReturnType<typeof vi.fn>).mock.calls.length).toBe(3))
  })

  it('locks everything when the key is refused', async () => {
    const onAccessError = vi.fn()
    renderHook(() => useWallet('k', onAccessError, fakeApi({ summary: vi.fn().mockRejectedValue(new AccessError('Chave inválida')) })))
    await waitFor(() => expect(onAccessError).toHaveBeenCalled())
  })

  it('shows an error when loading fails for another reason', async () => {
    const { result } = renderHook(() => useWallet('k', vi.fn(), fakeApi({ list: vi.fn().mockRejectedValue(new Error('offline')) })))
    await waitFor(() => expect(result.current.state.status).toBe('error'))
  })
})
