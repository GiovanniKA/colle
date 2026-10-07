import { useEffect, useState } from 'react'
import type { BuyPayload, BuyResult } from '../wallet/types'
import type { PriceQuote } from '../prices/types'
import { allocate, formatSignedBRL, todayLocal, type SplitMethod } from '../wallet/money'
import { bestPriceCents, formatBRL } from '../prices/valuation'
import type { CardResult } from '../search/types'
import { CardSearchField } from './CardSearchField'
import { MoneyInput } from './MoneyInput'
import { MovementLine, newLine, type Line } from './MovementLine'
import { FormShell, DateField, PlaceField } from './MovementForm'

const METHODS: { value: SplitMethod; label: string }[] = [
  { value: 'proportional', label: 'Por valor' },
  { value: 'equal', label: 'Dividir igual' },
  { value: 'manual', label: 'Eu informo' },
]

/** Registra uma compra (avulsa ou lote), com rateio e entrada em cartas. */
export function BuyForm({
  quotes,
  onCards,
  firstCard,
  onSubmit,
  onDone,
}: {
  quotes: PriceQuote[]
  /** Loads the prices of the cards added (for the proportional split). */
  onCards?: (cardIds: string[]) => void
  firstCard?: CardResult
  onSubmit: (payload: BuyPayload) => Promise<BuyResult>
  onDone: () => void
}) {
  const [happenedOn, setHappenedOn] = useState(todayLocal)
  const [place, setPlace] = useState('')
  const [freight, setFreight] = useState(0)
  const [cash, setCash] = useState(0)
  const [method, setMethod] = useState<SplitMethod>('proportional')
  const [acquired, setAcquired] = useState<Line[]>(firstCard ? [newLine(firstCard)] : [])
  const [tradein, setTradein] = useState<Line[]>([])
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const cardIds = [...acquired, ...tradein].map((l) => l.card.id).join(',')
  useEffect(() => {
    if (cardIds) onCards?.(cardIds.split(','))
  }, [cardIds, onCards])

  const tradeinTotal = tradein.reduce((s, l) => s + l.valueCents, 0)
  const total = cash + freight + tradeinTotal
  const alloc =
    acquired.length > 0
      ? allocate(
          total,
          acquired.map((l) => ({ cardId: l.card.id, variant: l.variant, quantity: l.quantity, valueCents: l.valueCents })),
          method,
          (x) => bestPriceCents(quotes, x.cardId, x.variant),
        )
      : { perLine: [], fellBackToEqual: false }
  const manualSum = acquired.reduce((s, l) => s + l.valueCents, 0)
  const manualOff = method === 'manual' && acquired.length > 0 && manualSum !== total

  const submit = async () => {
    setStatus('saving')
    setMessage('')
    try {
      await onSubmit({
        happened_on: happenedOn,
        place: place || undefined,
        freight_cents: freight,
        cash_cents: cash,
        split_method: method,
        acquired: acquired.map((l) => ({ card_id: l.card.id, variant: l.variant, condition: l.condition, quantity: l.quantity, value_cents: l.valueCents })),
        tradein: tradein.map((l) => ({ card_id: l.card.id, variant: l.variant, condition: l.condition, quantity: l.quantity, value_cents: l.valueCents })),
      })
      onDone()
    } catch (e) {
      setStatus('error')
      setMessage(e instanceof Error ? e.message : 'Não deu para registrar.')
    }
  }

  const canSave = acquired.length > 0 && !manualOff && status !== 'saving'

  return (
    <FormShell title="Registrar compra" onClose={onDone} onSubmit={submit} canSave={canSave} saving={status === 'saving'} message={status === 'error' ? message : ''}>
      <DateField value={happenedOn} onChange={setHappenedOn} />
      <PlaceField value={place} onChange={setPlace} />
      <MoneyInput valueCents={cash} onChange={setCash} label="Pago em dinheiro" />
      <MoneyInput valueCents={freight} onChange={setFreight} label="Frete (entra no custo)" />

      <section>
        <h3 className="mb-2 font-semibold">Cartas compradas</h3>
        <CardSearchField onPick={(card) => setAcquired((a) => [...a, newLine(card)])} />
        <div className="mt-3 space-y-3">
          {acquired.map((line, i) => (
            <MovementLine
              key={i}
              line={line}
              onChange={(l) => setAcquired((a) => a.map((x, j) => (j === i ? l : x)))}
              onRemove={() => setAcquired((a) => a.filter((_, j) => j !== i))}
              valueLabel={method === 'manual' ? 'Custo desta carta' : undefined}
              rightText={method !== 'manual' && alloc.perLine[i] != null ? formatBRL(alloc.perLine[i]) : undefined}
            />
          ))}
        </div>
      </section>

      <fieldset>
        <legend className="mb-1.5 text-sm text-muted">Como dividir o custo</legend>
        <div className="grid grid-cols-3 rounded-[10px] bg-placeholder p-0.5">
          {METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={method === m.value}
              onClick={() => setMethod(m.value)}
              className={`rounded-lg px-2 py-1.5 text-sm font-semibold ${method === m.value ? 'bg-surface text-text shadow-sm' : 'text-muted'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {method === 'proportional' && alloc.fellBackToEqual && (
          <p className="mt-2 text-sm text-muted">Alguma carta está sem preço, então dividi igual. Você pode usar "Eu informo".</p>
        )}
        {manualOff && (
          <p className="mt-2 text-sm">
            A soma ({formatBRL(manualSum)}) precisa bater com o total {formatBRL(total)} ({formatSignedBRL(total - manualSum)}).
          </p>
        )}
      </fieldset>

      <details className="rounded-xl bg-surface px-4 py-3">
        <summary className="cursor-pointer font-semibold">Dei cartas como parte do pagamento (entrada)</summary>
        <div className="mt-2">
          <CardSearchField onPick={(card) => setTradein((t) => [...t, newLine(card)])} />
          <div className="mt-3 space-y-3">
            {tradein.map((line, i) => (
              <MovementLine
                key={i}
                line={line}
                onChange={(l) => setTradein((t) => t.map((x, j) => (j === i ? l : x)))}
                onRemove={() => setTradein((t) => t.filter((_, j) => j !== i))}
                valueLabel="Valor combinado desta carta"
              />
            ))}
          </div>
          {tradeinTotal > 0 && <p className="mt-2 text-sm text-muted">Entrada em cartas: {formatBRL(tradeinTotal)}. Total a ratear: {formatBRL(total)}.</p>}
        </div>
      </details>
    </FormShell>
  )
}
