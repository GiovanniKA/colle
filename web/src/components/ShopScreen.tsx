import { useEffect, useState } from 'react'
import type { CollectionItem } from '../collection/types'
import type { PriceQuote } from '../prices/types'
import { conditionNote, formatBRL, itemValue, shortPrice, SOURCE_LABELS } from '../prices/valuation'
import { displayProductName, type ProductItem } from '../sealed/api'
import { versionPrefix } from '../search/versionChips'
import { shopApi, shopUrl, type PriceMode, type PublicShop as PublicShopData, type Shop, type ShopItem, type ShopKind } from '../shop/api'
import { CardImage } from './CardImage'
import { MoneyInput } from './MoneyInput'
import { PublicShop } from './PublicShop'
import { FIELD_ROW, FieldGroup } from './MovementForm'
import { BottomPrompt, BTN_PRIMARY, BTN_SECONDARY, BTN_TEXT, Chevron, ProductPhoto, ROW, SECTION_TITLE, Segmented, Stepper, Switch } from './ui'

type Props = { accessKey: string; cards: CollectionItem[]; products: ProductItem[]; quotes: PriceQuote[]; onClose: () => void }

/** One owned line that can go in the shop: a card (version + condition) or a sealed product (language). */
type Owned = {
  kind: ShopKind; id: string; name: string; detail: string; owned: number; art: React.ReactNode; value: string | null
  /** Today's Liga price of one, for "% da Liga" before the item is in the shop (null: none). */
  liga: { cents: number; condition?: string } | null
}

const TOKEN_KEY = 'shop-token' // the code is only shown once; kept here to share the same link again
const DAYS = [
  { value: '1', label: '1 dia' },
  { value: '3', label: '3 dias' },
  { value: '7', label: '7 dias' },
] as const
const MODES: { value: PriceMode; label: string }[] = [
  { value: 'fixed', label: 'Valor' },
  { value: 'percent', label: '% da Liga' },
  { value: 'ask', label: 'A combinar' },
]
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** A card line of the collection as the shop lists it. */
function ownedCard(i: CollectionItem, quotes: PriceQuote[]): Owned {
  const quote = itemValue(i, quotes)
  const version = versionPrefix(i.card, i.variant).replace(/, $/, '')
  return {
    kind: 'card', id: i.id, name: i.card.name, owned: i.quantity,
    detail: [`${i.card.set_name} #${i.card.local_id}`, version, i.condition].filter(Boolean).join(' · '),
    art: <CardImage card={i.card} alt="" quality="low" className="w-10 shrink-0" />,
    value: priceLabel(quote, i.condition),
    liga: quote?.source === 'liga' ? { cents: quote.price_cents, condition: conditionNote(quote, i.condition) ? (quote.condition ?? undefined) : undefined } : null,
  }
}

const shopItemOf = (items: ShopItem[], o: Pick<Owned, 'kind' | 'id'>) =>
  items.find((s) => (o.kind === 'card' ? s.collection_item_id : s.product_item_id) === o.id)

/** The items with this one as saved (null = taken out): no second trip to reload the shop. */
const withSaved = (items: ShopItem[], o: Owned, saved: ShopItem | null) => [...items.filter((s) => s !== shopItemOf(items, o)), ...(saved ? [saved] : [])]

/** What the link shows for an item: the price, or why it is "a combinar". */
const shopPrice = (s: ShopItem) => (s.final_cents != null ? formatBRL(s.final_cents) : s.price_mode === 'percent' ? 'Sem Liga: a combinar' : 'A combinar')

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

