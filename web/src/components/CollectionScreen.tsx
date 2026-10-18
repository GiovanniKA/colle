import { useState, type FormEvent } from 'react'
import type { CollectionItem } from '../collection/types'
import { collectionTotals, type CollectionState } from '../collection/useCollection'
import type { PriceQuote } from '../prices/types'
import { conditionNote, formatBRL, itemValue, shortPrice, SOURCE_LABELS, totalsBySource } from '../prices/valuation'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { type Variant, versionPrefix } from '../search/versionChips'
import { CardImage } from './CardImage'
import { AppearancePicker } from './AppearancePicker'
import { displayProductName, productValue, type ProductItem } from '../sealed/api'
import { LigaSetup } from './LigaSetup'
import { PriceMoves } from './PriceMoves'
import { WishAlert, WishlistSection } from './Wishlist'
import type { Wish } from '../wishlist/api'
import type { SavedProfile } from '../collection/accessKey'
import { Approx } from './Approx'
import { BTN_PRIMARY, BTN_SECONDARY, BTN_TEXT, ProductPhoto, ROW, SECTION_TITLE, SELECT_CHEVRON, SELECT_PILL, Switch } from './ui'
import { groupByLot, SORT_OPTIONS, sortItems, unitCost, variation, type CollectionSort } from '../collection/sort'
import { useStored } from '../lib/useStored'

type Props = {
  state: CollectionState
  quotes: PriceQuote[]
  onUnlock: (key: string) => Promise<boolean>
  onRetry: () => void
  onLock: () => void
  onSelect: (card: CardResult, variant?: Variant) => void
  onGoToSearch: () => void
  products?: ProductItem[]
  onSelectProduct?: (item: ProductItem) => void
  /** The personal key, for the "Mudou muito na Liga" list. */
  accessKey?: string | null
  wishes?: Wish[]
  /** Other profiles saved on this device (to go back from "Adicionar perfil"), and the open one's name. */
  profiles?: SavedProfile[]
  onSwitchProfile?: (key: string) => void
  profileName?: string | null
}

/** Everything owned, like a portfolio: one total on top (same as the wallet), then cards and sealed. */
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR')

