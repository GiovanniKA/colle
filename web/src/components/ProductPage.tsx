import { useEffect, useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { displayProductName, displaySetName, LANGUAGES, ligaProductUrl, productsApi, rememberProductTarget, type Language, type ProductItem, type ProductMovement } from '../sealed/api'
import type { Product } from '../sealed/products'
import { formatSignedBRL } from '../wallet/money'
import { ArtPage } from './ArtPage'
import { LigaLinkPicker } from './LigaLinkPicker'
import { LineChart } from './LineChart'
import { PriceChange } from './PricePanel'
import { MoneyInput } from './MoneyInput'
import { DateField, FIELD_ROW, FieldGroup, PlaceField } from './MovementForm'
import { Approx } from './Approx'
import { BTN_PRIMARY, BTN_TEXT, ProductPhoto, ROW, SECTION_TITLE, Segmented, Stepper } from './ui'

type Props = {
  product: Product
  accessKey: string | null
  /** What the owner has of this product (one line per language). */
  owned: ProductItem[]
  onChanged: () => void
  onBack: () => void
  /** −/+ on what is owned (0 removes it). */
  onSetQuantity?: (id: string, quantity: number) => Promise<void>
  /** The product changed in the database (a hand-registered one linked to the Liga gets its name and photo). */
  onProductChanged?: (product: Product) => void
  /** "Troquei": opens the trade form with this product (given if owned in that language). */
  onTrade?: (language: Language) => void
}

type Action = 'have' | 'buy' | 'sell' | 'trade'
const ACTIONS: { value: Action; label: string }[] = [
  { value: 'have', label: 'Já tenho' },
  { value: 'buy', label: 'Comprei' },
  { value: 'sell', label: 'Vendi' },
  { value: 'trade', label: 'Troquei' },
]
const KIND_LABEL: Record<ProductMovement['kind'], string> = { add: 'Adicionado', buy: 'Compra', sell: 'Venda' }
const today = () => new Date().toLocaleDateString('sv-SE')
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('pt-BR')

/** A sealed product: one price (Liga in the chosen language, or the converted TCGplayer one) and what you did with it. */
export function ProductPage({ product, accessKey, owned, onChanged, onBack, onSetQuantity, onProductChanged, onTrade }: Props) {
  const api = productsApi()
  const [language, setLanguage] = useState<Language>(owned[0]?.language ?? 'EN')
  const [liga, setLiga] = useState<Awaited<ReturnType<typeof api.ligaLatest>>>([])
  const [history, setHistory] = useState<Awaited<ReturnType<typeof api.ligaHistory>>>([])
  const [movements, setMovements] = useState<ProductMovement[]>([])
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!accessKey) return
    const api = productsApi()
    api.ligaLatest(accessKey, product.id).then(setLiga, () => setLiga([]))
    api.ligaHistory(accessKey, product.id).then(setHistory, () => setHistory([]))
    api.movements(accessKey, product.id).then(setMovements, () => setMovements([]))
  }, [accessKey, product.id, reload])

  const ligaPrice = liga.find((l) => l.language === language)
  const chart = history.filter((h) => h.language === language).map((h) => ({ x: new Date(h.collected_at).getTime(), y: h.price_cents }))
  const item = owned.find((i) => i.language === language)
  const name = displayProductName(product.name)
  // The kind says nothing new when the name already has it ("Trainer's Toolkit (2025)").
  const facts = [
    name.toLowerCase().includes(product.kind.toLowerCase()) ? '' : product.kind,
    product.manual ? `cadastrado à mão${product.released_on ? `, ${product.released_on.slice(0, 4)}` : ''}` : product.released_on ? `lançado em ${day(product.released_on)}` : '',
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <ArtPage
      art={product.image_url}
      title={name}
      labelledBy="product-title"
      onBack={onBack}
      hero={
        <>
          <ProductPhoto src={product.image_url} alt={name} className="mx-auto mt-2 aspect-square w-full max-w-72 rounded-card p-4" />
      <div className="mt-6">
            <p className="text-subhead text-muted">{displaySetName(product.set_name)}</p>
            <h2 id="product-title" className="font-display text-title1 font-bold">
              {name}
            </h2>
            {facts && <p className="mt-0.5 text-subhead text-muted">{facts.charAt(0).toUpperCase() + facts.slice(1)}</p>}
          </div>
        </>
      }
    >
      <div className="mt-4">
        <Segmented label="Idioma" options={LANGUAGES} value={language} onChange={setLanguage} />
      </div>

      <div className="mt-6">
        {ligaPrice ? (
          <>
            <p className="font-display text-large-title leading-none font-bold">{formatBRL(ligaPrice.price_cents)}</p>
            <p className="mt-1.5 text-footnote text-muted">Liga, menor preço em {language === 'EN' ? 'inglês' : 'português'}, {day(ligaPrice.collected_at)}</p>
            {chart.length >= 2 && (
              <div className="mt-1">
                <PriceChange points={chart} />
                <div className="mt-4">
                  <LineChart description={`Histórico de preço de ${name} na Liga`} series={[{ label: 'Liga', color: 'var(--accent)', points: chart }]} />
                </div>
              </div>
            )}
          </>
        ) : product.price_cents !== null ? (
          <>
            <p className="font-display text-large-title leading-none font-bold">
              <Approx />
              {formatBRL(product.price_cents)}
            </p>
            <p className="mt-1.5 text-footnote text-muted">
              TCGplayer convertido (US$ {product.price_usd?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              {product.fx_date ? `, PTAX ${day(product.fx_date)}` : ''})
            </p>
          </>
        ) : product.typed_price_cents ? (
          <>
            <p className="font-display text-large-title leading-none font-bold text-muted">{formatBRL(product.typed_price_cents)}</p>
            <p className="mt-1.5 text-footnote text-muted">Valor informado por você. Não entra na carteira até ligar à Liga.</p>
          </>
        ) : (
          <p className="text-muted">Sem preço ainda.</p>
        )}
        {ligaPrice ? (
          <a
            href={ligaProductUrl(product)}
            target="_blank"
            rel="noreferrer"
            onClick={() => !product.manual && rememberProductTarget(product, language)} // hand-registered: the favorite's price is refused
            className={`mt-1 inline-flex items-center ${BTN_TEXT}`}
          >
            Abrir na Liga
          </a>
        ) : (
          <div className="mt-4 rounded-card bg-surface p-4 text-footnote">
            <p className="font-semibold">Sem preço da Liga em {language === 'EN' ? 'inglês' : 'português'}</p>
            {accessKey ? (
              <LigaLinkPicker key={language} product={product} language={language} accessKey={accessKey} onLinked={(linked) => {
                  setReload((n) => n + 1)
                  onChanged() // the collection and wallet values change too
                  onProductChanged?.(linked)
                }} />
            ) : (
              <p className="mt-1 text-muted">Entre com sua chave na aba Coleção para ligar este produto à Liga.</p>
            )}
          </div>
        )}
      </div>

      {!accessKey ? (
        <p className="mt-8 text-muted">Entre com sua chave na aba Coleção para adicionar este produto.</p>
      ) : (
        <Actions
          onSetQuantity={onSetQuantity}
          onTrade={onTrade}
          owned={owned}
          product={product}
          language={language}
          item={item}
          accessKey={accessKey}
          onDone={() => {
            onChanged()
            setReload((n) => n + 1)
          }}
        />
      )}

      {movements.length > 0 && (
        <section className="mt-8" aria-labelledby="product-history">
          <h3 id="product-history" className={SECTION_TITLE}>
            Histórico
          </h3>
          <ul className="mt-1">
            {movements.map((m) => (
              <li key={m.id} className={ROW}>
                <span className="flex-1">
                  {m.transaction_id ? 'Troca' : KIND_LABEL[m.kind]}, {m.quantity} em {m.language === 'EN' ? 'inglês' : 'português'}
                  <span className="block text-caption1 text-muted">
                    {day(m.happened_on)}
                    {m.place ? `, ${m.place}` : ''}
                  </span>
                </span>
                <span className="text-right">
                  {m.kind !== 'add' && <span className="block font-semibold">{formatBRL(m.total_cents)}</span>}
                  {m.realized_pl_cents !== null && (
                    <span className={`block text-caption1 ${m.realized_pl_cents >= 0 ? 'text-ok' : 'text-loss'}`}>{formatSignedBRL(m.realized_pl_cents)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </ArtPage>
  )
}

/** "Já tenho" (no money), "Comprei" (paid, becomes cost) and "Vendi" (received, realizes profit). */
function Actions({ product, language, item, owned, accessKey, onDone, onSetQuantity, onTrade }: { product: Product; language: Language; item?: ProductItem; owned: ProductItem[]; accessKey: string; onDone: () => void; onSetQuantity?: (id: string, quantity: number) => Promise<void>; onTrade?: (language: Language) => void }) {
  const [chosen, setAction] = useState<Action>('have')
  const [quantity, setQuantity] = useState(1)
  const [total, setTotal] = useState(0)
  const [date, setDate] = useState(today)
  const [place, setPlace] = useState('')
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' } | { kind: 'done' | 'error'; text: string }>({ kind: 'idle' })
  const actions = ACTIONS.filter((a) => (a.value !== 'sell' || item) && (a.value !== 'trade' || onTrade))
  // "Vendi" disappears when nothing is left (or in another language): never keep it selected.
  const action: Action = actions.some((a) => a.value === chosen) ? chosen : 'have'
  const max = action === 'sell' ? (item?.quantity ?? 0) : 9999
  const needsMoney = action === 'buy' || action === 'sell'
  const count = owned.reduce((n, i) => n + i.quantity, 0)
  const lang = language === 'EN' ? 'inglês' : 'português'

  const save = async () => {
    const api = productsApi()
    setStatus({ kind: 'saving' })
    try {
      if (action === 'sell') {
        if (!item) throw new Error('Você não tem este produto neste idioma.')
        await api.sell(accessKey, item.id, quantity, { totalCents: total, happenedOn: date, place })
      } else await api.add(accessKey, product.id, language, quantity, action === 'buy' ? { totalCents: total, happenedOn: date, place } : undefined)
      setStatus({ kind: 'done', text: action === 'sell' ? 'Venda registrada' : action === 'buy' ? 'Compra registrada' : 'Adicionado à coleção' })
      setQuantity(1)
      setTotal(0)
      setAction('have')
      onDone()
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Não deu para salvar.' })
    }
  }

  return (
    <section className="mt-8" aria-labelledby="product-actions">
      <h3 id="product-actions" className={SECTION_TITLE}>
        Na sua coleção{count ? `: ${count}` : ''}
      </h3>
      {owned.length > 0 && (
        <ul className="mt-1">
          {owned.map((o) => (
            <li key={o.id} className={ROW}>
              <span className="flex-1">
                {o.language === 'EN' ? 'Inglês' : 'Português'}
                {o.cost_quantity > 0 && <span className="block text-footnote text-muted">Preço médio pago {formatBRL(Math.round(o.cost_cents / o.cost_quantity))}</span>}
              </span>
              {onSetQuantity ? (
                <Stepper value={o.quantity} min={0} name={product.name} onChange={(n) => {
                    if (n === 0 && !window.confirm(`Remover ${displayProductName(product.name)} da coleção?`)) return
                    void onSetQuantity(o.id, n).then(onDone)
                  }} />
              ) : (
                <span className="font-semibold">{o.quantity}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 space-y-3">
        <Segmented
          label="O que aconteceu"
          options={actions}
          value={action}
          onChange={(a) => {
            setAction(a)
            setQuantity(1)
            setStatus({ kind: 'idle' })
          }}
        />
        {action === 'trade' ? (
          <>
            <p className="text-footnote text-muted">Cartas e lacrados dos dois lados, com dinheiro pago ou recebido.</p>
            <button type="button" onClick={() => onTrade?.(language)} className={`w-full ${BTN_PRIMARY}`}>
              Registrar troca
            </button>
          </>
        ) : (
          <>
          <FieldGroup>
            <div className={FIELD_ROW}>
              <span>Quantidade</span>
              <Stepper value={quantity} onChange={setQuantity} max={max} name={product.name} />
            </div>
            {needsMoney && (
              <>
                <MoneyInput key={`${action}-${status.kind}`} valueCents={total} onChange={setTotal} label={action === 'sell' ? 'Recebido no total' : 'Valor pago'} />
                <DateField value={date} onChange={setDate} />
                <PlaceField value={place} onChange={setPlace} />
              </>
            )}
          </FieldGroup>
          <button type="button" onClick={save} disabled={status.kind === 'saving' || (needsMoney && total <= 0)} className={`w-full ${BTN_PRIMARY}`}>
            {status.kind === 'saving' ? 'Salvando…' : action === 'have' ? `Adicionar em ${lang}` : action === 'buy' ? 'Registrar compra' : 'Registrar venda'}
          </button>
          </>
        )}
        <p aria-live="polite" className="text-center text-footnote empty:hidden">
          {status.kind === 'done' && <span className="font-semibold text-ok">{status.text}</span>}
          {status.kind === 'error' && status.text}
        </p>
      </div>
    </section>
  )
}
