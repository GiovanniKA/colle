import { useState } from 'react'
import { CONDITION_NAMES, CONDITIONS, type Condition } from '../collection/types'
import { formatBRL } from '../prices/valuation'
import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant, versionPrefix } from '../search/versionChips'
import { dropped, type Wish } from '../wishlist/api'
import { CardImage } from './CardImage'
import { MoneyInput } from './MoneyInput'
import { FieldGroup } from './MovementForm'
import { BottomPrompt, BTN_SECONDARY, BTN_TEXT, ROW, SECTION_TITLE, Segmented } from './ui'

type Save = (card: CardResult, variant: Variant, condition: Condition, targetCents: number | null) => Promise<void>

/** "Foil · SP ou melhor" */
const wishDetail = (w: Wish) => `${versionPrefix(w.card, w.variant)}${w.condition} ou melhor`

/** Below "avisar abaixo de": how much, in whole percent. */
const dropPercent = (w: Wish) => Math.round(((w.target_cents! - w.liga_cents!) / w.target_cents!) * 100)

/** The Liga price of a wish, and either how much it dropped or the price that triggers the warning. */
function WishPrice({ wish }: { wish: Wish }) {
  return (
    <span className="shrink-0 text-right">
      <span className="block font-semibold tabular-nums">{wish.liga_cents != null ? formatBRL(wish.liga_cents) : 'sem preço'}</span>
      <span className={`block text-footnote tabular-nums ${dropped(wish) ? 'font-semibold text-ok' : 'text-muted'}`}>
        {dropped(wish)
          ? `↓ ${dropPercent(wish)}% abaixo`
          : wish.target_cents != null
            ? `aviso abaixo de ${formatBRL(wish.target_cents)}`
            : 'buscando na Liga'}
      </span>
    </span>
  )
}

/** "Lista de desejos" on the card screen: the versions wanted, and a way to add or change one. */
export function CardWish({ card, wishes, onSave, onRemove }: { card: CardResult; wishes: Wish[]; onSave: Save; onRemove: (w: Wish) => Promise<void> }) {
  const [editing, setEditing] = useState<Wish | 'new' | null>(null)
  const variants = availableVariants(card)
  const mine = wishes.filter((w) => w.card_id === card.id)
  if (variants.length === 0) return null
  const canAdd = variants.some((v) => !mine.some((w) => w.variant === v))
  return (
    <section className="mt-8" aria-labelledby="wish-title">
      <h3 id="wish-title" className={SECTION_TITLE}>
        Lista de desejos
      </h3>
      {mine.length > 0 && (
        <ul className="mt-1">
          {mine.map((w) => (
            <li key={w.id} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className="block">{wishDetail(w)}</span>
                <button type="button" onClick={() => setEditing(w)} className={`${BTN_TEXT} min-h-8 text-footnote`}>
                  Editar
                </button>
              </span>
              <WishPrice wish={w} />
            </li>
          ))}
        </ul>
      )}
      {mine.length === 0 && <p className="mt-1 text-muted">Quer esta carta? O app acompanha o preço na Liga e avisa quando baixar.</p>}
      {canAdd && (
        <button type="button" onClick={() => setEditing('new')} className={`mt-3 ${BTN_SECONDARY}`}>
          {mine.length ? 'Querer outra versão' : 'Pôr na lista de desejos'}
        </button>
      )}
      {editing && (
        <WishEditor
          card={card}
          wish={editing === 'new' ? undefined : editing}
          variants={editing === 'new' ? variants.filter((v) => !mine.some((w) => w.variant === v)) : [editing.variant]}
          onClose={() => setEditing(null)}
          onSave={async (...args) => {
            await onSave(...args)
            setEditing(null)
          }}
          onRemove={async (w) => {
            await onRemove(w)
            setEditing(null)
          }}
        />
      )}
    </section>
  )
}

