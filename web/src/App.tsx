import { useEffect, useRef, useState } from 'react'
import { AddToCollection } from './components/AddToCollection'
import { BuyForm } from './components/BuyForm'
import { SellForm } from './components/SellForm'
import { WalletScreen } from './components/WalletScreen'
import { LigaCaptureBanner } from './components/LigaCaptureBanner'
import { PricePanel } from './components/PricePanel'
import { CardFull } from './components/CardFull'
import { CardSheet } from './components/CardSheet'
import { CollectionScreen } from './components/CollectionScreen'
import { Results } from './components/Results'
import { SearchBar } from './components/SearchBar'
import { TabBar, type Tab } from './components/TabBar'
import { collectionTotals, ownedCopies, useCollection } from './collection/useCollection'
import { useWallet } from './wallet/useWallet'
import { usePriceBook } from './prices/usePriceBook'
import { readLigaCapture } from './prices/liga'
import type { LigaCapture } from './prices/types'
import type { CardResult } from './search/types'
import type { Variant } from './search/versionChips'
import { useSearch } from './search/useSearch'
import { useViewMode } from './search/useViewMode'
import { NO_FILTERS, type Filters } from './search/filters'

type Detail = { card: CardResult; full: boolean; variant?: Variant } | null
type MovementForm = { kind: 'buy' | 'sell'; card?: CardResult } | null

