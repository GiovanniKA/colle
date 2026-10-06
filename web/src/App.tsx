import { useEffect, useState } from 'react'
import { CardFull } from './components/CardFull'
import { CardSheet } from './components/CardSheet'
import { Results } from './components/Results'
import { SearchBar } from './components/SearchBar'
import type { CardResult } from './search/types'
import { useSearch } from './search/useSearch'
import { useViewMode } from './search/useViewMode'

type Detail = { card: CardResult; full: boolean } | null

export default function App() {
  const { state, run, retry } = useSearch()
  const [viewMode, setViewMode] = useViewMode()
  const [detail, setDetail] = useState<Detail>(null)

  useEffect(() => {
    if (!detail) return
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setDetail(null)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [detail])

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-4 pb-16">
      <header className="sticky top-0 z-10 -mx-4 bg-bg px-4 pt-5 pb-4">
        <h1 className="mb-3 font-display text-3xl font-bold tracking-tight">Minhas Cartinhas</h1>
        <SearchBar onSearch={run} />
      </header>
      <main>
        <Results
          state={state}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onRetry={retry}
          onSelect={(card) => setDetail({ card, full: false })}
        />
      </main>
      {detail && !detail.full && (
        <CardSheet
          card={detail.card}
          onClose={() => setDetail(null)}
          onExpand={() => setDetail({ card: detail.card, full: true })}
        />
      )}
      {detail?.full && <CardFull card={detail.card} onBack={() => setDetail(null)} />}
    </div>
  )
}
