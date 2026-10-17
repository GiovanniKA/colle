import { useEffect, useState } from 'react'
import type { CollectionItem } from '../collection/types'
import type { PriceQuote } from '../prices/types'
import { bestPriceCents, formatBRL, itemValue } from '../prices/valuation'
import { displayProductName, LANGUAGES, productValue, type Language, type ProductItem } from '../sealed/api'
import { filterProducts, loadProducts, type Product } from '../sealed/products'
import type { CardResult } from '../search/types'
import { normalizeName } from '../search/normalize'
import { versionPrefix } from '../search/versionChips'
import { formatSignedBRL, splitByWeights, todayLocal, type SplitMethod } from '../wallet/money'
import type { TradePayload, TradeResult } from '../wallet/types'
import { CardImage } from './CardImage'
import { CardSearchField } from './CardSearchField'
import { MoneyInput } from './MoneyInput'
import { DateField, FieldGroup, FormShell, PlaceField } from './MovementForm'
import { MovementLine, newLine, type Line } from './MovementLine'
import { ProductPhoto, SearchField, SECTION_TITLE, Segmented, Stepper } from './ui'

const METHODS: { value: SplitMethod; label: string }[] = [
  { value: 'proportional', label: 'Pelo preço' },
  { value: 'equal', label: 'Dividir igual' },
  { value: 'manual', label: 'Eu informo' },
]

/** Something that left the collection: an owned card line or an owned sealed product. */
type Gave =
  | { kind: 'card'; item: CollectionItem; quantity: number; valueCents: number; unit: number | null }
  | { kind: 'product'; item: ProductItem; quantity: number; valueCents: number; unit: number | null }

/** Something that came in: any card of the catalog, or any sealed product in a language. */
type Got =
  | { kind: 'card'; line: Line }
  | { kind: 'product'; product: Product; language: Language; quantity: number; valueCents: number; liga: Partial<Record<Language, number>> }

const cardGave = (item: CollectionItem, quotes: PriceQuote[]): Gave => {
  const unit = itemValue(item, quotes)?.price_cents ?? null
  return { kind: 'card', item, quantity: 1, valueCents: unit ?? 0, unit }
}
const productGave = (item: ProductItem): Gave => {
  const unit = productValue(item)?.cents ?? null
  return { kind: 'product', item, quantity: 1, valueCents: unit ?? 0, unit }
}

const newProductLine = (product: Product, language: Language): Got => ({ kind: 'product', product, language, quantity: 1, valueCents: 0, liga: {} })

const productUnit = (g: Extract<Got, { kind: 'product' }>) => g.liga[g.language] ?? g.product.price_cents

type Props = {
  quotes: PriceQuote[]
  ownedCards: CollectionItem[]
  ownedProducts: ProductItem[]
  /** Loads the prices of the cards added (for the split by price). */
  onCards?: (cardIds: string[]) => void
  /** The Liga prices of a sealed product, per language (the split uses them, like the database). */
  ligaPrices?: (productId: number) => Promise<{ language: Language; price_cents: number }[]>
  /** The card or product the form was opened from: given when owned, else received. */
  firstCard?: CardResult
  firstProduct?: { product: Product; language: Language }
  onSubmit: (payload: TradePayload) => Promise<TradeResult>
  onDone: () => void
}