/** The owner's shop: the ad text, what is up for sale or trade, and the link / image to share. */
export function ShopScreen({ accessKey, cards, products, quotes, onClose }: Props) {
  const api = shopApi()
  const [shop, setShop] = useState<Shop | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Owned | null>(null)
  const [preview, setPreview] = useState(false)

  useEffect(() => {
    shopApi().get(accessKey).then(setShop, (e: Error) => setError(e.message))
  }, [accessKey])

  const owned: Owned[] = [
    ...cards.map((i) => ownedCard(i, quotes)),
    ...products.map((i) => ({
      kind: 'product' as const, id: i.id, name: displayProductName(i.product.name), owned: i.quantity,
      detail: `${i.product.kind} · ${i.language === 'PT' ? 'Português' : 'Inglês'}`,
      art: <ProductPhoto src={i.product.image_url} className="h-14 w-10 shrink-0 rounded-control-inner p-0.5" />,
      value: i.liga ? `Liga ${formatBRL(i.liga.price_cents)}` : null,
      liga: i.liga ? { cents: i.liga.price_cents } : null,
    })),
  ]
  const inShop = (o: Owned) => (shop ? shopItemOf(shop.items, o) : undefined)
  const listed = owned.filter(inShop)
  const rest = owned.filter((o) => !inShop(o))

  const reload = () => api.get(accessKey).then(setShop, (e: Error) => setError(e.message))

  return (
    <div role="dialog" aria-modal="true" aria-label="Lojinha" className="fixed inset-0 z-40 overflow-y-auto bg-bg">
      <div className="mx-auto max-w-xl px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-24">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-large-title font-bold">Lojinha</h2>
          <button type="button" onClick={onClose} className={BTN_TEXT}>
            Fechar
          </button>
        </div>
        {error && <p className="mt-4 text-loss">{error}</p>}
        {!shop && !error && (
          <p className="mt-8 text-center text-muted" role="status">
            Carregando…
          </p>
        )}
        {shop && (
          <>
            <LinkBox accessKey={accessKey} shop={shop} onChanged={reload} onPreview={() => setPreview(true)} />
            <AdText accessKey={accessKey} shop={shop} onSaved={setShop} />
            <BulkPercent
              listed={listed.length}
              total={owned.length}
              onApply={async (percent, everything) => setShop(await api.applyPercent(accessKey, percent, everything))}
            />

            <section className="mt-8" aria-labelledby="listed-title">
              <h3 id="listed-title" className={SECTION_TITLE}>
                Na lojinha{listed.length ? `: ${listed.length}` : ''}
              </h3>
              {listed.length === 0 ? (
                <p className="mt-1 text-muted">Toque num item da sua coleção, abaixo, para pôr na lojinha.</p>
              ) : (
                <ShopTotal items={shop.items} />
              )}
              <ul className="mt-1">
                {listed.map((o) => (
                  <OwnedRow key={o.id} item={o} shopItem={inShop(o)} onClick={() => setEditing(o)} />
                ))}
              </ul>
            </section>

            <section className="mt-8" aria-labelledby="rest-title">
              <h3 id="rest-title" className={SECTION_TITLE}>
                Da sua coleção
              </h3>
              {rest.length === 0 && <p className="mt-1 text-muted">Tudo o que você tem já está na lojinha.</p>}
              <ul className="mt-1">
                {rest.map((o) => (
                  <OwnedRow key={o.id} item={o} onClick={() => setEditing(o)} />
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
      {editing && (
        <ItemEditor
          key={editing.id}
          item={editing}
          current={inShop(editing)}
          onClose={() => setEditing(null)}
          onSave={async (quantity, mode, cents, percent) => {
            const saved = await api.setItem(accessKey, editing.kind, editing.id, quantity, { mode, cents, percent })
            setShop((s) => s && { ...s, items: withSaved(s.items, editing, saved) })
            setEditing(null)
          }}
        />
      )}
      {preview && shop && (
        <div role="dialog" aria-modal="true" aria-label="Como fica a lojinha" className="fixed inset-0 z-50 overflow-y-auto bg-bg">
          <div className="sticky top-0 z-10 flex justify-end bg-bg px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
            <button type="button" onClick={() => setPreview(false)} className={BTN_TEXT}>
              Fechar
            </button>
          </div>
          <PublicShop token="preview" open={() => Promise.resolve(previewOf(shop))} preview />
        </div>
      )}
    </div>
  )
}

/** The page the link would show if it were made now (same order and fields as shop_publish). */
export function previewOf(shop: Shop): PublicShopData {
  const items = shop.items
    .filter((s) => s.quantity > 0)
    .map((s) => ({
      kind: s.kind, name: s.name, set_name: s.set_name, number: s.number, variant: s.variant, condition: s.condition,
      language: s.language, kind_name: s.kind_name, quantity: s.quantity, image_url: s.image_url,
      fallback_image_small: s.fallback_image_small, fallback_image_large: s.fallback_image_large,
      price_cents: s.final_cents ?? undefined,
      liga_cents: shop.show_liga ? (s.liga_cents ?? undefined) : undefined,
      liga_condition: shop.show_liga && s.liga_condition && s.liga_condition !== s.condition ? s.liga_condition : undefined,
    }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name))
  const now = new Date().toISOString()
  return { title: shop.title, description: shop.description, priced_at: now, expires_at: now, items }
}

/** "À venda: R$ 250,00 · 2 a combinar" (the price of the copies put up, as the link would show it). */
function ShopTotal({ items }: { items: ShopItem[] }) {
  const total = items.reduce((sum, s) => sum + (s.final_cents ?? 0) * s.quantity, 0)
  const ask = items.filter((s) => s.final_cents == null).length
  return (
    <p className="mt-1 text-subhead text-muted">
      À venda: <span className="font-semibold text-text">{formatBRL(total)}</span>
      {ask ? ` · ${ask} a combinar` : ''}
    </p>
  )
}

/** "Lojinha" on the card screen: each owned copy, in the shop or not, with the same editor as the shop screen. */
export function CardShop({ accessKey, owned, quotes }: { accessKey: string; owned: CollectionItem[]; quotes: PriceQuote[] }) {
  const [items, setItems] = useState<ShopItem[] | null>(null)
  const [editing, setEditing] = useState<Owned | null>(null)

  useEffect(() => {
    shopApi().get(accessKey).then((s) => setItems(s.items), () => setItems(null))
  }, [accessKey])

  if (!owned.length || !items) return null
  return (
    <section className="mt-8" aria-labelledby="card-shop-title">
      <h3 id="card-shop-title" className={SECTION_TITLE}>
        Lojinha
      </h3>
      <ul className="mt-1">
        {owned.map((i) => {
          const o = ownedCard(i, quotes)
          const s = shopItemOf(items, o)
          return (
            <li key={i.id} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className="block">{versionPrefix(i.card, i.variant) + i.condition}</span>
                <span className="block text-footnote text-muted">
                  {s ? (
                    <>
                      {s.quantity} de {i.quantity} · <span className="font-semibold text-accent">{shopPrice(s)}</span>
                    </>
                  ) : (
                    'Fora da lojinha'
                  )}
                </span>
              </span>
              <button type="button" onClick={() => setEditing(o)} className={BTN_TEXT}>
                {s ? 'Editar' : 'Pôr na lojinha'}
              </button>
            </li>
          )
        })}
      </ul>
      {editing && (
        <ItemEditor
          key={editing.id}
          item={editing}
          current={shopItemOf(items, editing)}
          onClose={() => setEditing(null)}
          onSave={async (quantity, mode, cents, percent) => {
            const saved = await shopApi().setItem(accessKey, editing.kind, editing.id, quantity, { mode, cents, percent })
            setItems((list) => list && withSaved(list, editing, saved))
            setEditing(null)
          }}
        />
      )}
    </section>
  )
}

function OwnedRow({ item, shopItem, onClick }: { item: Owned; shopItem?: ShopItem; onClick: () => void }) {
  const price = shopItem && shopPrice(shopItem)
  return (
    <li className={ROW}>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 text-left">
        {item.art}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.name}</span>
          <span className="block truncate text-subhead text-muted">{item.detail}</span>
          {item.value && <span className="block text-footnote text-muted">{item.value} cada</span>}
          {shopItem && (
            <span className="block text-footnote">
              {shopItem.quantity} de {item.owned} · <span className="font-semibold text-accent">{price}</span>
              {shopItem.price_mode === 'percent' ? ` (${shopItem.percent}% da Liga)` : ''}
            </span>
          )}
        </span>
        <span className="text-footnote text-muted">{shopItem ? 'Editar' : `${item.owned} un.`}</span>
      </button>
    </li>
  )
}

function ItemEditor({ item, current, onClose, onSave }: {
  item: Owned
  current?: ShopItem
  onClose: () => void
  onSave: (quantity: number, mode: PriceMode, cents?: number, percent?: number) => Promise<void>
}) {
  const [quantity, setQuantity] = useState(current?.quantity ?? item.owned)
  const [mode, setMode] = useState<PriceMode>(current?.price_mode ?? 'percent')
  const [cents, setCents] = useState(current?.price_cents ?? 0)
  const [percent, setPercent] = useState(current?.percent ?? 90)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const valid = mode === 'ask' || (mode === 'fixed' ? cents > 0 : percent >= 1 && percent <= 500)
  const liga =
    current?.liga_cents != null
      ? { cents: current.liga_cents, condition: current.liga_condition && current.liga_condition !== current.condition ? current.liga_condition : undefined }
      : item.liga

  const save = async (q: number) => {
    setStatus('saving')
    try {
      await onSave(q, mode, mode === 'fixed' ? cents : undefined, mode === 'percent' ? percent : undefined)
    } catch {
      setStatus('error')
    }
  }

  return (
    <BottomPrompt
      title={item.name}
      onClose={onClose}
      closeLabel="Cancelar"
      action={{ label: status === 'saving' ? 'Salvando…' : current ? 'Salvar' : 'Pôr na lojinha', onClick: () => save(quantity), disabled: !valid || status === 'saving' }}
    >
      <p>{item.detail}</p>
      <div className="mt-3 flex items-center justify-between text-text">
        <span>Disponível (de {item.owned})</span>
        <Stepper value={quantity} min={1} max={item.owned} name={item.name} onChange={setQuantity} />
      </div>
      <div className="mt-3">
        <Segmented label="Preço" options={MODES} value={mode} onChange={setMode} size="sm" />
      </div>
      <div className="mt-3">
        {mode === 'fixed' && (
          <FieldGroup>
            <MoneyInput label="Preço" valueCents={cents} onChange={setCents} />
          </FieldGroup>
        )}
        {mode === 'percent' && (
          <FieldGroup>
            <label className={FIELD_ROW}>
              <span>Porcentagem da Liga</span>
              <span className="flex items-center text-text">
                <input
                  inputMode="numeric"
                  value={percent || ''}
                  onChange={(e) => setPercent(Number(e.target.value.replace(/\D/g, '').slice(0, 3)))}
                  aria-label="Porcentagem da Liga"
                  className="w-14 bg-transparent text-right text-callout font-semibold outline-none"
                />
                %
              </span>
            </label>
          </FieldGroup>
        )}
        {mode === 'percent' && (
          <p className="mt-1 text-footnote">
            {liga
              ? `Liga hoje: ${formatBRL(liga.cents)}${liga.condition ? ` (preço de ${liga.condition})` : ''} → ${formatBRL(Math.round((liga.cents * percent) / 10000) * 100)}`
              : 'Sem preço da Liga hoje: fica "a combinar" até ter.'}
          </p>
        )}
        {mode === 'ask' && <p className="text-footnote">Aparece como "A combinar".</p>}
      </div>
      {current && (
        <button type="button" onClick={() => save(0)} className={`mt-2 ${BTN_TEXT} text-loss`}>
          Tirar da lojinha
        </button>
      )}
      <p aria-live="polite" className="mt-1 text-footnote">
        {status === 'error' && 'Não deu para salvar. Tente de novo.'}
      </p>
    </BottomPrompt>
  )
}

function AdText({ accessKey, shop, onSaved }: { accessKey: string; shop: Shop; onSaved: (shop: Shop) => void }) {
  const [title, setTitle] = useState(shop.title ?? '')
  const [text, setText] = useState(shop.description)
  const [showLiga, setShowLiga] = useState(shop.show_liga)
  const [message, setMessage] = useState('')
  const failed = () => setMessage('Não deu para salvar. Tente de novo.')
  const save = (description: string, liga: boolean) =>
    shopApi().setSettings(accessKey, description, liga).then((s) => {
      setMessage('')
      onSaved(s)
    }, failed)
  return (
    <section className="mt-6" aria-labelledby="ad-title">
      <h3 id="ad-title" className={SECTION_TITLE}>
        Anúncio
      </h3>
      <input
        value={title}
        maxLength={60}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() =>
          title.trim() !== (shop.title ?? '') &&
          shopApi().setTitle(accessKey, title).then((s) => {
            setMessage('')
            onSaved(s)
          }, failed)
        }
        placeholder="Nome da lojinha (ex.: Lojinha do Gio)"
        aria-label="Nome da lojinha"
        className="mt-2 min-h-11 w-full rounded-group bg-surface px-3 text-callout font-semibold outline-none placeholder:font-normal placeholder:text-muted"
      />
      <textarea
        value={text}
        maxLength={500}
        rows={3}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== shop.description && save(text, showLiga)}
        placeholder="Ex.: Aceito troca e venda. Entrego em São Paulo."
        aria-label="Texto do anúncio"
        className="mt-2 w-full rounded-group bg-surface p-3 text-callout outline-none placeholder:text-muted"
      />
      <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
        <span id="show-liga">Mostrar o preço da Liga ao lado</span>
        <Switch
          checked={showLiga}
          label="Mostrar o preço da Liga ao lado"
          onChange={(on) => {
            setShowLiga(on)
            void save(text, on)
          }}
        />
      </div>
      <p aria-live="polite" className="text-footnote text-loss empty:hidden">
        {message}
      </p>
    </section>
  )
}

function LinkBox({ accessKey, shop, onChanged, onPreview }: { accessKey: string; shop: Shop; onChanged: () => void; onPreview: () => void }) {
  const [days, setDays] = useState<'1' | '3' | '7'>('3')
  const [token, setToken] = useState(readToken)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const url = shop.link && token ? shopUrl(token) : null

  const publish = async () => {
    setBusy(true)
    setMessage('')
    try {
      const { token } = await shopApi().publish(accessKey, Number(days) as 1 | 3 | 7)
      try {
        localStorage.setItem(TOKEN_KEY, token)
      } catch {
        // storage blocked: the link still works, shared right now
      }
      setToken(token)
      onChanged()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Não deu para gerar o link.')
    } finally {
      setBusy(false)
    }
  }
  const share = async () => {
    if (!url) return
    try {
      if (navigator.share) await navigator.share({ title: 'Lojinha', url })
      else {
        await navigator.clipboard.writeText(url)
        setMessage('Link copiado.')
      }
    } catch {
      // closed the share sheet
    }
  }

  return (
    <div className="mt-4 rounded-card bg-surface p-4">
      {shop.link ? (
        <>
          <p className="font-semibold">Link ativo até {when(shop.link.expires_at)}</p>
          <p className="mt-1 text-footnote text-muted">Mostra a lojinha como estava em {when(shop.link.created_at)}. Mudou algo? Gere de novo (o link antigo para).</p>
          {url ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={share} className={BTN_PRIMARY}>
                Compartilhar link
              </button>
              <a href={url} target="_blank" rel="noreferrer" className={BTN_SECONDARY}>
                Abrir página e imagem
              </a>
            </div>
          ) : (
            <p className="mt-2 text-footnote">O link foi criado em outro aparelho. Para compartilhar daqui, gere um novo (o de lá para de funcionar).</p>
          )}
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm('Desativar o link agora? Quem abrir vai ver que ele expirou.')) return
              await shopApi().unpublish(accessKey)
              onChanged()
            }}
            className={`mt-2 ${BTN_TEXT} text-loss`}
          >
            Desativar agora
          </button>
        </>
      ) : (
        <p className="font-semibold">Nenhum link ativo</p>
      )}
      <div className="mt-4">
        <Segmented label="Validade do link" options={DAYS.map((d) => ({ ...d }))} value={days} onChange={setDays} size="sm" />
      </div>
      <button type="button" onClick={publish} disabled={busy} className={`mt-3 w-full ${shop.link ? BTN_SECONDARY : BTN_PRIMARY}`}>
        {busy ? 'Gerando…' : shop.link ? 'Gerar link novo' : 'Gerar link'}
      </button>
      <button type="button" onClick={onPreview} disabled={!shop.items.length} className={`mt-2 w-full ${BTN_TEXT} disabled:text-off`}>
        Ver como fica (e gerar imagem)
      </button>
      <p aria-live="polite" className="mt-2 text-footnote">
        {message}
      </p>
    </div>
  )
}

