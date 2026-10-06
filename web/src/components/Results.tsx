import type { SearchState } from '../search/useSearch'
import type { CardResult } from '../search/types'
import type { ViewMode } from '../search/useViewMode'
import { CardRow } from './CardRow'
import { CardTile } from './CardTile'
import { Skeleton } from './Skeleton'

type Props = {
  state: SearchState
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  onRetry: () => void
  onSelect: (card: CardResult) => void
}

const cardCount = (n: number) => (n === 1 ? '1 carta' : `${n.toLocaleString('pt-BR')} cartas`)

export function Results({ state, viewMode, onViewModeChange, onRetry, onSelect }: Props) {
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
          <button type="button" onClick={onRetry} className="mt-3 block rounded-xl border border-border px-4 py-2 font-bold text-accent">
            Tentar de novo
          </button>
        </Message>
      )
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted">{cardCount(state.total)}</p>
        <ViewToggle mode={viewMode} onChange={onViewModeChange} />
      </div>
      {state.tooMany && (
        <p className="mb-4 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
          Muitos resultados — tente ser mais específico
        </p>
      )}
      {state.groups.map((group) => (
        <section key={group.setId} className="mb-8">
          <h2 className="mb-3 flex items-baseline gap-2 border-b border-border pb-1.5">
            <span className="font-display text-xl font-bold leading-tight">{group.setName}</span>
            <span className="text-sm text-muted">· {cardCount(group.cards.length)}</span>
          </h2>
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-6">
              {group.cards.map((card) => (
                <CardTile key={card.id} card={card} onSelect={onSelect} />
              ))}
            </div>
          ) : (
            <div>
              {group.cards.map((card) => (
                <CardRow key={card.id} card={card} onSelect={onSelect} />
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
      className={`p-2 ${mode === value ? 'bg-accent text-on-accent' : 'text-muted'}`}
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
    <div className="flex overflow-hidden rounded-lg border border-border">
      {option('grid', 'Ver em grade', svg('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'))}
      {option('list', 'Ver em lista', svg('M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01'))}
    </div>
  )
}
