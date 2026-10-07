import { useState, type FormEvent } from 'react'
import { CONDITION_NAMES, CONDITIONS, type CollectionItem, type Condition, type NewItem } from '../collection/types'
import type { CollectionState } from '../collection/useCollection'
import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant } from '../search/versionChips'

type Props = {
  card: CardResult
  owned: CollectionItem[]
  status: CollectionState['status']
  onAdd: (item: NewItem) => Promise<unknown>
  onGoToCollection: () => void
}

/** "Adicionar à coleção" form on the card screen: only the versions this card really has. */
export function AddToCollection({ card, owned, status: collectionStatus, onAdd, onGoToCollection }: Props) {
  const variants = availableVariants(card)
  const [variant, setVariant] = useState<Variant | undefined>(variants[0])
  const [condition, setCondition] = useState<Condition>('NM')
  const [quantity, setQuantity] = useState(1)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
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
    <section className="mt-6 rounded-2xl bg-surface p-4" aria-labelledby="add-title">
      <h3 id="add-title" className="font-display text-lg font-semibold">
        Minha coleção
      </h3>
      <OwnedList owned={owned} />

      {collectionStatus === 'locked' ? (
        <p className="mt-2 text-muted">
          Para adicionar cartas, entre com sua chave na aba{' '}
          <button type="button" onClick={onGoToCollection} className="-my-2 py-2 font-semibold text-accent underline">
            Coleção
          </button>
          .
        </p>
      ) : collectionStatus === 'loading' ? (
        <p className="mt-2 text-muted">Carregando sua coleção…</p>
      ) : collectionStatus === 'error' ? (
        <p className="mt-2 text-muted">Não deu para carregar a coleção. Tente de novo na aba Coleção.</p>
      ) : variants.length === 0 ? (
        <p className="mt-2 text-muted">O catálogo não informa as versões desta carta, então ainda não dá para adicioná-la.</p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-4">
          <ChipGroup
            legend="Versão"
            name="variant"
            options={variants.map((v) => ({ value: v, label: variantLabel(v) }))}
            value={variant}
            onChange={(v) => {
              setVariant(v)
              setStatus('idle')
            }}
          />
          <ChipGroup
            legend="Condição"
            name="condition"
            options={CONDITIONS.map((c) => ({ value: c, label: c, title: CONDITION_NAMES[c] }))}
            value={condition}
            onChange={(c) => {
              setCondition(c)
              setStatus('idle')
            }}
            hint={CONDITION_NAMES[condition]}
          />
          <div className="flex items-end justify-between gap-4">
            <Stepper value={quantity} onChange={setQuantity} />
            <button
              type="submit"
              disabled={status === 'saving'}
              className="rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent active:scale-[0.97] disabled:opacity-60"
            >
              {status === 'saving' ? 'Adicionando…' : 'Adicionar'}
            </button>
          </div>
          <p role="status" className="min-h-6 text-sm">
            {status === 'saved' && <span className="font-semibold text-ok">Adicionada à coleção ✓</span>}
            {status === 'error' && <span className="text-muted">Não deu para adicionar. Tente de novo.</span>}
          </p>
        </form>
      )}
    </section>
  )
}

function OwnedList({ owned }: { owned: CollectionItem[] }) {
  if (owned.length === 0) return <p className="mt-1 text-sm text-muted">Você ainda não tem esta carta.</p>
  return (
    <ul className="mt-1 text-sm">
      {owned.map((item) => (
        <li key={item.id}>
          <span className="font-semibold">{item.quantity}×</span> {variantLabel(item.variant)} · {item.condition}
        </li>
      ))}
    </ul>
  )
}

type ChipGroupProps<T extends string> = {
  legend: string
  name: string
  options: { value: T; label: string; title?: string }[]
  value: T | undefined
  onChange: (value: T) => void
  hint?: string
}

function ChipGroup<T extends string>({ legend, name, options, value, onChange, hint }: ChipGroupProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm text-muted">
        {legend}
        {hint && <span className="ml-1">· {hint}</span>}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label key={option.value} title={option.title} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="block rounded-lg border border-border px-3 py-2 font-semibold peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Stepper({ value, onChange, min = 1, label = 'Quantidade' }: { value: number; onChange: (n: number) => void; min?: number; label?: string }) {
  const button = 'h-10 w-10 rounded-lg border border-border text-xl font-semibold disabled:opacity-40'
  return (
    <div>
      <p className="mb-1.5 text-sm text-muted">{label}</p>
      <div className="flex items-center gap-2">
        <button type="button" className={button} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Diminuir">
          −
        </button>
        <span className="w-8 text-center text-lg font-semibold" aria-live="polite">
          {value}
        </span>
        <button type="button" className={button} onClick={() => onChange(value + 1)} aria-label="Aumentar">
          +
        </button>
      </div>
    </div>
  )
}
