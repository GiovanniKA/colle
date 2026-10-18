import { useCallback, useEffect, useRef, useState } from 'react'
import { AddToCollection } from './components/AddToCollection'
import { BuyForm } from './components/BuyForm'
import { TradeForm } from './components/TradeForm'
import { SellForm } from './components/SellForm'
import { WalletScreen } from './components/WalletScreen'
import { LigaCaptureBanner } from './components/LigaCaptureBanner'
import { MypCaptureBanner } from './components/MypCaptureBanner'
import { SealedScreen } from './components/SealedScreen'
import { CardShop, ShopScreen } from './components/ShopScreen'
import { CardWish } from './components/Wishlist'
import { useWishlist } from './wishlist/api'
import { BTN_TEXT, Segmented, GUTTER, BLEED, SearchField } from './components/ui'
import { ProductPage } from './components/ProductPage'
import { LigaProductBanner } from './components/LigaProductBanner'
import { forgetProductTarget, productsApi, productValue, readLigaProductCapture, type Language, type ProductItem } from './sealed/api'
import { itemValue } from './prices/valuation'
import type { Product } from './sealed/products'
import { forgetMypTarget, readMypCapture, type MypCapture } from './prices/myp'
import { PricePanel } from './components/PricePanel'
import { CardFull } from './components/CardFull'
import { CardSheet } from './components/CardSheet'
import { CollectionScreen } from './components/CollectionScreen'
import { ProfileSwitcher } from './components/ProfileSwitcher'
import { Results } from './components/Results'
import { SetPicker } from './components/SetPicker'
import { TabBar, type Tab } from './components/TabBar'
import { ownedCopies, useCollection } from './collection/useCollection'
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
type MovementForm = { kind: 'buy' | 'sell' | 'trade'; card?: CardResult; product?: { product: Product; language: Language } } | null

