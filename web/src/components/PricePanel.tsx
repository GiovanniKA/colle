import { useEffect, useState } from 'react'
import { pricesApi, type HistoryPoint } from '../prices/api'
import { historySeries } from '../prices/history'
import { LineChart } from './LineChart'
import { ligaSearchUrl } from '../prices/liga'
import { PRICE_CONDITIONS, type PriceKind, type PriceQuote } from '../prices/types'
import { describeQuote, formatBRL, KIND_LABELS, latestLigaByCondition, SOURCE_LABELS, VALUE_RULES } from '../prices/valuation'
import type { CardResult } from '../search/types'
import { availableVariants, variantLabel, type Variant } from '../search/versionChips'

const KIND_ORDER: PriceKind[] = ['min', 'avg', 'max', 'market']

type Props = {
  card: CardResult
  quotes: PriceQuote[]
  ready: boolean
  /** Cards already asked for on the Liga. */
  pending?: string[]
  /** Asks the Mac collector for this card (called once when it has no Liga price). */
  onRequest?: (cardId: string) => void
  /** Personal key, to load the price history (chart). */
  accessKey?: string | null
  /** Version being looked at (from the collection); the chart follows it. */
  variant?: Variant
  loadHistory?: (key: string, cardId: string) => Promise<HistoryPoint[]>
}

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

/** Every price we have for this card, always with where it came from. */
const defaultHistory = pricesApi().history

export function PricePanel({ card, quotes, ready, pending = [], onRequest, accessKey, variant, loadHistory = defaultHistory }: Props) {
  const mine = quotes.filter((q) => q.card_id === card.id)
  const byCondition = latestLigaByCondition(quotes, card.id)
  const others = mine
    .filter((q) => !q.condition)
    .sort(
      (a, b) =>
        a.variant.localeCompare(b.variant) ||
        VALUE_RULES.findIndex((r) => r.source === a.source) - VALUE_RULES.findIndex((r) => r.source === b.source) ||
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
    )
  const hasLiga = mine.some((q) => q.source === 'liga')
  const isPending = pending.includes(card.id)

  useEffect(() => {
    if (ready && !hasLiga && !isPending) onRequest?.(card.id)
  }, [ready, hasLiga, isPending, onRequest, card.id])

  const variants = [...new Set(byCondition.map((q) => q.variant))] as Variant[]

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-4" aria-labelledby="prices-title">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="prices-title" className="font-display text-lg font-bold">
          Preços
        </h3>
        <a href={ligaSearchUrl(card)} target="_blank" rel="noreferrer" className="py-2 text-sm font-bold text-accent underline">
          Abrir na Liga
        </a>
      </div>

      {!ready ? (
        <p className="mt-1 text-sm text-muted">Os preços aparecem depois de entrar com sua chave na aba Coleção.</p>
      ) : (
        <>
          {!hasLiga && (
            <div className="mt-2 rounded-xl border border-dashed border-border p-3 text-sm" role="status">
              <p className="font-bold">{isPending ? 'Pendente: buscando na Liga' : 'Sem preço da Liga ainda'}</p>
              <p className="mt-1 text-muted">
                {isPending
                  ? 'Seu Mac busca esta carta em até 10 minutos, quando estiver ligado. Enquanto isso:'
                  : 'Abra a carta na Liga e toque no favorito "Salvar preço" (instruções na aba Coleção).'}
              </p>
              <a href={ligaSearchUrl(card)} target="_blank" rel="noreferrer" className="mt-1 inline-block py-1 font-bold text-accent underline">
                Ver na Liga agora
              </a>
            </div>
          )}

          {variants.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-muted">
                Liga · menor preço de loja por condição, qualquer idioma · {day(byCondition[0].collected_at)}
              </p>
              {variants.map((variant) => (
                <div key={variant} className="mt-2">
                  <p className="text-sm font-bold">{variantLabel(variant)}</p>
                  <ul className="mt-1 flex flex-wrap gap-1.5" aria-label={`Liga, ${variantLabel(variant)}, por condição`}>
                    {PRICE_CONDITIONS.map((condition) => {
                      const quote = byCondition.find((q) => q.variant === variant && q.condition === condition)
                      return (
                        quote && (
                          <li key={condition} className="rounded-lg border border-border px-2 py-1 text-sm">
                            <span className="text-muted">{condition}</span> <span className="font-bold">{formatBRL(quote.price_cents)}</span>
                          </li>
                        )
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {others.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm">
              {others.map((q) => (
                <li key={`${q.variant}-${q.source}-${q.kind}`} className="flex justify-between gap-3">
                  <span className="text-muted">
                    {variantLabel(q.variant)} · {SOURCE_LABELS[q.source]} ({KIND_LABELS[q.kind]}
                    {q.source === 'liga' ? ', todas as condições' : ''})
                  </span>
                  <span className="text-right font-bold">
                    {describeQuote(q)}
                    <span className="block text-xs font-normal text-muted">{day(q.collected_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {accessKey && <PriceHistory card={card} accessKey={accessKey} variant={variant} load={loadHistory} />}
        </>
      )}
    </section>
  )
}

/** How the price moved: one point per collection (it fills in week after week). */
function PriceHistory({ card, accessKey, variant, load }: { card: CardResult; accessKey: string; variant?: Variant; load: (key: string, cardId: string) => Promise<HistoryPoint[]> }) {
  const [points, setPoints] = useState<HistoryPoint[] | null>(null)
  useEffect(() => {
    let alive = true
    load(accessKey, card.id).then(
      (p) => alive && setPoints(p),
      () => alive && setPoints([]),
    )
    return () => {
      alive = false
    }
  }, [accessKey, card.id, load])
  if (!points || points.length === 0) return null
  const shown = variant ?? availableVariants(card).find((v) => points.some((p) => p.variant === v))
  if (!shown) return null
  const { liga, converted } = historySeries(points, shown)
  if (liga.length + converted.length < 2) return null
  return (
    <div className="mt-4 border-t border-border pt-3">
      <p className="mb-1 text-sm text-muted">Histórico · {variantLabel(shown)} · NM</p>
      <LineChart
        description={`Histórico de preço de ${card.name}, ${variantLabel(shown)}`}
        series={[
          ...(liga.length ? [{ label: 'Liga', color: 'var(--accent)', points: liga }] : []),
          ...(converted.length ? [{ label: 'TCGplayer convertido', color: 'var(--muted)', dashed: true, points: converted }] : []),
        ]}
      />
    </div>
  )
}