export function CollectionScreen({ state, quotes, onUnlock, onRetry, onLock, onSelect, onGoToSearch, products = [], onSelectProduct, accessKey, wishes = [], profiles = [], onSwitchProfile, profileName }: Props) {
  switch (state.status) {
    case 'locked':
      return (
        <>
          <KeyForm rejected={state.keyRejected} onUnlock={onUnlock} adding={profiles.length > 0} />
          {profiles.length > 0 && onSwitchProfile && (
            <div className="mx-auto max-w-sm">
              <p className="text-footnote text-muted">Ou volte para um perfil guardado neste aparelho:</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {profiles.map((p) => (
                  <li key={p.key}>
                    <button type="button" onClick={() => onSwitchProfile(p.key)} className={BTN_SECONDARY}>
                      {p.name ?? 'Perfil'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )
    case 'loading':
      return (
        <p className="py-12 text-center text-muted" role="status">
          Carregando sua coleção…
        </p>
      )
    case 'error':
      return (
        <div className="py-12 text-center text-muted">
          Não deu para carregar a coleção.
          <button type="button" onClick={onRetry} className={`mx-auto mt-3 block ${BTN_SECONDARY}`}>
            Tentar de novo
          </button>
        </div>
      )
  }

  const { copies } = collectionTotals(state.items)
  const value = totalsBySource(state.items, quotes)
  const sealed = products.reduce((n, i) => n + i.quantity, 0)
  const sealedCents = products.reduce((sum, i) => sum + (productValue(i)?.cents ?? 0) * i.quantity, 0)
  const sealedApprox = products.some((i) => productValue(i)?.source === 'tcgplayer')
  const total = value.bySource.reduce((sum, t) => sum + t.cents, 0) + sealedCents
  const approx = sealedApprox || value.bySource.some((t) => t.source === 'tcgplayer')
  const parts = [
    ...value.bySource.map((t) => ({ label: `${SOURCE_LABELS[t.source]}, ${t.copies} ${t.copies === 1 ? 'carta' : 'cartas'}`, cents: t.cents, approx: t.source === 'tcgplayer' })),
    ...(sealed ? [{ label: `Lacrados, ${sealed} ${sealed === 1 ? 'item' : 'itens'}`, cents: sealedCents, approx: sealedApprox }] : []),
  ]
  const empty = state.items.length === 0 && products.length === 0

  return (
    <div>
      {!empty && (
        <div className="mb-6">
          <p className="font-display text-large-title font-bold">
            {approx && <Approx />}
            {formatBRL(total)}
          </p>
          <p className="text-subhead text-muted">
            {copies} {copies === 1 ? 'carta' : 'cartas'}
            {sealed ? ` e ${sealed} ${sealed === 1 ? 'lacrado' : 'lacrados'}` : ''}
          </p>
          {(parts.length > 1 || value.unpriced > 0) && (
            <ul className="mt-3">
              {parts.map((p) => (
                <li key={p.label} className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-subhead">
                  <span className="text-muted">{p.label}</span>
                  <span className="font-semibold tabular-nums">
                    {p.approx ? '≈ ' : ''}
                    {formatBRL(p.cents)}
                  </span>
                </li>
              ))}
              {value.unpriced > 0 && (
                <li className="border-t border-border py-2 text-subhead text-muted">
                  {value.unpriced} {value.unpriced === 1 ? 'carta' : 'cartas'} sem preço
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      <WishAlert wishes={wishes} />
      {accessKey && state.items.length > 0 && <PriceMoves accessKey={accessKey} items={state.items} onSelect={onSelect} />}
      {empty ? (
        <div className="py-12 text-center">
          <p className="text-body font-semibold">Sua coleção começa aqui</p>
          <p className="mt-1 text-muted">Busque uma carta ou um lacrado e toque em "Adicionar à coleção".</p>
          <button type="button" onClick={onGoToSearch} className={`mt-4 ${BTN_PRIMARY}`}>
            Buscar
          </button>
        </div>
      ) : (
        <>
          {state.items.length > 0 && <CardsSection items={state.items} quotes={quotes} onSelect={onSelect} />}
          {products.length > 0 && (
            <section className="mt-8" aria-labelledby="sealed-title">
              <h2 id="sealed-title" className={SECTION_TITLE}>
                Lacrados
              </h2>
              <ul className="mt-1">
                {products.map((item) => (
                  <ProductRow key={item.id} item={item} onSelect={() => onSelectProduct?.(item)} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <WishlistSection wishes={wishes} onSelect={onSelect} />
      <LigaSetup />
      <AppearancePicker />
      <div className="mt-8 border-t border-border pt-4">
        <button type="button" onClick={onLock} className={BTN_TEXT}>
          {profiles.length > 1 ? 'Sair deste perfil' : 'Sair deste aparelho'}
        </button>
        <p className="text-footnote text-muted">
          O app esquece a chave {profileName ? `de “${profileName}” ` : ''}aqui; para voltar, digite-a de novo.
        </p>
      </div>
    </div>
  )
}

function KeyForm({ rejected, onUnlock, adding }: { rejected: boolean; onUnlock: (key: string) => Promise<boolean>; adding: boolean }) {
  const [key, setKey] = useState('')
  const [shown, setShown] = useState(false)
  const [status, setStatus] = useState<'idle' | 'checking' | 'error'>('idle')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!key.trim()) return
    setStatus('checking')
    try {
      await onUnlock(key)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm py-10">
      <h2 className="font-display text-title1 font-bold">{adding ? 'Adicionar perfil' : 'Entrar'}</h2>
      <p className="mt-1 text-muted">
        {adding ? 'Digite a chave do outro perfil.' : 'Digite sua chave pessoal.'} Ela fica guardada neste aparelho.
      </p>
      <label htmlFor="access-key" className="mt-5 mb-1.5 block text-footnote text-muted">
        Chave pessoal
      </label>
      <div className="flex items-center rounded-group bg-surface focus-within:ring-2 focus-within:ring-accent">
        <input
          id="access-key"
          type={shown ? 'text' : 'password'}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={key}
          onChange={(event) => setKey(event.target.value)}
          className="min-w-0 flex-1 bg-transparent px-4 py-3 font-mono text-body outline-none"
        />
        <button type="button" onClick={() => setShown(!shown)} className="px-4 py-3 text-footnote font-semibold text-accent">
          {shown ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      <p role="alert" className="mt-2 min-h-6 text-footnote">
        {status === 'error'
          ? 'Não deu para conferir a chave. Verifique a internet.'
          : rejected && status === 'idle' && 'A chave não confere. Digite de novo.'}
      </p>
      <button
        type="submit"
        disabled={status === 'checking'}
        className={`mt-2 w-full ${BTN_PRIMARY}`}
      >
        {status === 'checking' ? 'Conferindo…' : 'Entrar'}
      </button>
    </form>
  )
}

const SORTS = SORT_OPTIONS.map((o) => o.value)
const copiesLabel = (items: CollectionItem[]) => {
  const { copies } = collectionTotals(items)
  return `${copies} ${copies === 1 ? 'carta' : 'cartas'}`
}

/** The owned cards, in the order the owner picks (or one group per purchase), with what each cost. */
function CardsSection({ items, quotes, onSelect }: { items: CollectionItem[]; quotes: PriceQuote[]; onSelect: (card: CardResult, variant?: Variant) => void }) {
  const [sort, setSort] = useStored<CollectionSort>('collectionSort', 'recent', SORTS)
  const [paid, setPaid] = useStored('collectionShowPaid', 'on', ['on', 'off'] as const)
  const hasCost = items.some((i) => unitCost(i) != null)
  const showCost = hasCost && paid === 'on'
  const row = (item: CollectionItem) => <CollectionRow key={item.id} item={item} price={itemValue(item, quotes)} showCost={showCost} onSelect={onSelect} />
  return (
    <section aria-labelledby="cards-title">
      <h2 id="cards-title" className={SECTION_TITLE}>
        Cartas
      </h2>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <select aria-label="Ordenar cartas" value={sort} onChange={(e) => setSort(e.target.value as CollectionSort)} className={SELECT_PILL} style={SELECT_CHEVRON}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {hasCost && (
          <span className="flex items-center gap-2 text-subhead text-muted">
            Valor pago
            <Switch checked={paid === 'on'} onChange={(on) => setPaid(on ? 'on' : 'off')} label="Mostrar valor pago e variação" />
          </span>
        )}
      </div>
      {sort === 'lot' ? (
        groupByLot(items, quotes).map((group) => (
          <div key={group.key} className="mt-5">
            <h3 className="text-body font-semibold">{group.title}</h3>
            <p className="text-footnote text-muted">
              {[group.day && day(group.day), copiesLabel(group.items), group.paidCents > 0 && `pago ${formatBRL(group.paidCents)}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <ul className="mt-1">{group.items.map(row)}</ul>
          </div>
        ))
      ) : (
        <ul className="mt-1">{sortItems(items, sort, quotes).map(row)}</ul>
      )}
    </section>
  )
}

type RowProps = { item: CollectionItem; price: PriceQuote | null; showCost: boolean; onSelect: (card: CardResult, variant?: Variant) => void }

function CollectionRow({ item, price, showCost, onSelect }: RowProps) {
  const cost = showCost ? unitCost(item) : null
  const change = cost == null ? null : variation(item, price?.price_cents ?? null)
  const tone = change == null || change === 0 ? '' : change > 0 ? 'text-ok' : 'text-loss'
  return (
    <li className={ROW}>
      <button type="button" onClick={() => onSelect(item.card, item.variant)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <CardImage card={item.card} alt={item.card.name} quality="low" className="w-11 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold">{item.card.name}</span>
          <span className="block truncate text-subhead text-muted">
            {item.quantity > 1 ? `${item.quantity}× ` : ''}
            {versionPrefix(item.card, item.variant)}
            {item.condition}, {formatNumber(item.card)}, {item.card.set_name}
          </span>
        </span>
        {(price || cost != null) && (
          <span className="shrink-0 text-right">
            {price && <span className={`block font-semibold tabular-nums ${tone}`}>{shortPrice(price)}</span>}
            {cost != null && (
              <span className="block text-caption1 tabular-nums text-muted">
                {change != null && <span className={`font-semibold ${tone}`}>{percent.format(change)} </span>}
                pago {formatBRL(cost)}
              </span>
            )}
            {price && (
              <span className="block text-caption1 text-muted">
                {item.quantity > 1 ? 'cada, ' : ''}
                {SOURCE_LABELS[price.source]}
                {conditionNote(price, item.condition)}
              </span>
            )}
          </span>
        )}
      </button>
    </li>
  )
}

function ProductRow({ item, onSelect }: { item: ProductItem; onSelect: () => void }) {
  const value = productValue(item)
  return (
    <li className={ROW}>
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <ProductPhoto src={item.product.image_url} className="h-14 w-11 shrink-0 rounded-control-inner p-0.5" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-body font-semibold">{displayProductName(item.product.name)}</span>
          <span className="block truncate text-subhead text-muted">
            {item.quantity > 1 ? `${item.quantity}× ` : ''}
            {item.language === 'EN' ? 'Inglês' : 'Português'}, {item.product.kind}
          </span>
        </span>
        {value && (
          <span className="shrink-0 text-right">
            <span className="block font-semibold tabular-nums">
              {value.source === 'tcgplayer' ? '≈ ' : ''}
              {formatBRL(value.cents)}
            </span>
            <span className="block text-caption1 text-muted">
              {item.quantity > 1 ? 'cada, ' : ''}
              {SOURCE_LABELS[value.source]}
            </span>
          </span>
        )}
      </button>
    </li>
  )
}
