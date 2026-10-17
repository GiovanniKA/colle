import { useCallback, useRef, useState } from 'react'
import { groupBySet, type SetGroup } from './groupBySet'
import { parseQuery } from './parseQuery'
import { latestSetCards, searchCards, type SearchQuery, type SearchResult } from './searchCards'

export type SearchState =
  | { status: 'idle' }
  | { status: 'too_short' }
  | { status: 'loading' }
  | { status: 'empty'; text: string }
  | { status: 'error' }
  | { status: 'results'; groups: SetGroup[]; total: number; tooMany: boolean; label?: string }

export function useSearch(search: (q: SearchQuery) => Promise<SearchResult> = searchCards, latest = latestSetCards) {
  const [state, setState] = useState<SearchState>({ status: 'idle' })
  const latestRequest = useRef(0)
  const lastInput = useRef<{ input: string; setId: string | null }>({ input: '', setId: null })

  /** The newest set, shown before anything is typed (a search typed meanwhile wins). */
  const browseLatest = useCallback(() => {
    const request = ++latestRequest.current
    latest().then(
      ({ cards }) => {
        // The group title below already names the set.
        if (request === latestRequest.current && cards.length)
          setState({ status: 'results', groups: groupBySet(cards), total: cards.length, tooMany: false, label: 'Expansão mais recente' })
      },
      () => {}, // nice to have: the empty search box still works
    )
  }, [latest])

  /** A typed search, a chosen set, or both (a name inside that set). Neither: back to the newest set. */
  const run = useCallback(
    (input: string, setId: string | null = null) => {
      lastInput.current = { input, setId }
      if (!input.trim() && !setId) return browseLatest()
      const request = ++latestRequest.current
      const parsed = input.trim() ? parseQuery(input) : { name: null, numberKey: null, total: null }
      if ('error' in parsed) {
        setState({ status: 'too_short' })
        return
      }
      setState({ status: 'loading' })
      search({ ...parsed, setId }).then(
        ({ cards, tooMany }) => {
          if (request !== latestRequest.current) return
          setState(
            cards.length === 0
              ? { status: 'empty', text: input.trim() }
              : { status: 'results', groups: groupBySet(cards), total: cards.length, tooMany },
          )
        },
        () => {
          if (request === latestRequest.current) setState({ status: 'error' })
        },
      )
    },
    [search, browseLatest],
  )

  const retry = useCallback(() => run(lastInput.current.input, lastInput.current.setId), [run])

  return { state, run, retry, browseLatest }
}
