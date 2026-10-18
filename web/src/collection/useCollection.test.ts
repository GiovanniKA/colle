import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readAccessKey, saveAccessKey } from './accessKey'
import type { PricesApi } from '../prices/api'
import { makeQuote } from '../prices/testQuotes'
import { AccessError, type CollectionApi } from './api'
import { makeItem } from './testItems'
import { collectionTotals, ownedCopies, useCollection } from './useCollection'

function fakeApi(overrides: Partial<CollectionApi> = {}): CollectionApi {
  return {
    checkAccess: vi.fn(async (key: string) => key === 'chave-certa' || key === 'chave-dois'),
    profile: vi.fn(async (key: string) => (key === 'chave-dois' ? { id: 2, name: 'Compras e Vendas' } : { id: 1, name: 'Pessoal' })),
    list: vi.fn(async () => [makeItem()]),
    add: vi.fn(async (_key, item) => makeItem({ id: 'new', card_id: item.cardId, quantity: item.quantity })),
    setQuantity: vi.fn(async (_key, id, quantity) => (quantity === 0 ? null : makeItem({ id, quantity }))),
    move: vi.fn(async (_key, id, quantity, variant, condition) => [makeItem({ id, quantity, variant, condition })]),
    ...overrides,
  }
}

function fakePrices(overrides: Partial<PricesApi> = {}): PricesApi {
  return {
    forCards: vi.fn(async () => [makeQuote()]),
    history: vi.fn(async () => []),
    captureLiga: vi.fn(async () => ({ card_id: 'sv03.5-199', name: 'Charizard ex', saved: 3, skipped: [] })),
    captureMyp: vi.fn(),
    request: vi.fn(async () => {}),
    pending: vi.fn(async () => ['base1-4']),
    ...overrides,
  }
}

const noPrices = fakePrices({ pending: vi.fn(async () => []) })

describe('useCollection', () => {
  beforeEach(() => localStorage.clear())

  it('starts locked without a remembered key', () => {
    const { result } = renderHook(() => useCollection(fakeApi(), noPrices))
    expect(result.current.state).toEqual({ status: 'locked', keyRejected: false })
  })

  it('refuses a wrong key and accepts the right one, remembering it', async () => {
    const api = fakeApi()
    const { result } = renderHook(() => useCollection(api, noPrices))
    await act(async () => {
      expect(await result.current.unlock('errada')).toBe(false)
    })
    expect(result.current.state).toEqual({ status: 'locked', keyRejected: true })
    await act(async () => {
      expect(await result.current.unlock(' chave-certa ')).toBe(true)
    })
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    expect(readAccessKey()).toBe('chave-certa')
    expect(api.list).toHaveBeenCalledWith('chave-certa')
  })

  it('loads right away with a remembered key', async () => {
    saveAccessKey('chave-certa')
    const { result } = renderHook(() => useCollection(fakeApi(), noPrices))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
  })

  it('locks again when the database refuses the remembered key', async () => {
    saveAccessKey('antiga')
    const { result } = renderHook(() => useCollection(fakeApi({ list: vi.fn().mockRejectedValue(new AccessError('Chave inválida')) }), noPrices))
    await waitFor(() => expect(result.current.state).toEqual({ status: 'locked', keyRejected: true }))
    expect(readAccessKey()).toBeNull()
  })

  it('shows an error when loading fails for another reason, and retries', async () => {
    saveAccessKey('chave-certa')
    const list = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([])
    const { result } = renderHook(() => useCollection(fakeApi({ list }), noPrices))
    await waitFor(() => expect(result.current.state.status).toBe('error'))
    act(() => {
      result.current.retry()
    })
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', items: [] }))
  })

  it('adds new items first and updates or removes existing ones', async () => {
    saveAccessKey('chave-certa')
    const { result } = renderHook(() => useCollection(fakeApi(), noPrices))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    await act(async () => {
      await result.current.add({ cardId: 'sv03.5-001', variant: 'normal', condition: 'NM', quantity: 2 })
    })
    const ids = () => (result.current.state.status === 'ready' ? result.current.state.items.map((i) => [i.id, i.quantity]) : [])
    expect(ids()).toEqual([
      ['new', 2],
      ['item-1', 1],
    ])
    await act(async () => {
      await result.current.setQuantity('item-1', 3)
    })
    expect(ids()).toEqual([
      ['new', 2],
      ['item-1', 3],
    ])
    await act(async () => {
      await result.current.setQuantity('new', 0)
    })
    expect(ids()).toEqual([['item-1', 3]])
  })

  it('can be locked by the owner (sair)', async () => {
    saveAccessKey('chave-certa')
    const { result } = renderHook(() => useCollection(fakeApi(), noPrices))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    act(() => result.current.lock())
    expect(result.current.state).toEqual({ status: 'locked', keyRejected: false })
    expect(readAccessKey()).toBeNull()
  })
})