/** "Liga R$ 12,00", or the source it came from when the Liga has none. */
function priceLabel(quote: PriceQuote | null, condition: string): string | null {
  if (!quote) return null
  const note = conditionNote(quote, condition) ? ` (preço de ${quote.condition})` : ''
  return quote.source === 'liga' ? `Liga ${formatBRL(quote.price_cents)}${note}` : `${SOURCE_LABELS[quote.source]} ${shortPrice(quote)}`
}

/** One % of the Liga for many items at once: those already in the shop, or the whole collection. */
function BulkPercent({ listed, total, onApply }: { listed: number; total: number; onApply: (percent: number, everything: boolean) => Promise<void> }) {
  const [percent, setPercent] = useState(90)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const valid = percent >= 1 && percent <= 500
  const apply = async (everything: boolean) => {
    const count = everything ? total : listed
    if (everything && !window.confirm(`Pôr os ${total} itens da coleção na lojinha a ${percent}% da Liga, com todas as cópias?`)) return
    setBusy(true)
    setMessage('')
    try {
      await onApply(percent, everything)
      setMessage(`${count} ${count === 1 ? 'item' : 'itens'} a ${percent}% da Liga.`)
    } catch {
      setMessage('Não deu para aplicar a todos. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <details className="group mt-6">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className={SECTION_TITLE}>Aplicar a todas</span>
        <Chevron />
      </summary>
      <FieldGroup>
        <label className={FIELD_ROW}>
          <span>Porcentagem da Liga</span>
          <span className="flex items-center text-text">
            <input
              inputMode="numeric"
              value={percent || ''}
              onChange={(e) => setPercent(Number(e.target.value.replace(/\D/g, '').slice(0, 3)))}
              aria-label="Porcentagem da Liga para todas"
              className="w-14 bg-transparent text-right text-callout font-semibold outline-none"
            />
            %
          </span>
        </label>
      </FieldGroup>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => apply(false)} disabled={!valid || busy || listed === 0} className={BTN_SECONDARY}>
          Às da lojinha ({listed})
        </button>
        <button type="button" onClick={() => apply(true)} disabled={!valid || busy || total === 0} className={BTN_SECONDARY}>
          Pôr toda a coleção ({total})
        </button>
      </div>
      <p aria-live="polite" className="mt-2 text-footnote">
        {busy ? 'Aplicando…' : message}
      </p>
    </details>
  )
}
