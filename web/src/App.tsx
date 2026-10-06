import { useEffect, useRef, useState } from 'react'
import { AddToCollection } from './components/AddToCollection'
import { CardFull } from './components/CardFull'
import { CardSheet } from './components/CardSheet'
import { CollectionScreen } from './components/CollectionScreen'
import { Results } from './components/Results'
import { SearchBar } from './components/SearchBar'
import { TabBar, type Tab } from './components/TabBar'
import { collectionTotals, ownedCopies, useCollection } from './collection/useCollection'
import type { CardResult } from './search/types'
import { useSearch } from './search/useSearch'
import { useViewMode } from './search/useViewMode'

type Detail = { card: CardResult; full: boolean } | null

export default function App() {
  const { state, run, retry } = useSearch()
  const [viewMode, setViewMode] = useViewMode()
  const [detail, setDetail] = useState<Detail>(null)
  const [tab, setTab] = useState<Tab>('search')
  const collection = useCollection()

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

  const select = (card: CardResult) => setDetail({ card, full: false })
  // Both tabs share the window scroll, so each one remembers where it was.
  const scrollByTab = useRef<Record<Tab, number>>({ search: 0, collection: 0 })
  const goTo = (next: Tab) => {
    setDetail(null)
    if (next === tab) return
    scrollByTab.current[tab] = window.scrollY
    setTab(next)
    requestAnimationFrame(() => window.scrollTo(0, scrollByTab.current[next]))
  }
  const owned = detail ? ownedCopies(collection.state, detail.card.id) : []
  const collectionCount = collection.state.status === 'ready' ? collectionTotals(collection.state.items).copies : null

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-4 pb-28">
      {/* Both tabs stay mounted so the search keeps its results while you look at the collection. */}
      <div hidden={tab !== 'search'}>
        <header className="sticky top-0 z-10 -mx-4 bg-bg px-4 pt-5 pb-4">
          <h1 className="mb-3 font-display text-3xl font-bold tracking-tight">Minhas Cartinhas</h1>
          <SearchBar onSearch={run} />
        </header>
        <main>
          <Results state={state} viewMode={viewMode} onViewModeChange={setViewMode} onRetry={retry} onSelect={select} />
        </main>
      </div>
      <div hidden={tab !== 'collection'}>
        <header className="pt-5 pb-4">
          <h1 className="font-display text-3xl font-bold tracking-tight">Minha coleção</h1>
        </header>
        <main>
          <CollectionScreen
            state={collection.state}
            onUnlock={collection.unlock}
            onSetQuantity={collection.setQuantity}
            onRetry={collection.retry}
            onLock={collection.lock}
            onSelect={select}
            onGoToSearch={() => goTo('search')}
          />
        </main>
      </div>
      <TabBar tab={tab} onChange={goTo} collectionCount={collectionCount} />
      {detail && !detail.full && (
        <CardSheet
          card={detail.card}
          ownedCopies={owned.reduce((sum, item) => sum + item.quantity, 0)}
          onClose={() => setDetail(null)}
          onExpand={() => setDetail({ card: detail.card, full: true })}
        />
      )}
      {detail?.full && (
        <CardFull card={detail.card} onBack={() => setDetail(null)}>
          <AddToCollection
            key={`${detail.card.id}-${collection.state.status}`}
            card={detail.card}
            owned={owned}
            status={collection.state.status}
            onAdd={collection.add}
            onGoToCollection={() => goTo('collection')}
          />
        </CardFull>
      )}
    </div>
  )
}
