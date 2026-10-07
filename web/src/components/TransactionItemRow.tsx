import type { Transaction } from '../wallet/types'
import { formatBRL } from '../prices/valuation'
import { formatSignedBRL } from '../wallet/money'
import { variantLabel } from '../search/versionChips'

/** One movement in the wallet history. */
export function TransactionItemRow({ tx }: { tx: Transaction }) {
  const date = new Date(tx.happened_on + 'T00:00:00').toLocaleDateString('pt-BR')
  const realized = tx.lines.reduce((s, l) => s + (l.realized_pl_cents ?? 0), 0)
  const money = tx.kind === 'buy' ? tx.cash_cents + tx.freight_cents : tx.cash_cents
  return (
    <li className="border-b border-border py-3 last:border-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{tx.kind === 'buy' ? 'Compra' : 'Venda'}</span>
        <span className="text-sm text-muted">{date}{tx.place ? `, ${tx.place}` : ''}</span>
      </div>
      <ul className="mt-1 text-sm text-muted">
        {tx.lines.map((l, i) => (
          <li key={i} className="truncate">
            {l.role === 'tradein' ? 'Entrada: ' : ''}
            {l.quantity}× {l.card.name} ({variantLabel(l.variant)}, {l.condition})
          </li>
        ))}
      </ul>
      <div className="mt-1 flex items-baseline justify-between gap-2 text-sm">
        <span>{tx.kind === 'buy' ? 'Pago' : 'Recebido'}: {formatBRL(money)}</span>
        {tx.kind === 'sell' && <span className={`font-semibold ${realized >= 0 ? 'text-ok' : 'text-loss'}`}>{formatSignedBRL(realized)}</span>}
      </div>
    </li>
  )
}
