import type { Transaction } from '../wallet/types'
import { formatBRL } from '../prices/valuation'
import { formatSignedBRL } from '../wallet/money'
import { versionPrefix } from '../search/versionChips'

/** One card movement in the wallet history: what and when on the left, the money on the right. */
export function TransactionItemRow({ tx }: { tx: Transaction }) {
  const date = new Date(tx.happened_on + 'T12:00:00').toLocaleDateString('pt-BR')
  const realized = tx.lines.reduce((s, l) => s + (l.realized_pl_cents ?? 0), 0)
  const money = tx.kind === 'buy' ? tx.cash_cents + tx.freight_cents : tx.cash_cents
  const moved = tx.lines.filter((l) => l.role !== 'tradein')
  const given = tx.lines.filter((l) => l.role === 'tradein')
  const copies = moved.reduce((n, l) => n + l.quantity, 0)
  const isTrade = tx.kind === 'buy' && given.length > 0 && tx.cash_cents === 0
  const names = (lines: typeof tx.lines) => lines.map((l) => `${l.quantity > 1 ? `${l.quantity}× ` : ''}${l.card.name} (${versionPrefix(l.card, l.variant)}${l.condition})`).join(', ')
  return (
    <li className="flex items-start justify-between gap-3 border-b border-border py-3 last:border-0">
      <span className="min-w-0">
        <span className="block font-semibold">
          {isTrade ? 'Troca' : tx.kind === 'buy' ? 'Compra' : 'Venda'}, {copies} {copies === 1 ? 'carta' : 'cartas'}
        </span>
        <span className="line-clamp-2 text-subhead text-muted">
          {names(moved)}, {date}
          {tx.place ? `, ${tx.place}` : ''}
        </span>
        {given.length > 0 && <span className="line-clamp-2 text-footnote text-muted">Dei: {names(given)}</span>}
      </span>
      <span className="shrink-0 text-right">
        {money > 0 && (
          <span className="block font-semibold tabular-nums">
            {tx.kind === 'buy' ? '−' : '+'}
            {formatBRL(money)}
          </span>
        )}
        {(tx.kind === 'sell' || given.length > 0) && (
          <span className={`block text-footnote ${realized >= 0 ? 'text-ok' : 'text-loss'}`}>{formatSignedBRL(realized)}</span>
        )}
      </span>
    </li>
  )
}
