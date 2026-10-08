import type { WalletState } from '../wallet/useWallet'
import { formatBRL } from '../prices/valuation'
import { formatSignedBRL } from '../wallet/money'
import { displayProductName, type ProductMovement } from '../sealed/api'
import { Approx } from './Approx'
import { BTN_PRIMARY, BTN_SECONDARY, SECTION_TITLE } from './ui'
import type { WalletPoint } from '../wallet/types'
import { LineChart } from './LineChart'
import { TransactionItemRow } from './TransactionItemRow'

type SealedMove = ProductMovement & { product_name: string }

type Props = {
  state: WalletState
  /** Sealed products bought/sold/added, shown in the same history. */
  sealedMoves?: SealedMove[]
  /** Part of the value is a converted foreign price. */
  approx?: boolean
  onBuy: () => void
  onSell: () => void
  onTrade?: () => void
  onRetry: () => void
}

/** Aba Carteira: lucro (realizado + não realizado), investido/mercado e o histórico. */
export function WalletScreen({ state, onBuy, onSell, onTrade, onRetry, sealedMoves = [], approx = false }: Props) {
  if (state.status === 'idle') return <p className="py-12 text-center text-muted">Entre com sua chave na aba Coleção para ver a carteira.</p>
  if (state.status === 'loading') return <p className="py-12 text-center text-muted" role="status">Carregando a carteira…</p>
  if (state.status === 'error')
    return (
      <div className="py-12 text-center text-muted">
        Não deu para carregar a carteira
        <button type="button" onClick={onRetry} className={`mx-auto mt-3 block ${BTN_SECONDARY}`}>
          Tentar de novo
        </button>
      </div>
    )

  const s = state.summary
  const profit = s.realized_cents + s.unrealized_cents
  const percent = s.invested_cents > 0 ? (s.unrealized_cents / s.invested_cents) * 100 : null
  const entries = [
    ...state.transactions.map((tx) => ({ key: `t${tx.id}`, day: tx.happened_on, node: <TransactionItemRow key={`t${tx.id}`} tx={tx} /> })),
    ...sealedMoves.map((m) => ({ key: `p${m.id}`, day: m.happened_on, node: <SealedMoveRow key={`p${m.id}`} move={m} /> })),
  ].sort((a, b) => b.day.localeCompare(a.day))
  const row = 'flex items-baseline justify-between gap-3 border-b border-border py-2.5 last:border-0'
  return (
    <div>
      <div className="mb-2">
        <p className="font-display text-[34px] leading-tight font-bold tracking-tight">
          {approx && <Approx />}
          {formatBRL(s.market_cents)}
        </p>
        <p className={`mt-0.5 text-[17px] font-semibold ${profit >= 0 ? 'text-ok' : 'text-loss'}`}>
          {formatSignedBRL(profit)}
          {percent !== null && (
            <span className="ml-1">
              ({percent >= 0 ? '+' : '−'}
              {Math.abs(percent).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)
            </span>
          )}
          <span className="ml-1.5 text-[15px] font-normal text-muted">no total</span>
        </p>
      </div>

      <Evolution history={state.history} />

      <ul className="mb-6">
        <li className={row}>
          <span className="text-muted">Investido</span>
          <span className="font-semibold tabular-nums">{formatBRL(s.invested_cents)}</span>
        </li>
        <li className={row}>
          <span className="text-muted">Valorização do que você tem</span>
          <span className={`font-semibold tabular-nums ${s.unrealized_cents >= 0 ? 'text-ok' : 'text-loss'}`}>{formatSignedBRL(s.unrealized_cents)}</span>
        </li>
        <li className={row}>
          <span className="text-muted">Lucro com vendas</span>
          <span className={`font-semibold tabular-nums ${s.realized_cents >= 0 ? '' : 'text-loss'}`}>{formatSignedBRL(s.realized_cents)}</span>
        </li>
      </ul>
      {(s.without_price > 0 || s.without_cost > 0) && (
        <p className="-mt-4 mb-6 text-[13px] text-muted">
          {s.without_price > 0 && `${s.without_price} ${s.without_price === 1 ? 'item' : 'itens'} sem preço. `}
          {s.without_cost > 0 && `${s.without_cost} ${s.without_cost === 1 ? 'item' : 'itens'} sem valor pago.`}
        </p>
      )}
      {approx && <p className="-mt-4 mb-6 text-[13px] text-muted">"≈": parte do valor vem do TCGplayer, convertido em reais.</p>}

      <div className={`mb-8 grid gap-2 ${onTrade ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <button type="button" onClick={onBuy} className={`${BTN_PRIMARY} px-3 whitespace-nowrap`}>
          {onTrade ? 'Compra' : 'Registrar compra'}
        </button>
        <button type="button" onClick={onSell} className={`${BTN_SECONDARY} px-3 whitespace-nowrap`}>
          {onTrade ? 'Venda' : 'Registrar venda'}
        </button>
        {onTrade && (
          <button type="button" onClick={onTrade} className={`${BTN_SECONDARY} px-3 whitespace-nowrap`}>
            Troca
          </button>
        )}
      </div>

      <h2 className={`mb-1 ${SECTION_TITLE}`}>Histórico</h2>
      {entries.length === 0 ? (
        <p className="py-8 text-center text-muted">Nenhuma movimentação ainda.</p>
      ) : (
        <ul>{entries.map((e) => e.node)}</ul>
      )}
    </div>
  )
}

/** A sealed product bought, sold or added, in the same format as card movements. */
function SealedMoveRow({ move }: { move: SealedMove }) {
  const title = move.kind === 'buy' ? 'Compra' : move.kind === 'sell' ? 'Venda' : 'Adicionado'
  return (
    <li className="flex items-start justify-between gap-3 border-b border-border py-3 last:border-0">
      <span className="min-w-0">
        <span className="block font-semibold">
          {title}, {move.quantity} {move.quantity === 1 ? 'lacrado' : 'lacrados'}
        </span>
        <span className="line-clamp-2 text-[15px] text-muted">
          {displayProductName(move.product_name)} ({move.language === 'EN' ? 'inglês' : 'português'}), {day(move.happened_on)}
        </span>
      </span>
      {move.kind !== 'add' && (
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums">
            {move.kind === 'buy' ? '−' : '+'}
            {formatBRL(move.total_cents)}
          </span>
          {move.realized_pl_cents !== null && (
            <span className={`block text-[13px] ${move.realized_pl_cents >= 0 ? 'text-ok' : 'text-loss'}`}>{formatSignedBRL(move.realized_pl_cents)}</span>
          )}
        </span>
      )}
    </li>
  )
}

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR')

/** Value of the collection vs. what was invested, one point per day the wallet was seen. */
function Evolution({ history }: { history: WalletPoint[] }) {
  if (history.length === 0) return null
  const at = (p: WalletPoint) => new Date(`${p.day}T12:00:00`).getTime()
  return (
    <section className="mt-4 mb-4" aria-labelledby="evolution-title">
      <h2 id="evolution-title" className="sr-only">
        Evolução
      </h2>
      {history.length < 2 ? (
        <p className="text-[13px] text-muted">O gráfico aparece a partir do segundo dia de uso.</p>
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
