import { useState, type FormEvent } from 'react'
import { AccessError } from '../collection/api'
import type { CollectionItem } from '../collection/types'
import { collectionTotals, type CollectionState } from '../collection/useCollection'
import type { PriceQuote } from '../prices/types'
import { formatBRL, itemValue, shortPrice, SOURCE_LABELS, totalsBySource } from '../prices/valuation'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { variantLabel, type Variant } from '../search/versionChips'
import { CardImage } from './CardImage'
import { AppearancePicker } from './AppearancePicker'
import { productValue, type ProductItem } from '../sealed/api'
import { LigaSetup } from './LigaSetup'

type Props = {
  state: CollectionState
  quotes: PriceQuote[]
  onUnlock: (key: string) => Promise<boolean>
  onSetQuantity: (id: string, quantity: number) => Promise<void>
  onRetry: () => void
  onLock: () => void
  onSelect: (card: CardResult, variant?: Variant) => void
  onGoToSearch: () => void
  products?: ProductItem[]
  onSelectProduct?: (item: ProductItem) => void
  onSetProductQuantity?: (id: string, quantity: number) => Promise<void>
}

export function CollectionScreen({ state, quotes, onUnlock, onSetQuantity, onRetry, onLock, onSelect, onGoToSearch, products = [], onSelectProduct, onSetProductQuantity }: Props) {
  switch (state.status) {
    case 'locked':
      return <KeyForm rejected={state.keyRejected} onUnlock={onUnlock} />
    case 'loading':
      return <p className="py-12 text-center text-muted" role="status">Carregando sua coleção…</p>
    case 'error':
      return (
        <div className="py-12 text-center text-muted">
          Não deu para carregar a coleção
          <button type="button" onClick={onRetry} className="mx-auto mt-3 block rounded-xl border border-border px-4 py-2 font-semibold text-accent">
            Tentar de novo
          </button>
        </div>
      )
  }

  const { copies, cards } = collectionTotals(state.items)
  const value = totalsBySource(state.items, quotes)
  const [main, ...rest] = value.bySource
  return (
    <div>
      <div className="mb-6">
        {main ? (
          <>
            <p className="font-display text-[34px] leading-tight font-bold tracking-tight">
              {main.source === 'tcgplayer' ? '≈ ' : ''}
              {formatBRL(main.cents)}
            </p>
            <p className="text-sm text-muted">
              Valor pela {SOURCE_LABELS[main.source]}, {main.copies} {main.copies === 1 ? 'carta' : 'cartas'}
            </p>
          </>
        ) : (
          state.items.length > 0 && <p className="text-muted">Nenhuma carta com preço ainda.</p>
        )}
        {(rest.length > 0 || value.unpriced > 0 || products.length > 0) && (
          <ul className="mt-3">
            {rest.map((total) => (
              <li key={total.source} className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-sm">
                <span className="text-muted">
                  {SOURCE_LABELS[total.source]}, {total.copies} {total.copies === 1 ? 'carta' : 'cartas'}
                </span>
                <span className="font-semibold">
                  {total.source === 'tcgplayer' ? '≈ ' : ''}
                  {formatBRL(total.cents)}
                </span>
              </li>
            ))}
            {products.length > 0 && (
              <li className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-sm">
                <span className="text-muted">
                  Lacrados, {products.reduce((n, i) => n + i.quantity, 0)} {products.reduce((n, i) => n + i.quantity, 0) === 1 ? 'item' : 'itens'}
                </span>
                <span className="font-semibold">{formatBRL(products.reduce((sum, i) => sum + (productValue(i)?.cents ?? 0) * i.quantity, 0))}</span>
              </li>
            )}
            {value.unpriced > 0 && (
              <li className="border-t border-border py-2 text-sm text-muted">
                {value.unpriced} {value.unpriced === 1 ? 'carta' : 'cartas'} sem preço
              </li>
            )}
          </ul>
        )}
        <div className="mt-3 flex items-baseline justify-between gap-4 text-sm text-muted">
          <p>
            <span className="text-text">{copies.toLocaleString('pt-BR')}</span> {copies === 1 ? 'carta' : 'cartas'}, {cards.toLocaleString('pt-BR')}{' '}
            {cards === 1 ? 'diferente' : 'diferentes'}
          </p>
          <button type="button" onClick={onLock} className="-my-2 px-2 py-2.5 text-accent">
            Sair
          </button>
        </div>
      </div>
      {state.items.length === 0 ? (
        <div className="py-12 text-center text-muted">
          Sua coleção está vazia.
          <button type="button" onClick={onGoToSearch} className="mx-auto mt-3 block rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
            Buscar uma carta
          </button>
        </div>
      ) : (
        <ul>
          {state.items.map((item) => (
            <CollectionRow key={item.id} item={item} price={itemValue(item, quotes)} onSetQuantity={onSetQuantity} onSelect={onSelect} />
          ))}
        </ul>
      )}
      {products.length > 0 && (
        <section className="mt-8" aria-labelledby="sealed-title">
          <h2 id="sealed-title" className="font-display text-xl font-bold tracking-tight">
            Lacrados
          </h2>
          <ul className="mt-1">
            {products.map((item) => (
              <ProductRow key={item.id} item={item} onSelect={() => onSelectProduct?.(item)} onSetQuantity={onSetProductQuantity} />
            ))}
          </ul>
        </section>
      )}
      <LigaSetup />
      <AppearancePicker />
    </div>
  )
}

