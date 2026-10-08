import { headlinePrice } from '../prices/valuation'
import type { PriceQuote } from '../prices/types'
import { activeFilterCount, applyFilters, filterOptions, NO_FILTERS, SORTS, type Filters, type SortKey } from '../search/filters'
import type { SearchState } from '../search/useSearch'
import { variantLabel, type Variant } from '../search/versionChips'
import type { CardResult } from '../search/types'
import type { ViewMode } from '../search/useViewMode'
import { CardRow } from './CardRow'
import { rarityLabel } from '../search/rarity'
import { CardTile } from './CardTile'
import { Skeleton } from './Skeleton'

type Props = {
  state: SearchState
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  onRetry: () => void
  onSelect: (card: CardResult) => void
  /** Prices already loaded, by card id (none without the personal key). */
  prices?: Record<string, PriceQuote[]>
  filters?: Filters
  onFiltersChange?: (filters: Filters) => void
}

const cardCount = (n: number) => (n === 1 ? '1 carta' : `${n.toLocaleString('pt-BR')} cartas`)

export function Results({ state, viewMode, onViewModeChange, onRetry, onSelect, prices = {}, filters = NO_FILTERS, onFiltersChange }: Props) {
  const priceOf = (card: CardResult) => (prices[card.id] ? headlinePrice(prices[card.id], card) : null)
  switch (state.status) {
    case 'idle':
      return null
    case 'too_short':
      return <Message>Digite pelo menos 2 letras</Message>
    case 'loading':
      return <Skeleton />
    case 'empty':
      return <Message>Nenhuma carta encontrada para "{state.text}"</Message>
    case 'error':
      return (
        <Message>
          Não deu para buscar
          <button type="button" onClick={onRetry} className="mt-3 block rounded-full bg-fill px-5 py-2.5 font-semibold text-accent">
            Tentar de novo
          </button>
        </Message>
      )
  }

  const all = state.groups.flatMap((g) => g.cards)
  const groups = applyFilters(all, filters, (card) => priceOf(card)?.price_cents ?? null)
  const shown = groups.reduce((sum, g) => sum + g.cards.length, 0)

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted">
          {state.label && <span className="block font-semibold text-text">{state.label}</span>}
          {shown === state.total ? cardCount(state.total) : `${cardCount(shown)} de ${state.total.toLocaleString('pt-BR')}`}
        </p>
        <ViewToggle mode={viewMode} onChange={onViewModeChange} />
      </div>
      {onFiltersChange && <FilterBar cards={all} filters={filters} onChange={onFiltersChange} />}
      {state.tooMany && (
        <p className="mb-4 text-sm text-muted">Muitos resultados: digite mais para refinar.</p>
      )}
      {groups.length === 0 && <Message>Nenhuma carta com esses filtros</Message>}
      {groups.map((group) => (
        <section key={group.setId} className="mb-8">
          <h2 className="mb-3 flex items-baseline justify-between gap-3">
            <span className="font-display text-xl leading-tight font-semibold tracking-tight">{group.setName}</span>
            {group.setId !== 'by-price' && groups.length > 1 && <span className="shrink-0 text-[15px] text-muted">{cardCount(group.cards.length)}</span>}
          </h2>
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-6">
              {group.cards.map((card) => (
                <CardTile key={card.id} card={card} price={priceOf(card)} onSelect={onSelect} />
              ))}
            </div>
          ) : (
            <div>
              {group.cards.map((card) => (
                <CardRow key={card.id} card={card} price={priceOf(card)} onSelect={onSelect} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

function Message({ children }: { children: React.ReactNode }) {
  return <div className="py-12 text-center text-muted [&>button]:mx-auto">{children}</div>
}

function ViewToggle({ mode, onChange }: { mode: ViewMode; onChange: (mode: ViewMode) => void }) {
  const option = (value: ViewMode, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={mode === value}
      onClick={() => onChange(value)}
      className={`grid h-8 w-9 place-items-center rounded-[7px] ${mode === value ? 'bg-segment text-text shadow-sm' : 'text-muted'}`}
    >
      {icon}
    </button>
  )
  const svg = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d={d} />
    </svg>
  )
  return (
    <div className="flex rounded-[9px] bg-fill p-0.5">
      {option('grid', 'Ver em grade', svg('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'))}
      {option('list', 'Ver em lista', svg('M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01'))}
    </div>
  )
}

const selectClass =
  'shrink-0 appearance-none rounded-full bg-fill py-1.5 pr-8 pl-3.5 text-[15px] bg-[length:12px] bg-[right_12px_center] bg-no-repeat'
const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='3'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
}

/** Order and filters over the cards found (no new search needed). */
function FilterBar({ cards, filters, onChange }: { cards: CardResult[]; filters: Filters; onChange: (f: Filters) => void }) {
  const options = filterOptions(cards)
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const active = activeFilterCount(filters)
  const on = (value: unknown) => (value ? ' !bg-accent/15 text-accent font-semibold' : '')
  return (
    <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-0.5" role="group" aria-label="Ordenar e filtrar">
      <select aria-label="Ordenar" value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortKey })} className={selectClass + on(filters.sort !== 'recent')} style={chevron}>
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      {options.years.length > 1 && (
        <select aria-label="Lançamento" value={filters.year ?? ''} onChange={(e) => set({ year: e.target.value || null })} className={selectClass + on(filters.year)} style={chevron}>
          <option value="">Qualquer ano</option>
          {options.years.map((y) => (
            <option key={y} value={y}>
              Lançadas em {y}
            </option>
          ))}
        </select>
      )}
      {options.sets.length > 1 && (
        <select aria-label="Expansão" value={filters.setId ?? ''} onChange={(e) => set({ setId: e.target.value || null })} className={selectClass + on(filters.setId)} style={chevron}>
          <option value="">Todas as expansões</option>
          {options.sets.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      {options.rarities.length > 1 && (
        <select aria-label="Raridade" value={filters.rarity ?? ''} onChange={(e) => set({ rarity: e.target.value || null })} className={selectClass + on(filters.rarity)} style={chevron}>
          <option value="">Toda raridade</option>
          {options.rarities
            .map((r) => ({ value: r, label: rarityLabel(r) }))
            .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
            .map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
        </select>
      )}
      {options.variants.length > 1 && (
        <select aria-label="Versão" value={filters.variant ?? ''} onChange={(e) => set({ variant: (e.target.value || null) as Variant | null })} className={selectClass + on(filters.variant)} style={chevron}>
          <option value="">Toda versão</option>
          {options.variants.map((v) => (
            <option key={v} value={v}>
              {variantLabel(v)}
            </option>
          ))}
        </select>
      )}
      <button type="button" aria-pressed={filters.pricedOnly} onClick={() => set({ pricedOnly: !filters.pricedOnly })} className={'shrink-0 rounded-full bg-fill px-3.5 py-1.5 text-[15px]' + on(filters.pricedOnly)}>
        Com preço
      </button>
      {active > 0 && (
        <button type="button" onClick={() => onChange({ ...NO_FILTERS, sort: filters.sort })} className="shrink-0 px-2 py-1.5 text-[15px] font-semibold text-accent">
          Limpar
        </button>
      )}
    </div>
  )
}
