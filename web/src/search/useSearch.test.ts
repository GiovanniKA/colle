import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ParsedQuery } from './parseQuery'
import type { SearchResult } from './searchCards'
import { makeCard } from './testCards'
import { useSearch } from './useSearch'

const found = (...names: string[]): SearchResult => ({
  cards: names.map((name, i) => makeCard({ id: `c-${i}`, name })),
  tooMany: false,
})

describe('useSearch', () => {
  it('starts idle', () => {
    const { result } = renderHook(() => useSearch(vi.fn()))
    expect(result.current.state.status).toBe('idle')
  })

  it('reports too short input without searching', () => {
    const search = vi.fn()
    const { result } = renderHook(() => useSearch(search))
    act(() => result.current.run('a'))
    expect(result.current.state.status).toBe('too_short')
    expect(search).not.toHaveBeenCalled()
  })

  it('reports empty results with the typed text', async () => {
    const { result } = renderHook(() => useSearch(async () => found()))
    act(() => result.current.run('xyzxyz'))
    await waitFor(() => expect(result.current.state).toEqual({ status: 'empty', text: 'xyzxyz' }))
  })

  it('groups results by set', async () => {
    const { result } = renderHook(() => useSearch(async () => found('Charizard ex')))
    act(() => result.current.run('charizard'))
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    const state = result.current.state
    if (state.status !== 'results') throw new Error()
    expect(state.total).toBe(1)
    expect(state.groups[0].setName).toBe('151')
  })

  it('shows an error and retries the last search', async () => {
    const search = vi
      .fn<(q: ParsedQuery) => Promise<SearchResult>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(found('Pikachu'))
    const { result } = renderHook(() => useSearch(search))
    act(() => result.current.run('pikachu'))
    await waitFor(() => expect(result.current.state.status).toBe('error'))
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    expect(search).toHaveBeenLastCalledWith({ name: 'pikachu', numberKey: null, total: null, setId: null })
  })

  it('ignores a slower earlier search that finishes last', async () => {
    let finishPikachu: (r: SearchResult) => void = () => {}
    const search = vi.fn((q: ParsedQuery) =>
      q.name === 'pikachu'
        ? new Promise<SearchResult>((resolve) => (finishPikachu = resolve))
        : Promise.resolve(found('Charizard ex')),
    )
    const { result } = renderHook(() => useSearch(search))
    act(() => result.current.run('pikachu'))
    act(() => result.current.run('charizard'))
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    await act(async () => finishPikachu(found('Pikachu')))
    const state = result.current.state
    if (state.status !== 'results') throw new Error()
    expect(state.groups[0].cards[0].name).toBe('Charizard ex')
  })

  it('shows the newest set until something is searched', async () => {
    const latest = vi.fn(async () => ({ setName: 'Pitch Black', cards: [makeCard({ name: 'Darkrai' })] }))
    const { result } = renderHook(() => useSearch(vi.fn(async () => found('Pikachu')), latest))
    act(() => result.current.browseLatest())
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    expect(result.current.state).toMatchObject({ label: 'Expansão mais recente', total: 1 })
    act(() => result.current.run('pikachu'))
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    expect(result.current.state).not.toHaveProperty('label')
  })

  it('browses a whole set when a set is chosen without a name', async () => {
    const search = vi.fn(async (_q: ParsedQuery & { setId?: string | null }) => found('Darkrai', 'Pikachu'))
    const { result } = renderHook(() => useSearch(search))
    act(() => result.current.run('', 'sv03.5'))
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    expect(search).toHaveBeenCalledWith({ name: null, numberKey: null, total: null, setId: 'sv03.5' })
    expect(result.current.state).toMatchObject({ total: 2 })
  })

  it('searches a name inside the chosen set', async () => {
    const search = vi.fn(async (_q: ParsedQuery & { setId?: string | null }) => found('Pikachu'))
    const { result } = renderHook(() => useSearch(search))
    act(() => result.current.run('pikachu', 'sv03.5'))
    await waitFor(() => expect(result.current.state.status).toBe('results'))
    expect(search).toHaveBeenCalledWith(expect.objectContaining({ name: 'pikachu', setId: 'sv03.5' }))
  })

  it('goes back to the newest set when both the name and the set are cleared', async () => {
    const search = vi.fn()
    const latest = vi.fn(async () => ({ setName: 'Pitch Black', cards: [makeCard({ name: 'Darkrai' })] }))
    const { result } = renderHook(() => useSearch(search, latest))
    act(() => result.current.run('', null))
    await waitFor(() => expect(result.current.state).toMatchObject({ label: 'Expansão mais recente' }))
    expect(search).not.toHaveBeenCalled()
  })
})