function KeyForm({ rejected, onUnlock }: { rejected: boolean; onUnlock: (key: string) => Promise<boolean> }) {
  const [key, setKey] = useState('')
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
      <h2 className="font-display text-2xl font-semibold">Entrar</h2>
      <p className="mt-1 text-muted">Digite sua chave pessoal. Ela fica guardada neste aparelho.</p>
      <label htmlFor="access-key" className="mt-5 mb-1.5 block text-sm text-muted">
        Chave pessoal
      </label>
      <input
        id="access-key"
        type="password"
        autoComplete="current-password"
        value={key}
        onChange={(event) => setKey(event.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-base focus:border-accent focus:outline-none"
      />
      <p role="alert" className="mt-2 min-h-6 text-sm">
        {status === 'error'
          ? 'Não deu para conferir a chave. Verifique a internet.'
          : rejected && status === 'idle' && 'A chave não confere. Digite de novo.'}
      </p>
      <button
        type="submit"
        disabled={status === 'checking'}
        className="mt-2 w-full rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent active:scale-[0.97] disabled:opacity-60"
      >
        {status === 'checking' ? 'Conferindo…' : 'Entrar'}
      </button>
    </form>
  )
}

function CollectionRow({
  item,
  price,
  onSetQuantity,
  onSelect,
}: {
  item: CollectionItem
  price: PriceQuote | null
  onSetQuantity: (id: string, quantity: number) => Promise<void>
  onSelect: (card: CardResult, variant?: Variant) => void
}) {
  const [busy, setBusy] = useState(false)
  const change = async (quantity: number) => {
    if (quantity === 0 && !window.confirm(`Remover ${item.card.name} (${variantLabel(item.variant)} · ${item.condition}) da coleção?`)) return
    setBusy(true)
    try {
      await onSetQuantity(item.id, quantity)
    } catch (error) {
      // A refused key already sends the screen back to the key form.
      if (!(error instanceof AccessError)) window.alert('Não deu para salvar. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }
  const step = 'h-8 w-8 shrink-0 rounded-full bg-placeholder text-base font-semibold disabled:opacity-40'

  return (
    <li className="flex items-center gap-3 border-b border-border py-3 last:border-0">
      <button type="button" onClick={() => onSelect(item.card, item.variant)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <CardImage card={item.card} alt={item.card.name} quality="low" className="w-12 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.card.name}</span>
          <span className="block truncate text-sm text-muted">
            {item.card.set_name}, {formatNumber(item.card)}
          </span>
          <span className="block truncate text-sm text-muted">
            {variantLabel(item.variant)}, {item.condition}
          </span>
        </span>
        {price && (
          <span className="shrink-0 text-right">
            <span className={`block font-semibold ${price.source === 'tcgplayer' ? 'text-muted' : ''}`}>{shortPrice(price)}</span>
            <span className="block text-xs text-muted">
              {item.quantity > 1 ? 'cada, ' : ''}
              {SOURCE_LABELS[price.source]}
            </span>
          </span>
        )}
      </button>
      <div className="flex flex-col items-center gap-1" aria-label={`Quantidade de ${item.card.name}`}>
        <button type="button" className={step} disabled={busy} onClick={() => change(item.quantity + 1)} aria-label="Aumentar">
          +
        </button>
        <span className="text-sm font-semibold">{item.quantity}</span>
        <button type="button" className={step} disabled={busy} onClick={() => change(item.quantity - 1)} aria-label={item.quantity === 1 ? 'Remover' : 'Diminuir'}>
          {item.quantity === 1 ? '×' : '−'}
        </button>
      </div>
    </li>
  )
}

function ProductRow({ item, onSelect, onSetQuantity }: { item: ProductItem; onSelect: () => void; onSetQuantity?: (id: string, quantity: number) => Promise<void> }) {
  const value = productValue(item)
  const change = async (quantity: number) => {
    if (quantity === 0 && !window.confirm(`Remover ${item.product.name} da coleção?`)) return
    try {
      await onSetQuantity?.(item.id, quantity)
    } catch {
      window.alert('Não deu para salvar. Tente de novo.')
    }
  }
  const step = 'h-8 w-8 shrink-0 rounded-full bg-placeholder text-base font-semibold'
  return (
    <li className="flex items-center gap-3 border-b border-border py-3 last:border-0">
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="flex h-14 w-12 shrink-0 items-center justify-center">
          {item.product.image_url && <img src={item.product.image_url} alt="" className="max-h-full max-w-full object-contain" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.product.name}</span>
          <span className="block truncate text-sm text-muted">{item.product.set_name}</span>
          <span className="block text-sm text-muted">
            {item.product.kind}, {item.language === 'EN' ? 'inglês' : 'português'}
          </span>
        </span>
        {value && (
          <span className="shrink-0 text-right">
            <span className={`block font-semibold ${value.source === 'tcgplayer' ? 'text-muted' : ''}`}>
              {value.source === 'tcgplayer' ? '≈ ' : ''}
              {formatBRL(value.cents)}
            </span>
            <span className="block text-xs text-muted">
              {item.quantity > 1 ? 'cada, ' : ''}
              {value.source === 'liga' ? 'Liga' : 'TCGplayer'}
            </span>
          </span>
        )}
      </button>
      <div className="flex flex-col items-center gap-1" aria-label={`Quantidade de ${item.product.name}`}>
        <button type="button" className={step} onClick={() => change(item.quantity + 1)} aria-label="Aumentar">
          +
        </button>
        <span className="text-sm font-semibold">{item.quantity}</span>
        <button type="button" className={step} onClick={() => change(item.quantity - 1)} aria-label={item.quantity === 1 ? 'Remover' : 'Diminuir'}>
          {item.quantity === 1 ? '×' : '−'}
        </button>
      </div>
    </li>
  )
}
