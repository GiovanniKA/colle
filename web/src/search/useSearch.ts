import { useCallback, useRef, useState } from 'react'
import { groupBySet, type SetGroup } from './groupBySet'
import { parseQuery, type ParsedQuery } from './parseQuery'
import { searchCards, type SearchResult } from './searchCards'

export type SearchState =
  | { status: 'idle' }
  | { status: 'too_short' }
  | { status: 'loading' }
  | { status: 'empty'; text: string }
  | { status: 'error' }
  | { status: 'results'; groups: SetGroup[]; total: number; tooMany: boolean }

export function useSearch(search: (q: ParsedQuery) => Promise<SearchResult> = searchCards) {
  const [state, setState] = useState<SearchState>({ status: 'idle' })
  const latestRequest = useRef(0)
  const lastInput = useRef('')

  const run = useCallback(
    (input: string) => {
      lastInput.current = input
      const request = ++latestRequest.current
      const parsed = parseQuery(input)
      if ('error' in parsed) {
        setState({ status: 'too_short' })
        return
      }
      setState({ status: 'loading' })
      search(parsed).then(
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
    [search],
  )

  const retry = useCallback(() => run(lastInput.current), [run])

  return { state, run, retry }
}