/** Registra uma troca: cartas e/ou lacrados de cada lado, com dinheiro pago ou recebido. */
export function TradeForm({ quotes, ownedCards, ownedProducts, onCards, ligaPrices, firstCard, firstProduct, onSubmit, onDone }: Props) {
  const [happenedOn, setHappenedOn] = useState(todayLocal)
  const [place, setPlace] = useState('')
  const [paid, setPaid] = useState(0)
  const [received, setReceived] = useState(0)
  const [freight, setFreight] = useState(0)
  const [method, setMethod] = useState<SplitMethod>('proportional')
  const ownedFirstCard = firstCard && ownedCards.find((i) => i.card_id === firstCard.id)
  const ownedFirstProduct = firstProduct && ownedProducts.find((i) => i.product_id === firstProduct.product.id && i.language === firstProduct.language)
  const [gave, setGave] = useState<Gave[]>(() =>
    ownedFirstCard ? [cardGave(ownedFirstCard, quotes)] : ownedFirstProduct ? [productGave(ownedFirstProduct)] : [],
  )
  const [got, setGot] = useState<Got[]>(() =>
    firstCard && !ownedFirstCard
      ? [{ kind: 'card', line: newLine(firstCard) }]
      : firstProduct && !ownedFirstProduct
        ? [newProductLine(firstProduct.product, firstProduct.language)]
        : [],
  )
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const cardIds = [...gave.flatMap((g) => (g.kind === 'card' ? [g.item.card_id] : [])), ...got.flatMap((g) => (g.kind === 'card' ? [g.line.card.id] : []))].join(',')
  useEffect(() => {
    if (cardIds) onCards?.(cardIds.split(','))
  }, [cardIds, onCards])

  // The Liga prices of a product received, for the split (asking twice is harmless).
  const loadLiga = (product: Product) =>
    ligaPrices?.(product.id).then(
      (rows) => {
        const liga = Object.fromEntries(rows.map((r) => [r.language, r.price_cents]))
        setGot((list) => list.map((g) => (g.kind === 'product' && g.product.id === product.id ? { ...g, liga } : g)))
      },
      () => {},
    )
  const addProduct = (product: Product) => {
    setGot((list) => [...list, newProductLine(product, 'EN')])
    void loadLiga(product)
  }
  useEffect(() => {
    if (firstProduct && !ownedFirstProduct) void loadLiga(firstProduct.product)
    // only the product the form was opened from, once
  }, [])

  const gaveTotal = gave.reduce((s, g) => s + g.valueCents, 0)
  const total = gaveTotal + paid + freight - received
  const prices = got.map((g) => (g.kind === 'card' ? bestPriceCents(quotes, g.line.card.id, g.line.variant) : productUnit(g)))
  const quantities = got.map((g) => (g.kind === 'card' ? g.line.quantity : g.quantity))
  const fellBack = method === 'proportional' && prices.some((p) => p == null || p <= 0)
  const weights = method === 'proportional' && !fellBack ? prices.map((p, i) => (p as number) * quantities[i]) : quantities
  const perLine = method === 'manual' ? [] : splitByWeights(Math.max(total, 0), weights)
  const manualSum = got.reduce((s, g) => s + (g.kind === 'card' ? g.line.valueCents : g.valueCents), 0)
  const manualOff = method === 'manual' && got.length > 0 && manualSum !== total
  const canSave = gave.length > 0 && got.length > 0 && total >= 0 && !manualOff && status !== 'saving'

  const submit = async () => {
    setStatus('saving')
    setMessage('')
    try {
      await onSubmit({
        happened_on: happenedOn,
        place: place || undefined,
        freight_cents: freight,
        cash_paid_cents: paid,
        cash_received_cents: received,
        split_method: method,
        gave: gave.map((g) =>
          g.kind === 'card'
            ? { kind: 'card', card_id: g.item.card_id, variant: g.item.variant, condition: g.item.condition, quantity: g.quantity, value_cents: g.valueCents }
            : { kind: 'product', item_id: g.item.id, quantity: g.quantity, value_cents: g.valueCents },
        ),
        got: got.map((g) =>
          g.kind === 'card'
            ? { kind: 'card', card_id: g.line.card.id, variant: g.line.variant, condition: g.line.condition, quantity: g.line.quantity, value_cents: method === 'manual' ? g.line.valueCents : undefined }
            : { kind: 'product', product_id: g.product.id, language: g.language, quantity: g.quantity, value_cents: method === 'manual' ? g.valueCents : undefined },
        ),
      })
      onDone()
    } catch (e) {
      setStatus('error')
      setMessage(e instanceof Error ? e.message : 'Não deu para registrar.')
    }
  }

  const given = new Set(gave.map((g) => g.item.id))
  return (
    <FormShell title="Registrar troca" onClose={onDone} onSubmit={submit} canSave={canSave} saving={status === 'saving'} message={status === 'error' ? message : ''}>
      <FieldGroup>
        <DateField value={happenedOn} onChange={setHappenedOn} />
        <PlaceField value={place} onChange={setPlace} />
      </FieldGroup>

      <section aria-labelledby="gave-title">
        <h3 id="gave-title" className={`mb-2 ${SECTION_TITLE}`}>
          O que dei
        </h3>
        <OwnedPicker
          cards={ownedCards.filter((i) => !given.has(i.id))}
          products={ownedProducts.filter((i) => !given.has(i.id))}
          onPick={(g) => setGave((list) => [...list, g])}
          quotes={quotes}
        />
        <div className="mt-3 space-y-3">
          {gave.map((g, i) => (
            <GaveLine
              key={g.item.id}
              line={g}
              onChange={(next) => setGave((list) => list.map((x, j) => (j === i ? next : x)))}
              onRemove={() => setGave((list) => list.filter((_, j) => j !== i))}
            />
          ))}
        </div>
        <div className="mt-3">
          <FieldGroup>
            <MoneyInput valueCents={paid} onChange={setPaid} label="Dinheiro que paguei" />
          </FieldGroup>
        </div>
      </section>

      <section aria-labelledby="got-title">
        <h3 id="got-title" className={`mb-2 ${SECTION_TITLE}`}>
          O que recebi
        </h3>
        <GotPicker onCard={(card) => setGot((list) => [...list, { kind: 'card', line: newLine(card) }])} onProduct={(p) => addProduct(p)} />
        <div className="mt-3 space-y-3">
          {got.map((g, i) => {
            const right = method !== 'manual' && perLine[i] != null ? formatBRL(perLine[i]) : undefined
            const update = (next: Got) => setGot((list) => list.map((x, j) => (j === i ? next : x)))
            const remove = () => setGot((list) => list.filter((_, j) => j !== i))
            return g.kind === 'card' ? (
              <MovementLine
                key={i}
                line={g.line}
                onChange={(line) => update({ ...g, line })}
                onRemove={remove}
                valueLabel={method === 'manual' ? 'Custo desta carta' : undefined}
                rightText={right}
              />
            ) : (
              <GotProductLine key={i} line={g} onChange={update} onRemove={remove} manual={method === 'manual'} rightText={right} />
            )
          })}
        </div>
        <div className="mt-3">
          <FieldGroup>
            <MoneyInput valueCents={received} onChange={setReceived} label="Dinheiro que recebi" />
            <MoneyInput valueCents={freight} onChange={setFreight} label="Frete (entra no custo)" />
          </FieldGroup>
        </div>
      </section>

      <section>
        <h3 className="mb-1.5 text-footnote text-muted">Como dividir o custo do que recebi</h3>
        <Segmented label="Como dividir o custo" options={METHODS} value={method} onChange={setMethod} />
        <p className="mt-2 text-footnote text-muted">
          Dei {formatBRL(gaveTotal)}
          {paid > 0 && ` + ${formatBRL(paid)} em dinheiro`}
          {freight > 0 && ` + ${formatBRL(freight)} de frete`}
          {received > 0 && ` − ${formatBRL(received)} recebidos`}. Custo do que recebi: {formatBRL(Math.max(total, 0))}.
        </p>
        {total < 0 && <p className="mt-2 text-footnote text-loss">O dinheiro recebido passou do valor do que você deu. Confira os valores.</p>}
        {fellBack && got.length > 0 && <p className="mt-2 text-footnote text-muted">Um item está sem preço, então o custo foi dividido igual. Se quiser, use "Eu informo".</p>}
        {manualOff && (
          <p className="mt-2 text-footnote">
            A soma ({formatBRL(manualSum)}) precisa bater com o total {formatBRL(total)} ({formatSignedBRL(total - manualSum)}).
          </p>
        )}
      </section>
    </FormShell>
  )
}

