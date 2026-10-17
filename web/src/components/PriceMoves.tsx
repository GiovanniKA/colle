import { useEffect, useState } from 'react'
import type { CollectionItem } from '../collection/types'
import { bigMoves, loadMoves, movePercent, type PriceMove } from '../prices/moves'
import { formatBRL } from '../prices/valuation'
import type { CardResult } from '../search/types'
import { type Variant, versionPrefix } from '../search/versionChips'
import { CardImage } from './CardImage'
import { BTN_TEXT, ROW, SECTION_TITLE } from './ui'

const SHOWN = 5
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

type Props = {
  accessKey: string
  items: CollectionItem[]
  onSelect: (card: CardResult, variant?: Variant) => void
  load?: (key: string) => Promise<PriceMove[]>
}

/** "Mudou muito na Liga": owned copies that went up or down a lot since the last weekly collection. */
export function PriceMoves({ accessKey, items, onSelect, load = loadMoves }: Props) {
  const [moves, setMoves] = useState<PriceMove[]>([])
  const [all, setAll] = useState(false)

  useEffect(() => {
    load(accessKey).then((m) => setMoves(bigMoves(m)), () => {}) // extra info: silent when it fails
  }, [accessKey, load])

  const byId = new Map(items.map((i) => [i.id, i]))
  const rows = moves.filter((m) => byId.has(m.item_id))
  if (rows.length === 0) return null
  return (
    <section className="mb-8" aria-labelledby="moves-title">
      <h2 id="moves-title" className={SECTION_TITLE}>
        Mudou muito na Liga
      </h2>
      <p className="text-footnote text-muted">
        Desde a coleta de {day(rows[0].before_at)}, na condição de cada cópia.
      </p>
      <ul className="mt-1">
        {(all ? rows : rows.slice(0, SHOWN)).map((m) => {
          const item = byId.get(m.item_id)!
          const pct = movePercent(m)
          return (
            <li key={m.item_id} className={ROW}>
              <button type="button" onClick={() => onSelect(item.card, item.variant)} className="flex w-full items-center gap-3 text-left">
                <CardImage card={item.card} alt="" quality="low" className="w-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{item.card.name}</span>
                  <span className="block text-subhead text-muted">
                    {versionPrefix(item.card, item.variant)}
                    {item.condition}
                    {m.liga_condition !== item.condition ? ` (preço de ${m.liga_condition})` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block font-semibold tabular-nums ${pct > 0 ? 'text-ok' : 'text-loss'}`}>
                    {pct > 0 ? '↑' : '↓'} {Math.abs(pct)}%
                  </span>
                  <span className="block text-footnote text-muted tabular-nums">
                    {formatBRL(m.before_cents)} → {formatBRL(m.now_cents)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {rows.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className={BTN_TEXT}>
          {all ? 'Mostrar menos' : `Ver todas (${rows.length})`}
        </button>
      )}
    </section>
  )
}
