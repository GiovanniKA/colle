import { useCallback, useEffect, useRef, useState } from 'react'
import { AddToCollection } from './components/AddToCollection'
import { BuyForm } from './components/BuyForm'
import { SellForm } from './components/SellForm'
import { WalletScreen } from './components/WalletScreen'
import { LigaCaptureBanner } from './components/LigaCaptureBanner'
import { MypCaptureBanner } from './components/MypCaptureBanner'
import { SealedScreen } from './components/SealedScreen'
import { ProductPage } from './components/ProductPage'
import { LigaProductBanner } from './components/LigaProductBanner'
import { productsApi, readLigaProductCapture, type ProductItem } from './sealed/api'
import type { Product } from './sealed/products'
import { readMypCapture, type MypCapture } from './prices/myp'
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
  const { state, run, retry, browseLatest } = useSearch()
  useEffect(browseLatest, [browseLatest])
  const [viewMode, setViewMode] = useViewMode()
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  // A new search keeps the chosen order but clears the filters (they depend on what was found).
  const search = (text: string) => {
    setFilters((f) => ({ ...NO_FILTERS, sort: f.sort }))
    run(text)
  }
  const [detail, setDetail] = useState<Detail>(null)
  const [form, setForm] = useState<MovementForm>(null)
  const [searchKind, setSearchKind] = useState<'cards' | 'sealed'>('cards')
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
  const [mypCapture, setMypCapture] = useState<MypCapture | null>(() => readMypCapture(window.location.hash))
  const [ligaProduct, setLigaProduct] = useState(() => readLigaProductCapture(window.location.hash))
  useEffect(() => {
    const onHash = () => {
      const capture = readLigaCapture(window.location.hash)
      setLigaCapture(capture && { capture, id: Date.now() })
      setMypCapture(readMypCapture(window.location.hash))
      setLigaProduct(readLigaProductCapture(window.location.hash))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const closeLigaCapture = () => {
    setLigaCapture(null)
    setMypCapture(null)
    setLigaProduct(null)
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }

  // Sealed products the owner has (one line per language), loaded with the personal key.
  const [productItems, setProductItems] = useState<ProductItem[]>([])
  const [product, setProduct] = useState<Product | null>(null)
  const accessKey = collection.key
  const reloadProducts = useCallback(() => {
    if (accessKey) productsApi().list(accessKey).then(setProductItems, () => {})
    else setProductItems([])
  }, [accessKey])
  useEffect(reloadProducts, [reloadProducts])
  const setProductQuantity = async (id: string, quantity: number) => {
    if (!accessKey) return
    await productsApi().setQuantity(accessKey, id, quantity)
    reloadProducts()
  }

  const overlayOpen = detail !== null || form !== null || product !== null
  useEffect(() => {
    if (!overlayOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setDetail(null)
      setForm(null)
      setProduct(null)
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
    setProduct(null)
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
        <header className="sticky top-0 z-10 -mx-4 bg-bg/85 px-4 pt-5 pb-3 backdrop-blur-xl">
          <h1 className="mb-3 font-display text-[34px] leading-tight font-bold tracking-tight">Buscar</h1>
          <div className="mb-3 grid grid-cols-2 rounded-[10px] bg-placeholder p-0.5" role="radiogroup" aria-label="O que buscar">
            {(['cards', 'sealed'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={searchKind === value}
                onClick={() => setSearchKind(value)}
                className={`rounded-lg py-1.5 text-sm font-semibold ${searchKind === value ? 'bg-surface shadow-sm' : 'text-muted'}`}
              >
                {value === 'cards' ? 'Cartas' : 'Lacrados'}
              </button>
            ))}
          </div>
          {searchKind === 'cards' && <SearchBar onSearch={search} />}
        </header>
        <main>
          {searchKind === 'cards' ? (
            <Results state={state} viewMode={viewMode} onViewModeChange={setViewMode} onRetry={retry} onSelect={select} prices={priceBook.byCard} filters={filters} onFiltersChange={setFilters} />
          ) : (
            <SealedScreen onSelect={setProduct} />
          )}
        </main>
      </div>
      <div hidden={tab !== 'collection'}>
        <header className="pt-5 pb-4">
          <h1 className="font-display text-[34px] leading-tight font-bold tracking-tight">Coleção</h1>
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
            products={productItems}
            onSelectProduct={(item) => setProduct(item.product)}
            onSetProductQuantity={setProductQuantity}
          />
        </main>
      </div>
      <div hidden={tab !== 'wallet'}>
        <header className="pt-5 pb-4">
          <h1 className="font-display text-[34px] leading-tight font-bold tracking-tight">Carteira</h1>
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
          <PricePanel
            card={detail.card}
            quotes={priceBook.quotes}
            ready={collection.state.status === 'ready'}
            pending={collection.pending}
            onRequest={collection.requestPrice}
            accessKey={collection.key}
            variant={detail.variant}
          />
          <div className="mt-8">
            <AddToCollection
              key={`${detail.card.id}-${collection.state.status}`}
              card={detail.card}
              owned={owned}
              status={collection.state.status}
              onAdd={collection.add}
              onGoToCollection={() => goTo('collection')}
            />
            {collection.state.status !== 'locked' && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => startMovement('buy', detail.card)} className="rounded-xl bg-accent px-4 py-3 font-semibold text-on-accent">
                  Registrar compra
                </button>
                <button type="button" onClick={() => startMovement('sell', detail.card)} className="rounded-xl bg-surface px-4 py-3 font-semibold text-accent">
                  Registrar venda
                </button>
              </div>
            )}
          </div>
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

      {product && (
        <ProductPage
          key={product.id}
          product={product}
          accessKey={accessKey}
          owned={productItems.filter((i) => i.product_id === product.id)}
          onChanged={reloadProducts}
          onBack={() => setProduct(null)}
        />
      )}
      {ligaProduct && <LigaProductBanner capture={ligaProduct} accessKey={accessKey} onSaved={reloadProducts} onDone={closeLigaCapture} />}
      {mypCapture && (
        <MypCaptureBanner capture={mypCapture} accessKey={collection.key} onSaved={(id) => refreshPrices([id])} onDone={closeLigaCapture} />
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
