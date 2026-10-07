import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { PricesApi } from './api'
import { makeQuote } from './testQuotes'
import { usePriceBook } from './usePriceBook'

function fakeApi(overrides: Partial<PricesApi> = {}): PricesApi {
  return {
    forCards: vi.fn(async (_key: string, ids: string[]) => ids.map((id) => makeQuote({ card_id: id }))),
    history: vi.fn(async () => []),
    captureLiga: vi.fn(),
    captureMyp: vi.fn(),
    request: vi.fn(),
    pending: vi.fn(async () => []),
    ...overrides,
  }
}

describe('usePriceBook', () => {
  it('fetches each card once and keeps the prices', async () => {
    const api = fakeApi()
    const { result } = renderHook(() => usePriceBook('chave', api))
    act(() => result.current.ensure(['a', 'b']))
    await waitFor(() => expect(result.current.quotes).toHaveLength(2))
    act(() => result.current.ensure(['a', 'b', 'c']))
    await waitFor(() => expect(result.current.quotes).toHaveLength(3))
    expect(api.forCards).toHaveBeenNthCalledWith(2, 'chave', ['c'])
    expect(result.current.byCard.a[0].card_id).toBe('a')
  })

  it('refresh asks again and replaces the card prices', async () => {
    let cents = 100
    const api = fakeApi({ forCards: vi.fn(async (_k: string, ids: string[]) => ids.map((id) => makeQuote({ card_id: id, price_cents: cents }))) })
    const { result } = renderHook(() => usePriceBook('chave', api))
    act(() => result.current.ensure(['a']))
    await waitFor(() => expect(result.current.byCard.a?.[0].price_cents).toBe(100))
    cents = 200
    act(() => result.current.refresh(['a']))
    await waitFor(() => expect(result.current.byCard.a[0].price_cents).toBe(200))
    expect(result.current.quotes).toHaveLength(1)
  })

  it('does nothing without a key, and tries again after a failure', async () => {
    const api = fakeApi({ forCards: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([]) })
    const { result, rerender } = renderHook(({ k }) => usePriceBook(k, api), { initialProps: { k: null as string | null } })
    act(() => result.current.ensure(['a']))
    expect(api.forCards).not.toHaveBeenCalled()
    rerender({ k: 'chave' })
    act(() => result.current.ensure(['a']))
    await waitFor(() => expect(api.forCards).toHaveBeenCalledTimes(1))
    await act(async () => {})
    act(() => result.current.ensure(['a']))
    await waitFor(() => expect(api.forCards).toHaveBeenCalledTimes(2))
  })
})