export default function App() {
  const { state, run, retry, browseLatest } = useSearch()
  useEffect(browseLatest, [browseLatest])
  const [viewMode, setViewMode] = useViewMode()
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [text, setText] = useState('')
  const [setId, setSetId] = useState<string | null>(null)
  // A new search keeps the chosen order but clears the filters (they depend on what was found).
  const search = (text: string, setId: string | null) => {
    setFilters((f) => ({ ...NO_FILTERS, sort: f.sort }))
    run(text, setId)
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
  const [sealedMoves, setSealedMoves] = useState<Awaited<ReturnType<ReturnType<typeof productsApi>['recent']>>>([])
  const [product, setProduct] = useState<Product | null>(null)
  const [manualVersion, setManualVersion] = useState(0)
  const [showShop, setShowShop] = useState(false)
  const accessKey = collection.key
  const wishlist = useWishlist(accessKey)
  const openKey = useRef(accessKey)
  const loadProducts = useCallback(() => {
    openKey.current = accessKey
    if (accessKey) {
      // A late answer for a profile no longer open is dropped (switching profiles).
      const mine = <T,>(set: (v: T) => void) => (v: T) => openKey.current === accessKey && set(v)
      productsApi().list(accessKey).then(mine(setProductItems), () => {})
      productsApi().recent(accessKey).then(mine(setSealedMoves), () => {})
    } else {
      setProductItems([])
      setSealedMoves([])
    }
  }, [accessKey])
  useEffect(loadProducts, [loadProducts])
  const reloadProducts = () => {
    loadProducts()
    wallet.reload() // its totals include the sealed products
  }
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
  const startMovement = (kind: 'buy' | 'sell' | 'trade', card?: CardResult, product?: { product: Product; language: Language }) => {
    setDetail(null)
    setProduct(null)
    setForm({ kind, card, product })
    setTab('wallet')
  }

  const owned = detail ? ownedCopies(collection.state, detail.card.id) : []
  // The open profile on top of Coleção and Carteira (everything there is that profile's).
  const profileSwitcher = accessKey && (
    <div className="mb-2">
      <ProfileSwitcher
        profiles={collection.profiles}
        current={accessKey}
        onSwitch={(key) => {
          setShowShop(false)
          collection.switchTo(key)
        }}
        onAdd={() => {
          setShowShop(false)
          setTab('collection')
          collection.addProfile()
        }}
      />
    </div>
  )

  return (
    <div className={`mx-auto min-h-dvh max-w-[1680px] ${GUTTER} pb-[calc(6rem+env(safe-area-inset-bottom))]`}>
      {/* Under a full-screen page, the tabs are out of reach (VoiceOver can't wander behind it). */}
      <div inert={overlayOpen || undefined}>
      <div hidden={tab !== 'search'}>
        <header className={`glass-bar sticky top-0 z-10 mb-3 ${BLEED} pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-4`}>
          <h1 className="mb-3 text-center font-display text-large-title font-bold">Buscar</h1>
          {/* The controls keep a comfortable width, centered; the results below use the whole window. */}
          <div className="mx-auto max-w-2xl">
            <div className="mb-3">
              <Segmented label="O que buscar" options={[{ value: 'cards', label: 'Cartas' }, { value: 'sealed', label: 'Lacrados' }]} value={searchKind} onChange={setSearchKind} />
            </div>
            {searchKind === 'cards' && (
              <>
                <SearchField value={text} onChange={setText} placeholder="Nome ou número da carta" onSubmit={() => search(text, setId)} />
                <div className="mt-3 flex justify-center">
                  <SetPicker
                    value={setId}
                    onChange={(id) => {
                      setSetId(id)
                      search(text, id)
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </header>
        <main>
          {searchKind === 'cards' ? (
            <Results state={state} viewMode={viewMode} onViewModeChange={setViewMode} onRetry={retry} onSelect={select} prices={priceBook.byCard} filters={filters} onFiltersChange={setFilters} />
          ) : (
            <SealedScreen onSelect={setProduct} accessKey={accessKey} version={manualVersion} />
          )}
        </main>
      </div>
      <div hidden={tab !== 'collection'} className="mx-auto max-w-4xl">
        <header className="pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-4">
          {profileSwitcher}
          <div className="flex items-center justify-between">
            <h1 className="font-display text-large-title font-bold">Coleção</h1>
            {collection.state.status === 'ready' && accessKey && (
              <button type="button" onClick={() => setShowShop(true)} className={BTN_TEXT}>
                Lojinha
              </button>
            )}
          </div>
        </header>
        <main>
          <CollectionScreen
            state={collection.state}
            quotes={priceBook.quotes}
            onUnlock={collection.unlock}
            onRetry={collection.retry}
            onLock={collection.lock}
            onSelect={select}
            onGoToSearch={() => goTo('search')}
            products={productItems}
            onSelectProduct={(item) => setProduct(item.product)}
            accessKey={accessKey}
            wishes={wishlist.wishes}
            profiles={collection.profiles}
            onSwitchProfile={collection.switchTo}
            profileName={collection.profileName}
          />
        </main>
      </div>
      <div hidden={tab !== 'wallet'} className="mx-auto max-w-4xl">
        <header className="pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-4">
          {profileSwitcher}
          <h1 className="font-display text-large-title font-bold">Carteira</h1>
        </header>
        <main>
          <WalletScreen
            sealedMoves={sealedMoves}
            approx={
              productItems.some((i) => productValue(i)?.source === 'tcgplayer') ||
              (collection.state.status === 'ready' && collection.state.items.some((i) => itemValue(i, priceBook.quotes)?.source === 'tcgplayer'))
            }
            state={wallet.state} onBuy={() => startMovement('buy')} onSell={() => startMovement('sell')} onTrade={() => startMovement('trade')} onRetry={wallet.reload} />
        </main>
      </div>

      <TabBar tab={tab} onChange={goTo} />
      </div>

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
          <AddToCollection
            key={`${detail.card.id}-${collection.state.status}`}
            card={detail.card}
            owned={owned}
            status={collection.state.status}
            onAdd={collection.add}
            onGoToCollection={() => goTo('collection')}
            onSetQuantity={collection.setQuantity}
            onMove={collection.move}
            onBuy={() => startMovement('buy', detail.card)}
            onSell={() => startMovement('sell', detail.card)}
            onTrade={() => startMovement('trade', detail.card)}
          />
          {accessKey && collection.state.status === 'ready' && <CardShop accessKey={accessKey} owned={owned} quotes={priceBook.quotes} />}
          {accessKey && <CardWish card={detail.card} wishes={wishlist.wishes} onSave={wishlist.save} onRemove={wishlist.drop} />}
        </CardFull>
      )}

      {form?.kind === 'buy' && <BuyForm quotes={priceBook.quotes} onCards={ensurePrices} firstCard={form.card} onSubmit={wallet.recordBuy} onDone={afterMovement} />}
      {form?.kind === 'trade' && (
        <TradeForm
          quotes={priceBook.quotes}
          ownedCards={collection.state.status === 'ready' ? collection.state.items : []}
          ownedProducts={productItems}
          onCards={ensurePrices}
          ligaPrices={accessKey ? (id) => productsApi().ligaLatest(accessKey, id) : undefined}
          firstCard={form.card}
          firstProduct={form.product}
          onSubmit={wallet.recordTrade}
          onDone={() => {
            afterMovement()
            loadProducts()
          }}
        />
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
          onSetQuantity={setProductQuantity}
          onTrade={(language) => startMovement('trade', undefined, { product, language })}
          onBack={() => setProduct(null)}
          onProductChanged={(changed) => {
            setProduct(changed)
            setManualVersion((n) => n + 1)
          }}
        />
      )}
      {showShop && accessKey && collection.state.status === 'ready' && (
        <ShopScreen accessKey={accessKey} cards={collection.state.items} products={productItems} quotes={priceBook.quotes} onClose={() => setShowShop(false)} />
      )}
      {ligaProduct && (
        <LigaProductBanner
          capture={ligaProduct}
          accessKey={accessKey}
          onSaved={() => {
            forgetProductTarget()
            reloadProducts()
          }}
          onDone={closeLigaCapture}
        />
      )}
      {mypCapture && (
        <MypCaptureBanner capture={mypCapture} accessKey={collection.key} onSaved={(id) => {
            forgetMypTarget()
            refreshPrices([id])
          }} onDone={() => {
            forgetMypTarget()
            closeLigaCapture()
          }} />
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