describe('useCollection profiles', () => {
  beforeEach(() => localStorage.clear())

  it('shows the name of the open profile', async () => {
    saveAccessKey('chave-certa')
    const { result } = renderHook(() => useCollection(fakeApi(), noPrices))
    await waitFor(() => expect(result.current.profileName).toBe('Pessoal'))
  })

  it('remembers a second key and switches between both without typing again', async () => {
    saveAccessKey('chave-certa')
    const api = fakeApi()
    const { result } = renderHook(() => useCollection(api, noPrices))
    await waitFor(() => expect(result.current.profileName).toBe('Pessoal'))
    act(() => result.current.addProfile())
    expect(result.current.state).toEqual({ status: 'locked', keyRejected: false })
    expect(readAccessKey()).toBe('chave-certa') // closing the app here opens Pessoal again
    await act(async () => {
      await result.current.unlock('chave-dois')
    })
    await waitFor(() => expect(result.current.profileName).toBe('Compras e Vendas'))
    expect(result.current.profiles.map((p) => p.name)).toEqual(['Pessoal', 'Compras e Vendas'])

    act(() => result.current.switchTo(result.current.profiles[0].key))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    expect(result.current.profileName).toBe('Pessoal')
    expect(readAccessKey()).toBe('chave-certa')
    expect(api.checkAccess).toHaveBeenCalledTimes(1) // only when typed
  })

  it('leaving one profile opens the next saved one', async () => {
    saveAccessKey('chave-dois')
    saveAccessKey('chave-certa')
    const { result } = renderHook(() => useCollection(fakeApi(), noPrices))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    act(() => result.current.lock())
    await waitFor(() => expect(result.current.profileName).toBe('Compras e Vendas'))
    expect(result.current.profiles.map((p) => p.key)).toEqual(['chave-dois'])
  })
})

describe('useCollection prices', () => {
  beforeEach(() => saveAccessKey('chave-certa'))

  it('keeps the collection working when price requests fail', async () => {
    const { result } = renderHook(() => useCollection(fakeApi(), fakePrices({ pending: vi.fn().mockRejectedValue(new Error('no table')) })))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    expect(result.current.pending).toEqual([])
  })

  it('saves a Liga capture', async () => {
    const prices = fakePrices()
    const { result } = renderHook(() => useCollection(fakeApi(), prices))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    const capture = { set_name: '151', number: '199', url: 'u', prices: {} }
    await act(async () => {
      expect(await result.current.captureLiga(capture)).toEqual({ card_id: 'sv03.5-199', name: 'Charizard ex', saved: 3, skipped: [] })
    })
    expect(prices.captureLiga).toHaveBeenCalledWith('chave-certa', capture)
  })

  it('loads pending price requests and adds new ones', async () => {
    const prices = fakePrices()
    const { result } = renderHook(() => useCollection(fakeApi(), prices))
    await waitFor(() => expect(result.current.pending).toEqual(['base1-4']))
    act(() => result.current.requestPrice('sv03.5-199'))
    expect(result.current.pending).toEqual(['base1-4', 'sv03.5-199'])
    expect(prices.request).toHaveBeenCalledWith('chave-certa', 'sv03.5-199')
  })

  it('drops a failed request from pending but never retries it in the same visit', async () => {
    const prices = fakePrices({ pending: vi.fn(async () => []), request: vi.fn().mockRejectedValue(new Error('x')) })
    const { result } = renderHook(() => useCollection(fakeApi(), prices))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    act(() => result.current.requestPrice('sv03.5-199'))
    await waitFor(() => expect(result.current.pending).toEqual([]))
    act(() => result.current.requestPrice('sv03.5-199'))
    expect(prices.request).toHaveBeenCalledTimes(1)
  })
})

describe('collection helpers', () => {
  const items = [makeItem({ quantity: 2 }), makeItem({ id: 'b', variant: 'reverse', quantity: 1 }), makeItem({ id: 'c', card_id: 'x' })]

  it('counts copies and different cards', () => {
    expect(collectionTotals(items)).toEqual({ copies: 4, cards: 2 })
  })

  it('finds the copies of one card', () => {
    expect(ownedCopies({ status: 'ready', items }, 'sv03.5-199').map((i) => i.id)).toEqual(['item-1', 'b'])
    expect(ownedCopies({ status: 'loading' }, 'sv03.5-199')).toEqual([])
  })
})

describe('normalizeKey', () => {
  it('undoes what phone keyboards do to the key', async () => {
    const { normalizeKey } = await import('./useCollection')
    expect(normalizeKey(' 3F9a2–c81d0—77be4-1a6f9 ')).toBe('3f9a2-c81d0-77be4-1a6f9')
  })
})
