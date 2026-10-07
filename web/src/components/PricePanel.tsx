import { useEffect, useState } from 'react'
import { pricesApi, type HistoryPoint } from '../prices/api'
import { historySeries } from '../prices/history'
import { LineChart } from './LineChart'
import { ligaSearchUrl } from '../prices/liga'
import { rememberMypTarget } from '../prices/myp'
import { PRICE_CONDITIONS, type PriceKind, type PriceQuote } from '../prices/types'
import { describeQuote, formatBRL, KIND_LABELS, latestLigaByCondition, shortPrice, SOURCE_LABELS, VALUE_RULES, versionPrices } from '../prices/valuation'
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
    .filter((q) => !q.condition && (q.source !== 'liga' || q.kind === 'min')) // of the Liga, only the lowest matters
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

  const shownVariant = variant ?? versionPrices(quotes, card).find((v) => v.quote)?.variant
  const headline = shownVariant ? versionPrices(quotes, card).find((v) => v.variant === shownVariant)?.quote : null
  const row = 'flex items-baseline justify-between gap-3 border-b border-border py-2.5 last:border-0'

  return (
    <section className="mt-6" aria-labelledby="prices-title">
      <h3 id="prices-title" className="sr-only">
        Preços
      </h3>

      {!ready ? (
        <p className="text-muted">Os preços aparecem depois de entrar com sua chave na aba Coleção.</p>
      ) : (
        <>
          {headline && shownVariant && (
            <div>
              <p className="font-display text-[34px] leading-none font-bold tracking-tight">{shortPrice(headline)}</p>
              <p className="mt-1.5 text-sm text-muted">
                {variantLabel(shownVariant)}, NM, {SOURCE_LABELS[headline.source]}
              </p>
            </div>
          )}
          {accessKey && <PriceHistory card={card} accessKey={accessKey} variant={shownVariant} load={loadHistory} />}

          {!hasLiga && (
            <div className="mt-5 rounded-2xl bg-surface p-4 text-sm" role="status">
              <p className="font-semibold">{isPending ? 'Pendente: buscando na Liga' : 'Sem preço da Liga ainda'}</p>
              <p className="mt-1 text-muted">
                {isPending
                  ? 'Seu Mac busca esta carta em até 10 minutos, quando estiver ligado. Enquanto isso:'
                  : 'Abra a carta na Liga e toque no favorito "Salvar preço" (instruções na aba Coleção).'}
              </p>
              <div className="mt-1 flex gap-5">
                <a href={ligaSearchUrl(card)} target="_blank" rel="noreferrer" className="inline-block py-1 font-semibold text-accent">
                  Ver na Liga agora
                </a>
                <a
                  href="https://mypcards.com/pokemon"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => rememberMypTarget(card)}
                  className="inline-block py-1 font-semibold text-accent"
                >
                  Ver na MYP
                </a>
              </div>
              <p className="mt-1 text-xs text-muted">Na página da carta na MYP, toque no favorito "Salvar preço": o app pergunta se é esta carta.</p>
            </div>
          )}

          {variants.map((v) => (
            <div key={v} className="mt-6">
              <h4 className="text-sm text-muted">
                {variantLabel(v)} na Liga, menor preço por condição
              </h4>
              <ul className="mt-1" aria-label={`Liga, ${variantLabel(v)}, por condição`}>
                {PRICE_CONDITIONS.map((condition) => {
                  const quote = byCondition.find((q) => q.variant === v && q.condition === condition)
                  return (
                    quote && (
                      <li key={condition} className={row}>
                        <span>{condition}</span>{' '}
                        <span className="font-semibold">{formatBRL(quote.price_cents)}</span>
                      </li>
                    )
                  )
                })}
              </ul>
            </div>
          ))}
          {variants.length > 0 && <p className="mt-1 text-xs text-muted">Qualquer idioma, coletado em {day(byCondition[0].collected_at)}</p>}

          {others.length > 0 && (
            <div className="mt-6">
              <h4 className="text-sm text-muted">Outras referências</h4>
              <ul className="mt-1">
                {others.map((q) => (
                  <li key={`${q.variant}-${q.source}-${q.kind}`} className={row}>
                    <span className="min-w-0">
                      {variantLabel(q.variant)}, {SOURCE_LABELS[q.source]}
                      <span className="block text-xs text-muted">
                        {KIND_LABELS[q.kind]}
                        {q.source === 'liga' ? ', todas as condições' : ''}, {day(q.collected_at)}
                      </span>
                    </span>
                    <span className="text-right font-semibold">{describeQuote(q).split(' · ')[0]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <a href={ligaSearchUrl(card)} target="_blank" rel="noreferrer" className="mt-4 inline-block py-2 text-accent">
            Abrir na Liga
          </a>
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
  const first = liga[0]
  const last = liga.at(-1)
  const change = first && last && last.x - first.x >= 86_400_000 ? last.y - first.y : null
  return (
    <div className="mt-1">
      {change !== null && first && (
        <p className={`text-sm font-semibold ${change >= 0 ? 'text-ok' : 'text-loss'}`}>
          {change >= 0 ? '+' : '−'}
          {formatBRL(Math.abs(change))} ({change >= 0 ? '+' : '−'}
          {Math.abs((change / first.y) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%){' '}
          <span className="font-normal text-muted">desde {new Date(first.x).toLocaleDateString('pt-BR')}</span>
        </p>
      )}
      <div className="mt-4">
        <LineChart
          description={`Histórico de preço de ${card.name}, ${variantLabel(shown)}, NM`}
          series={[
            ...(liga.length ? [{ label: 'Liga', color: 'var(--accent)', points: liga }] : []),
            ...(converted.length ? [{ label: 'TCGplayer convertido', color: 'var(--muted)', dashed: true, points: converted }] : []),
          ]}
        />
      </div>
    </div>
  )
}