export default function App() {
  const { state, run, retry } = useSearch()
  const [viewMode, setViewMode] = useViewMode()
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  // A new search keeps the chosen order but clears the filters (they depend on what was found).
  const search = (text: string) => {
    setFilters((f) => ({ ...NO_FILTERS, sort: f.sort }))
    run(text)
  }
  const [detail, setDetail] = useState<Detail>(null)
  const [form, setForm] = useState<MovementForm>(null)
  const [tab, setTab] = useState<Tab>(() => (readLigaCapture(window.location.hash) ? 'collection' : 'search'))
  const collection = useCollection()
  const wallet = useWallet(collection.key, collection.lock)
  const priceBook = usePriceBook(collection.key)
  const { ensure: ensurePrices, refresh: refreshPrices } = priceBook

  // Prices of what is on screen: the collection, the search results and the open card.
  useEffect(() => {
    if (collection.state.status === 'ready') ensurePrices(collection.state.items.map((i) => i.card_id))
  }, [collection.state, ensurePrices])
  useEffect(() => {
    if (state.status === 'results') ensurePrices(state.groups.flatMap((g) => g.cards.map((c) => c.id)))
  }, [state, ensurePrices, collection.key])

  const [ligaCapture, setLigaCapture] = useState<{ capture: LigaCapture; id: number } | null>(() => {
    const capture = readLigaCapture(window.location.hash)
    return capture && { capture, id: Date.now() }
  })
  useEffect(() => {
    const onHash = () => {
      const capture = readLigaCapture(window.location.hash)
      setLigaCapture(capture && { capture, id: Date.now() })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const closeLigaCapture = () => {
    setLigaCapture(null)
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }

  const overlayOpen = detail !== null || form !== null
  useEffect(() => {
    if (!overlayOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setDetail(null)
      setForm(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [overlayOpen])

  const select = (card: CardResult, variant?: Variant) => {
    ensurePrices([card.id])
    setDetail({ card, full: false, variant })
  }
  const captureLiga = async (capture: LigaCapture) => {
    const result = await collection.captureLiga(capture)
    refreshPrices([result.card_id])
    return result
  }
  const scrollByTab = useRef<Record<Tab, number>>({ search: 0, collection: 0, wallet: 0 })
  const goTo = (next: Tab) => {
    setDetail(null)
    if (next === tab) return
    scrollByTab.current[tab] = window.scrollY
    setTab(next)
    requestAnimationFrame(() => window.scrollTo(0, scrollByTab.current[next]))
  }
  // After a movement, refresh the collection (quantities/costs) too.
  const afterMovement = () => {
    setForm(null)
    collection.retry()
    if (collection.state.status === 'ready') refreshPrices(collection.state.items.map((i) => i.card_id))
  }
  const startMovement = (kind: 'buy' | 'sell', card?: CardResult) => {
    setDetail(null)
    setForm({ kind, card })
    setTab('wallet')
  }

  const owned = detail ? ownedCopies(collection.state, detail.card.id) : []
  const collectionCount = collection.state.status === 'ready' ? collectionTotals(collection.state.items).copies : null

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-4 pb-28">
      <div hidden={tab !== 'search'}>
        <header className="sticky top-0 z-10 -mx-4 bg-bg px-4 pt-5 pb-4">
          <h1 className="mb-3 text-lg font-extrabold tracking-tight">Minhas Cartinhas</h1>
          <SearchBar onSearch={search} />
        </header>
        <main>
          <Results state={state} viewMode={viewMode} onViewModeChange={setViewMode} onRetry={retry} onSelect={select} prices={priceBook.byCard} filters={filters} onFiltersChange={setFilters} />
        </main>
      </div>
      <div hidden={tab !== 'collection'}>
        <header className="pt-5 pb-4">
          <h1 className="text-2xl font-extrabold tracking-tight">Minha coleção</h1>
        </header>
        <main>
          <CollectionScreen
            state={collection.state}
            quotes={priceBook.quotes}
            onUnlock={collection.unlock}
            onSetQuantity={collection.setQuantity}
            onRetry={collection.retry}
            onLock={collection.lock}
            onSelect={select}
            onGoToSearch={() => goTo('search')}
          />
        </main>
      </div>
      <div hidden={tab !== 'wallet'}>
        <header className="pt-5 pb-4">
          <h1 className="text-2xl font-extrabold tracking-tight">Carteira</h1>
        </header>
        <main>
          <WalletScreen state={wallet.state} onBuy={() => startMovement('buy')} onSell={() => startMovement('sell')} onRetry={wallet.reload} />
        </main>
      </div>

      <TabBar tab={tab} onChange={goTo} collectionCount={collectionCount} />

      {detail && !detail.full && (
        <CardSheet
          card={detail.card}
          ownedCopies={owned.reduce((sum, item) => sum + item.quantity, 0)}
          onClose={() => setDetail(null)}
          onExpand={() => setDetail({ ...detail, full: true })}
          quotes={collection.key ? priceBook.byCard[detail.card.id] : undefined}
          variant={detail.variant}
        />
      )}
      {detail?.full && (
        <CardFull card={detail.card} variant={detail.variant} onBack={() => setDetail(null)}>
          <AddToCollection
            key={`${detail.card.id}-${collection.state.status}`}
            card={detail.card}
            owned={owned}
            status={collection.state.status}
            onAdd={collection.add}
            onGoToCollection={() => goTo('collection')}
          />
          {collection.state.status !== 'locked' && (
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => startMovement('buy', detail.card)} className="flex-1 rounded-xl bg-accent px-4 py-3 font-bold text-on-accent">
                Registrar compra
              </button>
              <button type="button" onClick={() => startMovement('sell', detail.card)} className="flex-1 rounded-xl border border-border px-4 py-3 font-bold text-accent">
                Registrar venda
              </button>
            </div>
          )}
          <PricePanel
            card={detail.card}
            quotes={priceBook.quotes}
            ready={collection.state.status === 'ready'}
            pending={collection.pending}
            onRequest={collection.requestPrice}
            accessKey={collection.key}
            variant={detail.variant}
          />
        </CardFull>
      )}

      {form?.kind === 'buy' && (
        <BuyForm quotes={priceBook.quotes} onCards={ensurePrices} firstCard={form.card} onSubmit={wallet.recordBuy} onDone={afterMovement} />
      )}
      {form?.kind === 'sell' && (
        <SellForm
          firstCard={form.card}
          owned={form.card ? ownedCopies(collection.state, form.card.id) : []}
          onSubmit={wallet.recordSell}
          onDone={afterMovement}
        />
      )}

      {ligaCapture && (
        <LigaCaptureBanner
          key={ligaCapture.id}
          capture={ligaCapture.capture}
          collectionStatus={collection.state.status}
          onSave={captureLiga}
          onDone={closeLigaCapture}
        />
      )}
    </div>
  )
}
