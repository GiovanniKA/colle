import { useState, type FormEvent } from 'react'
import { CONDITION_NAMES, CONDITIONS, type CollectionItem, type Condition, type NewItem } from '../collection/types'
import type { CollectionState } from '../collection/useCollection'
import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant, versionPrefix } from '../search/versionChips'
import { FIELD_ROW, FieldGroup } from './MovementForm'
import { BTN_PRIMARY, BTN_TEXT, ROW, SECTION_TITLE, Segmented, Stepper } from './ui'

type Props = {
  card: CardResult
  owned: CollectionItem[]
  status: CollectionState['status']
  onAdd: (item: NewItem) => Promise<unknown>
  onGoToCollection: () => void
  /** −/+ on a copy already owned (0 removes it). */
  onSetQuantity?: (id: string, quantity: number) => Promise<void>
  /** Opens the buy / sell form with this card. */
  onBuy?: () => void
  onSell?: () => void
  onTrade?: () => void
  /** Passes copies of an owned line to another version/condition. */
  onMove?: (id: string, quantity: number, variant: Variant, condition: Condition) => Promise<void>
}

type Action = 'have' | 'buy' | 'sell' | 'trade'

/** "Na sua coleção" on the card screen: what you have, and Já tenho / Comprei / Vendi (like sealed products). */
export function AddToCollection({ card, owned, status: collectionStatus, onAdd, onGoToCollection, onSetQuantity, onBuy, onSell, onTrade, onMove }: Props) {
  const variants = availableVariants(card)
  const [variant, setVariant] = useState<Variant | undefined>(variants[0])
  const [condition, setCondition] = useState<Condition>('NM')
  const [quantity, setQuantity] = useState(1)
  const [chosen, setAction] = useState<Action>('have')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [editing, setEditing] = useState<string | null>(null)
  const total = owned.reduce((n, i) => n + i.quantity, 0)
  const actions: { value: Action; label: string }[] = [
    { value: 'have', label: 'Já tenho' },
    ...(onBuy ? [{ value: 'buy' as const, label: 'Comprei' }] : []),
    ...(onSell && owned.length ? [{ value: 'sell' as const, label: 'Vendi' }] : []),
    ...(onTrade ? [{ value: 'trade' as const, label: 'Troquei' }] : []),
  ]
  const action = actions.some((a) => a.value === chosen) ? chosen : 'have'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (action === 'buy') return onBuy?.()
    if (action === 'sell') return onSell?.()
    if (action === 'trade') return onTrade?.()
    if (!variant) return
    setStatus('saving')
    try {
      await onAdd({ cardId: card.id, variant, condition, quantity })
      setStatus('saved')
      setQuantity(1)
    } catch {
      setStatus('error')
    }
  }

  return (
    <section className="mt-8" aria-labelledby="add-title">
      <h3 id="add-title" className={SECTION_TITLE}>
        Na sua coleção{total ? `: ${total}` : ''}
      </h3>
      {owned.length > 0 && (
        <ul className="mt-1">
          {owned.map((item) => (
            <li key={item.id} className={`${ROW} flex-wrap`}>
              <span className="flex-1">{versionPrefix(item.card, item.variant) + item.condition}</span>
              {onMove && editing !== item.id && (
                <button type="button" onClick={() => setEditing(item.id)} className={BTN_TEXT}>
                  Editar
                </button>
              )}
              {onSetQuantity ? (
                <Stepper value={item.quantity} min={0} name={item.card.name} onChange={(n) => {
                    if (n === 0 && !window.confirm(`Remover ${item.card.name} (${versionPrefix(item.card, item.variant)}${item.condition}) da coleção?`)) return
                    void onSetQuantity(item.id, n)
                  }} />
              ) : (
                <span className="font-semibold">{item.quantity}</span>
              )}
              {onMove && editing === item.id && (
                <MoveForm item={item} variants={variants} onCancel={() => setEditing(null)} onSave={async (n, v, c) => {
                    await onMove(item.id, n, v, c)
                    setEditing(null)
                  }} />
              )}
            </li>
          ))}
        </ul>
      )}

      {collectionStatus === 'locked' ? (
        <p className="mt-2 text-muted">
          Para adicionar cartas, entre com sua chave na aba{' '}
          <button type="button" onClick={onGoToCollection} className={BTN_TEXT}>
            Coleção
          </button>
        </p>
      ) : collectionStatus === 'loading' ? (
        <p className="mt-2 text-muted">Carregando sua coleção…</p>
      ) : collectionStatus === 'error' ? (
        <p className="mt-2 text-muted">Não deu para carregar a coleção. Tente de novo na aba Coleção.</p>
      ) : variants.length === 0 ? (
        <p className="mt-2 text-muted">O catálogo não informa as versões desta carta, então ainda não dá para adicioná-la.</p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          {actions.length > 1 && (
            <Segmented
              label="O que aconteceu"
              options={actions}
              value={action}
              onChange={(a) => {
                setAction(a)
                setStatus('idle')
              }}
            />
          )}
          {action === 'have' ? (
            <FieldGroup>
              {variants.length > 1 && (
                <div className="px-4 py-2.5">
                  <Segmented label="Versão" size="sm" options={variants.map((v) => ({ value: v, label: variantLabel(v) }))} value={variant ?? variants[0]} onChange={setVariant} />
                </div>
              )}
              <div className="space-y-1.5 px-4 py-2.5">
                <p className="flex justify-between text-footnote">
                  <span>Condição</span>
                  <span className="text-muted">{CONDITION_NAMES[condition]}</span>
                </p>
                <Segmented label="Condição" size="sm" options={CONDITIONS.map((c) => ({ value: c, label: c }))} value={condition} onChange={setCondition} />
              </div>
              <div className={FIELD_ROW}>
                <span>Quantidade</span>
                <Stepper value={quantity} onChange={setQuantity} name={card.name} />
              </div>
            </FieldGroup>
          ) : (
            <p className="text-footnote text-muted">
              {action === 'buy'
                ? 'Abre a compra com esta carta: valor pago, data, frete e cartas dadas.'
                : action === 'trade'
                  ? 'Abre a troca com esta carta como recebida: depois, as cartas que você deu.'
                  : 'Abre a venda com esta carta: valor recebido, data e frete.'}
            </p>
          )}
          <button type="submit" disabled={status === 'saving'} className={`w-full ${BTN_PRIMARY}`}>
            {action === 'buy' ? 'Registrar compra' : action === 'sell' ? 'Registrar venda' : action === 'trade' ? 'Registrar troca' : status === 'saving' ? 'Adicionando…' : 'Adicionar à coleção'}
          </button>
          <p role="status" className="text-center text-footnote empty:hidden">
            {status === 'saved' && <span className="font-semibold text-ok">Adicionada à coleção</span>}
            {status === 'error' && <span className="text-muted">Não deu para adicionar. Tente de novo.</span>}
          </p>
        </form>
      )}
    </section>
  )
}

