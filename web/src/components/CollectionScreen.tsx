import { useState, type FormEvent } from 'react'
import { AccessError } from '../collection/api'
import type { CollectionItem } from '../collection/types'
import { collectionTotals, type CollectionState } from '../collection/useCollection'
import type { PriceQuote } from '../prices/types'
import { describeQuote, formatBRL, itemValue, SOURCE_LABELS, totalsBySource } from '../prices/valuation'
import { formatNumber } from '../search/groupBySet'
import type { CardResult } from '../search/types'
import { variantLabel, type Variant } from '../search/versionChips'
import { CardImage } from './CardImage'
import { AppearancePicker } from './AppearancePicker'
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
}

export function CollectionScreen({ state, quotes, onUnlock, onSetQuantity, onRetry, onLock, onSelect, onGoToSearch }: Props) {
  switch (state.status) {
    case 'locked':
      return <KeyForm rejected={state.keyRejected} onUnlock={onUnlock} />
    case 'loading':
      return <p className="py-12 text-center text-muted" role="status">Carregando sua coleção…</p>
    case 'error':
      return (
        <div className="py-12 text-center text-muted">
          Não deu para carregar a coleção
          <button type="button" onClick={onRetry} className="mx-auto mt-3 block rounded-xl border border-border px-4 py-2 font-bold text-accent">
            Tentar de novo
          </button>
        </div>
      )
  }

  const { copies, cards } = collectionTotals(state.items)
  const value = totalsBySource(state.items, quotes)
  return (
    <div>
      <div className="mb-4 flex items-end justify-between gap-4">
        <p className="text-muted">
          <span className="font-display text-3xl font-bold text-text">{copies.toLocaleString('pt-BR')}</span>{' '}
          {copies === 1 ? 'carta' : 'cartas'} · {cards.toLocaleString('pt-BR')} {cards === 1 ? 'diferente' : 'diferentes'}
        </p>
        <button type="button" onClick={onLock} className="-my-2 px-2 py-2.5 text-sm text-muted underline">
          Sair
        </button>
      </div>
      {state.items.length > 0 && (
        <div className="mb-4 rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm text-muted">Valor da coleção, por fonte (nunca somadas)</p>
          {value.bySource.length === 0 && <p className="mt-1 text-muted">Nenhuma carta com preço ainda.</p>}
          <ul className="mt-1">
            {value.bySource.map((total) => (
              <li key={total.source} className="flex items-baseline justify-between gap-3">
                <span className="text-muted">
                  {SOURCE_LABELS[total.source]} · {total.copies} {total.copies === 1 ? 'carta' : 'cartas'}
                </span>
                <span className="font-display text-xl font-bold">
                  {total.source === 'tcgplayer' ? '≈ ' : ''}
                  {formatBRL(total.cents)}
                </span>
              </li>
            ))}
          </ul>
          {value.unpriced > 0 && (
            <p className="mt-1 text-sm text-muted">
              {value.unpriced} {value.unpriced === 1 ? 'carta' : 'cartas'} sem preço
            </p>
          )}
        </div>
      )}
      {state.items.length === 0 ? (
        <div className="py-12 text-center text-muted">
          Sua coleção está vazia.
          <button type="button" onClick={onGoToSearch} className="mx-auto mt-3 block rounded-xl bg-accent px-4 py-2 font-bold text-on-accent">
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
      <h2 className="font-display text-2xl font-bold">Entrar</h2>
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
        className="mt-2 w-full rounded-xl bg-accent px-5 py-3 font-bold text-on-accent active:scale-[0.97] disabled:opacity-60"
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
  const step = 'h-10 w-10 shrink-0 rounded-lg border border-border text-lg font-bold disabled:opacity-40'

  return (
    <li className="flex items-center gap-3 border-b border-border py-2">
      <button type="button" onClick={() => onSelect(item.card, item.variant)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <CardImage card={item.card} alt={item.card.name} quality="low" className="w-11 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate">{item.card.name}</span>
          <span className="block truncate text-sm text-muted">
            {item.card.set_name} · {formatNumber(item.card)}
          </span>
          <span className="block text-sm font-bold">
            {variantLabel(item.variant)} · {item.condition}
          </span>
          {price && (
            <span className={`block truncate text-sm ${price.source === 'tcgplayer' ? 'text-muted' : ''}`}>
              {describeQuote(price).split(' · ')[0]}
              {item.quantity > 1 && <span className="text-muted"> /un</span>} <span className="text-muted">· {SOURCE_LABELS[price.source]}</span>
            </span>
          )}
        </span>
      </button>
      <div className="flex items-center gap-1.5" aria-label={`Quantidade de ${item.card.name}`}>
        <button type="button" className={step} disabled={busy} onClick={() => change(item.quantity - 1)} aria-label={item.quantity === 1 ? 'Remover' : 'Diminuir'}>
          {item.quantity === 1 ? '×' : '−'}
        </button>
        <span className="w-7 text-center font-bold">{item.quantity}</span>
        <button type="button" className={step} disabled={busy} onClick={() => change(item.quantity + 1)} aria-label="Aumentar">
          +
        </button>
      </div>
    </li>
  )
}