function WishEditor({ card, wish, variants, onClose, onSave, onRemove }: {
  card: CardResult
  wish?: Wish
  variants: Variant[]
  onClose: () => void
  onSave: Save
  onRemove: (w: Wish) => Promise<void>
}) {
  const [variant, setVariant] = useState<Variant>(wish?.variant ?? variants[0])
  const [condition, setCondition] = useState<Condition>(wish?.condition ?? 'NM')
  const [target, setTarget] = useState(wish?.target_cents ?? 0)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const run = async (action: () => Promise<void>) => {
    setStatus('saving')
    try {
      await action()
    } catch {
      setStatus('error')
    }
  }
  return (
    <BottomPrompt
      title={card.name}
      onClose={onClose}
      closeLabel="Cancelar"
      action={{
        label: status === 'saving' ? 'Salvando…' : wish ? 'Salvar' : 'Pôr na lista',
        onClick: () => run(() => onSave(card, variant, condition, target || null)),
        disabled: status === 'saving',
      }}
    >
      {variants.length > 1 && (
        <div className="mt-2">
          <Segmented label="Versão" size="sm" options={variants.map((v) => ({ value: v, label: variantLabel(v) }))} value={variant} onChange={setVariant} />
        </div>
      )}
      <p className="mt-3 flex justify-between text-footnote">
        <span>Aceito a partir de</span>
        <span>{CONDITION_NAMES[condition]}</span>
      </p>
      <div className="mt-1.5">
        <Segmented label="Condição mínima" size="sm" options={CONDITIONS.map((c) => ({ value: c, label: c }))} value={condition} onChange={setCondition} />
      </div>
      <div className="mt-3">
        <FieldGroup>
          <MoneyInput label="Avisar abaixo de" valueCents={target} onChange={setTarget} />
        </FieldGroup>
      </div>
      <p className="mt-1 text-footnote">Vazio: o preço da Liga de hoje. O preço é a oferta mais barata nesta condição ou melhor.</p>
      {wish && (
        <button type="button" onClick={() => run(() => onRemove(wish))} className={`mt-2 ${BTN_TEXT} text-loss`}>
          Tirar da lista
        </button>
      )}
      <p aria-live="polite" className="mt-1 text-footnote">
        {status === 'error' && 'Não deu para salvar. Tente de novo.'}
      </p>
    </BottomPrompt>
  )
}

/** "Lista de desejos" on the collection screen: what dropped first, then the rest. */
export function WishlistSection({ wishes, onSelect }: { wishes: Wish[]; onSelect: (card: CardResult, variant?: Variant) => void }) {
  if (wishes.length === 0) return null
  const sorted = [...wishes.filter(dropped), ...wishes.filter((w) => !dropped(w))]
  return (
    <section id="wishlist" className="mt-8 scroll-mt-4" aria-labelledby="wishlist-title">
      <h2 id="wishlist-title" className={SECTION_TITLE}>
        Lista de desejos
      </h2>
      <ul className="mt-1">
        {sorted.map((w) => (
          <li key={w.id} className={ROW}>
            <button type="button" onClick={() => onSelect(w.card, w.variant)} className="flex w-full items-center gap-3 text-left">
              <CardImage card={w.card} alt="" quality="low" className="w-10 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{w.card.name}</span>
                <span className="block text-footnote text-muted">{wishDetail(w)}</span>
              </span>
              <WishPrice wish={w} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One line at the top of the collection when wishes got cheaper; taps down to the list. */
export function WishAlert({ wishes }: { wishes: Wish[] }) {
  const count = wishes.filter(dropped).length
  if (count === 0) return null
  return (
    <a href="#wishlist" className="mb-6 flex items-center justify-between gap-3 rounded-card bg-ok-bg px-4 py-3 font-semibold text-ok">
      <span>
        {count === 1 ? '1 carta da lista de desejos baixou' : `${count} cartas da lista de desejos baixaram`} na Liga
      </span>
      <span aria-hidden="true">↓</span>
    </a>
  )
}
