import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readAccessKey, saveAccessKey } from './accessKey'
import { AccessError, type CollectionApi } from './api'
import { makeItem } from './testItems'
import { collectionTotals, ownedCopies, useCollection } from './useCollection'

function fakeApi(overrides: Partial<CollectionApi> = {}): CollectionApi {
  return {
    checkAccess: vi.fn(async (key: string) => key === 'chave-certa'),
    list: vi.fn(async () => [makeItem()]),
    add: vi.fn(async (_key, item) => makeItem({ id: 'new', card_id: item.cardId, quantity: item.quantity })),
    setQuantity: vi.fn(async (_key, id, quantity) => (quantity === 0 ? null : makeItem({ id, quantity }))),
    ...overrides,
  }
}

describe('useCollection', () => {
  beforeEach(() => saveAccessKey(null))

  it('starts locked without a remembered key', () => {
    const { result } = renderHook(() => useCollection(fakeApi()))
    expect(result.current.state).toEqual({ status: 'locked', keyRejected: false })
  })

  it('refuses a wrong key and accepts the right one, remembering it', async () => {
    const api = fakeApi()
    const { result } = renderHook(() => useCollection(api))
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
    const { result } = renderHook(() => useCollection(fakeApi()))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
  })

  it('locks again when the database refuses the remembered key', async () => {
    saveAccessKey('antiga')
    const { result } = renderHook(() => useCollection(fakeApi({ list: vi.fn().mockRejectedValue(new AccessError('Chave inválida')) })))
    await waitFor(() => expect(result.current.state).toEqual({ status: 'locked', keyRejected: true }))
    expect(readAccessKey()).toBeNull()
  })

  it('shows an error when loading fails for another reason, and retries', async () => {
    saveAccessKey('chave-certa')
    const list = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([])
    const { result } = renderHook(() => useCollection(fakeApi({ list })))
    await waitFor(() => expect(result.current.state.status).toBe('error'))
    act(() => {
      result.current.retry()
    })
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', items: [] }))
  })

  it('adds new items first and updates or removes existing ones', async () => {
    saveAccessKey('chave-certa')
    const { result } = renderHook(() => useCollection(fakeApi()))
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
    const { result } = renderHook(() => useCollection(fakeApi()))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    act(() => result.current.lock())
    expect(result.current.state).toEqual({ status: 'locked', keyRejected: false })
    expect(readAccessKey()).toBeNull()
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
