import { useState } from 'react'
import type { SellPayload, SellResult } from '../wallet/types'
import { splitByWeights, todayLocal } from '../wallet/money'
import { formatBRL } from '../prices/valuation'
import type { CardResult } from '../search/types'
import { CardSearchField } from './CardSearchField'
import { MoneyInput } from './MoneyInput'
import { MovementLine, newLine, type Line } from './MovementLine'
import type { CollectionItem } from '../collection/types'
import { FieldGroup, FormShell, DateField, PlaceField } from './MovementForm'
import { SECTION_TITLE } from './ui'

/** Registra uma venda, com baixa na coleção e lucro estimado. */
export function SellForm({
  firstCard,
  owned = [],
  onSubmit,
  onDone,
}: {
  firstCard?: CardResult
  owned?: CollectionItem[]
  onSubmit: (payload: SellPayload) => Promise<SellResult>
  onDone: () => void
}) {
  const [happenedOn, setHappenedOn] = useState(todayLocal)
  const [place, setPlace] = useState('')
  const [freight, setFreight] = useState(0)
  const [proceeds, setProceeds] = useState(0)
  // Default the line to a version/condition the owner actually has, so the sale doesn't fail.
  const [sold, setSold] = useState<Line[]>(() => {
    if (!firstCard) return []
    const have = owned.find((i) => i.card_id === firstCard.id)
    const line = newLine(firstCard)
    return [have ? { ...line, variant: have.variant, condition: have.condition } : line]
  })
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [message, setMessage] = useState('')

  // Split the net (proceeds − freight) across lines by quantity, just to show per-line value.
  const net = splitByWeights(proceeds - freight, sold.map((l) => l.quantity))

  const submit = async () => {
    setStatus('saving')
    setMessage('')
    try {
      await onSubmit({
        happened_on: happenedOn,
        place: place || undefined,
        freight_cents: freight,
        proceeds_cents: proceeds,
        sold: sold.map((l) => ({ card_id: l.card.id, variant: l.variant, condition: l.condition, quantity: l.quantity, value_cents: l.valueCents })),
      })
      onDone()
    } catch (e) {
      setStatus('error')
      setMessage(e instanceof Error ? e.message : 'Não deu para registrar.')
    }
  }

  return (
    <FormShell title="Registrar venda" onClose={onDone} onSubmit={submit} canSave={sold.length > 0 && status !== 'saving'} saving={status === 'saving'} message={status === 'error' ? message : ''}>
      <FieldGroup>
        <DateField value={happenedOn} onChange={setHappenedOn} />
        <PlaceField value={place} onChange={setPlace} />
        <MoneyInput valueCents={proceeds} onChange={setProceeds} label="Recebido no total" />
        <MoneyInput valueCents={freight} onChange={setFreight} label="Frete (reduz o recebido)" />
      </FieldGroup>

      <section>
        <h3 className={`mb-2 ${SECTION_TITLE}`}>Cartas vendidas</h3>
        <CardSearchField onPick={(card) => setSold((s) => [...s, newLine(card)])} />
        <div className="mt-3 space-y-3">
          {sold.map((line, i) => (
            <MovementLine
              key={i}
              line={line}
              onChange={(l) => setSold((s) => s.map((x, j) => (j === i ? l : x)))}
              onRemove={() => setSold((s) => s.filter((_, j) => j !== i))}
              rightText={net[i] != null ? formatBRL(net[i]) : undefined}
            />
          ))}
        </div>
      </section>
      {proceeds > 0 && <p className="text-footnote text-muted">Você recebe {formatBRL(proceeds - freight)} líquido. O lucro aparece na Carteira depois de salvar.</p>}
    </FormShell>
  )
}