/** Search inside the collection: the cards and sealed products the owner has, to give away. */
function OwnedPicker({ cards, products, quotes, onPick }: { cards: CollectionItem[]; products: ProductItem[]; quotes: PriceQuote[]; onPick: (g: Gave) => void }) {
  const [text, setText] = useState('')
  const words = normalizeName(text).split(' ').filter(Boolean)
  const match = (s: string) => words.every((w) => normalizeName(s).includes(w))
  const options: (Gave & { label: string; detail: string })[] = words.length
    ? [
        ...cards
          .filter((i) => match(`${i.card.name} ${i.card.set_name} ${i.card.local_id}`))
          .map((item) => ({ ...cardGave(item, quotes), label: item.card.name, detail: `${item.card.set_name} #${item.card.local_id} · ${versionPrefix(item.card, item.variant)}${item.condition} · tenho ${item.quantity}` })),
        ...products
          .filter((i) => match(`${i.product.name} ${i.product.set_name}`))
          .map((item) => ({ ...productGave(item), label: displayProductName(item.product.name), detail: `${item.product.kind} · ${item.language === 'PT' ? 'Português' : 'Inglês'} · tenho ${item.quantity}` })),
      ].slice(0, 12)
    : []
  return (
    <div>
      <SearchField value={text} onChange={setText} placeholder="Buscar na sua coleção" />
      {words.length > 0 && options.length === 0 && <p className="mt-2 text-footnote text-muted">Nada na sua coleção com esse nome.</p>}
      {options.length > 0 && (
        <ul className="mt-2 max-h-64 overflow-y-auto rounded-group bg-surface">
          {options.map(({ label, detail, ...g }) => (
            <li key={g.item.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(g)
                  setText('')
                }}
                className="flex w-full items-center gap-2 border-b border-border px-2 py-2 text-left last:border-0 active:bg-bg"
              >
                {g.kind === 'card' ? (
                  <CardImage card={g.item.card} alt="" quality="low" className="w-8 shrink-0" />
                ) : (
                  <ProductPhoto src={g.item.product.image_url} className="h-11 w-8 shrink-0 rounded-control-inner p-0.5" />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-footnote">{label}</span>
                  <span className="block truncate text-caption1 text-muted">{detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** An item given: how many and the value agreed for them (starts at today's price). */
function GaveLine({ line, onChange, onRemove }: { line: Gave; onChange: (g: Gave) => void; onRemove: () => void }) {
  const name = line.kind === 'card' ? line.item.card.name : displayProductName(line.item.product.name)
  const detail =
    line.kind === 'card'
      ? `${line.item.card.set_name} #${line.item.card.local_id} · ${versionPrefix(line.item.card, line.item.variant)}${line.item.condition}`
      : `${line.item.product.kind} · ${line.item.language === 'PT' ? 'Português' : 'Inglês'}`
  const setQuantity = (quantity: number) =>
    // The value follows the quantity while it is still today's price (not typed by the owner).
    onChange({ ...line, quantity, valueCents: line.unit != null && line.valueCents === line.unit * line.quantity ? line.unit * quantity : line.valueCents })
  return (
    <div className="divide-y divide-border overflow-hidden rounded-group bg-surface">
      <LineHead
        art={
          line.kind === 'card' ? (
            <CardImage card={line.item.card} alt={name} quality="low" className="w-10 shrink-0" />
          ) : (
            <ProductPhoto src={line.item.product.image_url} alt={name} className="h-14 w-10 shrink-0 rounded-control-inner p-0.5" />
          )
        }
        name={name}
        detail={detail}
        onRemove={onRemove}
      />
      {line.item.quantity > 1 && (
        <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
          <span>Quantidade (de {line.item.quantity})</span>
          <Stepper value={line.quantity} max={line.item.quantity} onChange={setQuantity} name={name} />
        </div>
      )}
      {/* Redrawn when the quantity changes, so a value that followed it shows up. */}
      <MoneyInput key={line.quantity} valueCents={line.valueCents} onChange={(valueCents) => onChange({ ...line, valueCents })} label="Valor combinado" />
    </div>
  )
}

/** "Carta" or "Lacrado", then the search for it. */
function GotPicker({ onCard, onProduct }: { onCard: (card: CardResult) => void; onProduct: (product: Product) => void }) {
  const [kind, setKind] = useState<'card' | 'product'>('card')
  return (
    <div className="space-y-2">
      <Segmented
        label="Tipo do item recebido"
        size="sm"
        options={[
          { value: 'card', label: 'Carta' },
          { value: 'product', label: 'Lacrado' },
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'card' ? <CardSearchField onPick={onCard} /> : <ProductSearchField onPick={onProduct} />}
    </div>
  )
}

let catalog: Promise<Product[]> | null = null

/** Search in the sealed catalog (loaded once, when first used). */
function ProductSearchField({ onPick }: { onPick: (product: Product) => void }) {
  const [text, setText] = useState('')
  const [products, setProducts] = useState<Product[] | null>(null)
  useEffect(() => {
    catalog ??= loadProducts()
    catalog.then(setProducts, () => {
      catalog = null
      setProducts([])
    })
  }, [])
  const found = text.trim() && products ? filterProducts(products, { text, kind: null, year: null }).flatMap((g) => g.products).slice(0, 12) : []
  return (
    <div>
      <SearchField value={text} onChange={setText} placeholder="Buscar lacrado para adicionar" />
      {text.trim() && !products && <p className="mt-2 text-footnote text-muted">Carregando…</p>}
      {text.trim() && products && found.length === 0 && <p className="mt-2 text-footnote text-muted">Nada encontrado.</p>}
      {found.length > 0 && (
        <ul className="mt-2 max-h-64 overflow-y-auto rounded-group bg-surface">
          {found.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(p)
                  setText('')
                }}
                className="flex w-full items-center gap-2 border-b border-border px-2 py-2 text-left last:border-0 active:bg-bg"
              >
                <ProductPhoto src={p.image_url} className="h-11 w-8 shrink-0 rounded-control-inner p-0.5" />
                <span className="min-w-0">
                  <span className="block truncate text-footnote">{displayProductName(p.name)}</span>
                  <span className="block truncate text-caption1 text-muted">{p.kind}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A sealed product received: language, quantity, and its cost (split or typed). */
function GotProductLine({ line, onChange, onRemove, manual, rightText }: {
  line: Extract<Got, { kind: 'product' }>
  onChange: (g: Got) => void
  onRemove: () => void
  manual: boolean
  rightText?: string
}) {
  const name = displayProductName(line.product.name)
  return (
    <div className="divide-y divide-border overflow-hidden rounded-group bg-surface">
      <LineHead
        art={<ProductPhoto src={line.product.image_url} alt={name} className="h-14 w-10 shrink-0 rounded-control-inner p-0.5" />}
        name={name}
        detail={line.product.kind}
        rightText={rightText}
        onRemove={onRemove}
      />
      <div className="px-4 py-2.5">
        <Segmented label="Idioma" size="sm" options={LANGUAGES} value={line.language} onChange={(language) => onChange({ ...line, language })} />
      </div>
      <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
        <span>Quantidade</span>
        <Stepper value={line.quantity} onChange={(quantity) => onChange({ ...line, quantity })} name={name} />
      </div>
      {manual && <MoneyInput valueCents={line.valueCents} onChange={(valueCents) => onChange({ ...line, valueCents })} label="Custo deste lacrado" />}
    </div>
  )
}

function LineHead({ art, name, detail, rightText, onRemove }: { art: React.ReactNode; name: string; detail: string; rightText?: string; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-3 py-2 pr-1 pl-3">
      {art}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p className="truncate text-subhead text-muted">{detail}</p>
      </div>
      {rightText && <span className="shrink-0 text-right text-footnote font-semibold">{rightText}</span>}
      <button type="button" onClick={onRemove} aria-label={`Tirar ${name}`} className="grid h-11 w-11 shrink-0 place-items-center text-muted">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  )
}