/** Edit an owned line: N copies to another version and/or condition (the cost goes along). */
function MoveForm({ item, variants, onCancel, onSave }: {
  item: CollectionItem
  variants: Variant[]
  onCancel: () => void
  onSave: (quantity: number, variant: Variant, condition: Condition) => Promise<void>
}) {
  const [quantity, setQuantity] = useState(item.quantity)
  const [variant, setVariant] = useState<Variant>(item.variant)
  const [condition, setCondition] = useState<Condition>(item.condition)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const unchanged = variant === item.variant && condition === item.condition
  const save = async () => {
    setStatus('saving')
    try {
      await onSave(quantity, variant, condition)
    } catch {
      setStatus('error')
    }
  }
  return (
    <div className="mt-2 w-full space-y-3 pb-1">
      <FieldGroup>
        {item.quantity > 1 && (
          <div className={FIELD_ROW}>
            <span>Quantas mudar (de {item.quantity})</span>
            <Stepper value={quantity} max={item.quantity} onChange={setQuantity} name={item.card.name} />
          </div>
        )}
        {variants.length > 1 && (
          <div className="px-4 py-2.5">
            <Segmented label="Nova versão" size="sm" options={variants.map((v) => ({ value: v, label: variantLabel(v) }))} value={variant} onChange={setVariant} />
          </div>
        )}
        <div className="space-y-1.5 px-4 py-2.5">
          <p className="flex justify-between text-footnote">
            <span>Nova condição</span>
            <span className="text-muted">{CONDITION_NAMES[condition]}</span>
          </p>
          <Segmented label="Nova condição" size="sm" options={CONDITIONS.map((c) => ({ value: c, label: c }))} value={condition} onChange={setCondition} />
        </div>
      </FieldGroup>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className={BTN_TEXT}>
          Cancelar
        </button>
        <button type="button" onClick={save} disabled={unchanged || status === 'saving'} className={`${BTN_PRIMARY} py-2`}>
          {status === 'saving' ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
      {status === 'error' && <p className="text-right text-footnote text-muted">Não deu para salvar. Tente de novo.</p>}
    </div>
  )
}
