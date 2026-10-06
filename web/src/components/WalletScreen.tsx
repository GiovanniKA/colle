import type { WalletState } from '../wallet/useWallet'
import { formatBRL } from '../prices/valuation'
import { formatProfit } from '../wallet/money'
import type { WalletPoint } from '../wallet/types'
import { LineChart } from './LineChart'
import { TransactionItemRow } from './TransactionItemRow'

type Props = {
  state: WalletState
  onBuy: () => void
  onSell: () => void
  onRetry: () => void
}

/** Aba Carteira: lucro (realizado + não realizado), investido/mercado e o histórico. */
export function WalletScreen({ state, onBuy, onSell, onRetry }: Props) {
  if (state.status === 'idle') return <p className="py-12 text-center text-muted">Entre com sua chave na aba Coleção para ver a carteira.</p>
  if (state.status === 'loading') return <p className="py-12 text-center text-muted" role="status">Carregando a carteira…</p>
  if (state.status === 'error')
    return (
      <div className="py-12 text-center text-muted">
        Não deu para carregar a carteira
        <button type="button" onClick={onRetry} className="mx-auto mt-3 block rounded-xl border border-border px-4 py-2 font-bold text-accent">
          Tentar de novo
        </button>
      </div>
    )

  const s = state.summary
  const profit = s.realized_cents + s.unrealized_cents
  return (
    <div>
      <div className="mb-4">
        <p className="text-sm text-muted">Valor de mercado</p>
        <p className="text-4xl font-extrabold tracking-tight">{formatBRL(s.market_cents)}</p>
        <p className={`mt-1 font-bold ${profit >= 0 ? 'text-ok' : 'text-loss'}`}>{formatProfit({ realized: s.realized_cents, unrealized: s.unrealized_cents })}</p>
        <p className="mt-1 text-sm text-muted">
          Investido <b className="text-text">{formatBRL(s.invested_cents)}</b>
        </p>
        {(s.without_price > 0 || s.without_cost > 0) && (
          <p className="mt-2 text-xs text-muted">
            {s.without_price > 0 && `${s.without_price} ${s.without_price === 1 ? 'carta' : 'cartas'} sem preço. `}
            {s.without_cost > 0 && `${s.without_cost} ${s.without_cost === 1 ? 'cópia' : 'cópias'} sem custo informado.`}
          </p>
        )}
      </div>

      <Evolution history={state.history} />

      <div className="mb-5 flex gap-2">
        <button type="button" onClick={onBuy} className="flex-1 rounded-xl bg-accent px-4 py-3 font-bold text-on-accent">
          Registrar compra
        </button>
        <button type="button" onClick={onSell} className="flex-1 rounded-xl border border-border px-4 py-3 font-bold text-accent">
          Registrar venda
        </button>
      </div>

      <h2 className="mb-1 font-display text-lg font-bold">Histórico</h2>
      {state.transactions.length === 0 ? (
        <p className="py-8 text-center text-muted">Nenhuma movimentação ainda.</p>
      ) : (
        <ul>
          {state.transactions.map((tx) => (
            <TransactionItemRow key={tx.id} tx={tx} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Value of the collection vs. what was invested, one point per day the wallet was seen. */
function Evolution({ history }: { history: WalletPoint[] }) {
  if (history.length === 0) return null
  const at = (p: WalletPoint) => new Date(`${p.day}T12:00:00`).getTime()
  return (
    <section className="mb-4 rounded-2xl border border-border bg-surface p-4" aria-labelledby="evolution-title">
      <h2 id="evolution-title" className="mb-2 text-sm text-muted">
        Evolução
      </h2>
      {history.length < 2 ? (
        <p className="text-sm text-muted">O gráfico começa a se formar a partir do segundo dia: a carteira guarda uma foto por dia que você abre o app (e depois de cada coleta).</p>
      ) : (
        <LineChart
          description={`Valor de mercado e valor investido de ${history[0].day} a ${history[history.length - 1].day}`}
          series={[
            { label: 'Mercado', color: 'var(--accent)', points: history.map((p) => ({ x: at(p), y: p.market_cents })) },
            { label: 'Investido', color: 'var(--muted)', dashed: true, points: history.map((p) => ({ x: at(p), y: p.invested_cents })) },
          ]}
        />
      )}
    </section>
  )
}
