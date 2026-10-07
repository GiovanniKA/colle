import { useEffect, useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { LANGUAGES, ligaProductUrl, productsApi, rememberProductTarget, type Language, type ProductItem, type ProductMovement } from '../sealed/api'
import type { Product } from '../sealed/products'
import { formatSignedBRL } from '../wallet/money'
import { ArtPage } from './ArtPage'
import { MoneyInput } from './MoneyInput'
import { DateField, FIELD_ROW, PlaceField } from './MovementForm'

type Props = {
  product: Product
  accessKey: string | null
  /** What the owner has of this product (one line per language). */
  owned: ProductItem[]
  onChanged: () => void
  onBack: () => void
}

type Action = 'have' | 'buy' | 'sell'
const ACTIONS: { value: Action; label: string }[] = [
  { value: 'have', label: 'Já tenho' },
  { value: 'buy', label: 'Comprei' },
  { value: 'sell', label: 'Vendi' },
]
const KIND_LABEL: Record<ProductMovement['kind'], string> = { add: 'Entrada', buy: 'Compra', sell: 'Venda' }
const today = () => new Date().toLocaleDateString('sv-SE')
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('pt-BR')

/** A sealed product: one price (Liga in the chosen language, or the converted TCGplayer one) and what you did with it. */
export function ProductPage({ product, accessKey, owned, onChanged, onBack }: Props) {
  const api = productsApi()
  const [language, setLanguage] = useState<Language>(owned[0]?.language ?? 'EN')
  const [liga, setLiga] = useState<Awaited<ReturnType<typeof api.ligaLatest>>>([])
  const [movements, setMovements] = useState<ProductMovement[]>([])
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!accessKey) return
    const api = productsApi()
    api.ligaLatest(accessKey, product.id).then(setLiga, () => setLiga([]))
    api.movements(accessKey, product.id).then(setMovements, () => setMovements([]))
  }, [accessKey, product.id, reload])

  const ligaPrice = liga.find((l) => l.language === language)
  const item = owned.find((i) => i.language === language)
  const released = product.released_on ? `, lançado em ${day(product.released_on)}` : ''

  return (
    <ArtPage
      art={product.image_url}
      labelledBy="product-title"
      onBack={onBack}
      hero={
        product.image_url ? (
          <img src={product.image_url} alt={product.name} className="mx-auto mt-2 max-h-72 w-auto max-w-[80%] object-contain drop-shadow-2xl" />
        ) : (
          <div className="mx-auto mt-2 flex h-48 items-center justify-center text-off">Sem foto</div>
        )
      }
    >
      <div className="mt-6">
        <p className="text-sm text-muted">{product.set_name}</p>
        <h2 id="product-title" className="font-display text-[28px] leading-tight font-bold tracking-tight">
          {product.name}
        </h2>
        <p className="mt-0.5 text-muted">
          {product.kind}
          {released}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 rounded-[10px] bg-placeholder p-0.5" role="radiogroup" aria-label="Idioma">
        {LANGUAGES.map((l) => (
          <button
            key={l.value}
            type="button"
            role="radio"
            aria-checked={language === l.value}
            onClick={() => setLanguage(l.value)}
            className={`rounded-lg py-1.5 text-sm font-semibold ${language === l.value ? 'bg-surface shadow-sm' : 'text-muted'}`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {ligaPrice ? (
          <>
            <p className="font-display text-[34px] leading-none font-bold tracking-tight">{formatBRL(ligaPrice.price_cents)}</p>
            <p className="mt-1.5 text-sm text-muted">Liga, menor preço em {language === 'EN' ? 'inglês' : 'português'}, {day(ligaPrice.collected_at)}</p>
          </>
        ) : product.price_cents !== null ? (
          <>
            <p className="font-display text-[34px] leading-none font-bold tracking-tight">≈ {formatBRL(product.price_cents)}</p>
            <p className="mt-1.5 text-sm text-muted">
              TCGplayer convertido (US$ {product.price_usd?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              {product.fx_date ? `, PTAX ${day(product.fx_date)}` : ''})
            </p>
          </>
        ) : (
          <p className="text-muted">Sem preço ainda.</p>
        )}
        {!ligaPrice && (
          <div className="mt-4 rounded-2xl bg-surface p-4 text-sm">
            <p className="font-semibold">Sem preço da Liga em {language === 'EN' ? 'inglês' : 'português'}</p>
            <p className="mt-1 text-muted">Abra a prateleira da Liga, ache o produto e toque no favorito "Salvar preço": o app pergunta se é este.</p>
            <a
              href={ligaProductUrl(product)}
              target="_blank"
              rel="noreferrer"
              onClick={() => rememberProductTarget(product, language)}
              className="mt-1 inline-block py-1 font-semibold text-accent"
            >
              Ver na Liga
            </a>
          </div>
        )}
      </div>

      {!accessKey ? (
        <p className="mt-8 text-muted">Entre com sua chave na aba Coleção para adicionar este produto.</p>
      ) : (
        <Actions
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
          <h3 id="product-history" className="font-display text-xl font-bold tracking-tight">
            Histórico
          </h3>
          <ul className="mt-1">
            {movements.map((m) => (
              <li key={m.id} className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 last:border-0">
                <span>
                  {KIND_LABEL[m.kind]} de {m.quantity}, {m.language === 'EN' ? 'inglês' : 'português'}
                  <span className="block text-xs text-muted">
                    {day(m.happened_on)}
                    {m.place ? `, ${m.place}` : ''}
                  </span>
                </span>
                <span className="text-right">
                  {m.kind !== 'add' && <span className="block font-semibold">{formatBRL(m.total_cents)}</span>}
                  {m.realized_pl_cents !== null && (
                    <span className={`block text-xs ${m.realized_pl_cents >= 0 ? 'text-ok' : 'text-loss'}`}>{formatSignedBRL(m.realized_pl_cents)}</span>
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
function Actions({ product, language, item, accessKey, onDone }: { product: Product; language: Language; item?: ProductItem; accessKey: string; onDone: () => void }) {
  const [action, setAction] = useState<Action>('have')
  const [quantity, setQuantity] = useState(1)
  const [total, setTotal] = useState(0)
  const [date, setDate] = useState(today)
  const [place, setPlace] = useState('')
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' } | { kind: 'done' | 'error'; text: string }>({ kind: 'idle' })
  const actions = item ? ACTIONS : ACTIONS.filter((a) => a.value !== 'sell')
  const max = action === 'sell' ? (item?.quantity ?? 0) : 9999
  const needsMoney = action !== 'have'

  const save = async () => {
    const api = productsApi()
    setStatus({ kind: 'saving' })
    try {
      if (action === 'sell' && item) await api.sell(accessKey, item.id, quantity, { totalCents: total, happenedOn: date, place })
      else await api.add(accessKey, product.id, language, quantity, action === 'buy' ? { totalCents: total, happenedOn: date, place } : undefined)
      setStatus({ kind: 'done', text: action === 'sell' ? 'Venda registrada' : action === 'buy' ? 'Compra registrada' : 'Adicionado à coleção' })
      setQuantity(1)
      onDone()
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Não deu para salvar.' })
    }
  }

  return (
    <section className="mt-8" aria-labelledby="product-actions">
      <h3 id="product-actions" className="font-display text-xl font-bold tracking-tight">
        Na sua coleção{item ? `: ${item.quantity}` : ''}
      </h3>
      {item && item.cost_quantity > 0 && (
        <p className="text-sm text-muted">Preço médio pago {formatBRL(Math.round(item.cost_cents / item.cost_quantity))}</p>
      )}
      <div className={`mt-3 grid rounded-[10px] bg-placeholder p-0.5 ${actions.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} role="radiogroup" aria-label="O que aconteceu">
        {actions.map((a) => (
          <button
            key={a.value}
            type="button"
            role="radio"
            aria-checked={action === a.value}
            onClick={() => {
              setAction(a.value)
              setQuantity(1)
              setStatus({ kind: 'idle' })
            }}
            className={`rounded-lg py-1.5 text-sm font-semibold ${action === a.value ? 'bg-surface shadow-sm' : 'text-muted'}`}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        <div className={FIELD_ROW}>
          <span>Quantidade</span>
          <span className="flex items-center gap-3">
            <button type="button" aria-label="Diminuir" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)} className="h-8 w-8 rounded-full bg-placeholder font-semibold disabled:opacity-40">
              −
            </button>
            <span className="w-6 text-center font-semibold" aria-live="polite">
              {quantity}
            </span>
            <button type="button" aria-label="Aumentar" disabled={quantity >= max} onClick={() => setQuantity(quantity + 1)} className="h-8 w-8 rounded-full bg-placeholder font-semibold disabled:opacity-40">
              +
            </button>
          </span>
        </div>
        {needsMoney && (
          <>
            <MoneyInput key={action} valueCents={total} onChange={setTotal} label={action === 'sell' ? 'Recebido no total' : 'Pago no total'} />
            <DateField value={date} onChange={setDate} />
            <PlaceField value={place} onChange={setPlace} />
          </>
        )}
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm">
        {status.kind === 'done' && <span className="font-semibold text-ok">{status.text}</span>}
        {status.kind === 'error' && status.text}
      </p>
      <button
        type="button"
        onClick={save}
        disabled={status.kind === 'saving' || (needsMoney && total <= 0)}
        className="mt-1 w-full rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent disabled:opacity-50"
      >
        {status.kind === 'saving' ? 'Salvando…' : action === 'have' ? `Adicionar em ${language === 'EN' ? 'inglês' : 'português'}` : action === 'buy' ? 'Registrar compra' : 'Registrar venda'}
      </button>
    </section>
  )
}
