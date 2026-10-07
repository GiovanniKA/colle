export type Tab = 'search' | 'collection' | 'wallet'

/** Bottom navigation, like the investment apps the design follows. */
export function TabBar({ tab, onChange, collectionCount }: { tab: Tab; onChange: (tab: Tab) => void; collectionCount: number | null }) {
  const item = (value: Tab, label: string, path: string, badge?: number | null) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-current={tab === value ? 'page' : undefined}
      className={`flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1 text-[10px] font-medium ${tab === value ? 'text-accent' : 'text-off'}`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d={path} />
      </svg>
      <span>
        {label}
        {badge ? (
          <span className="ml-1 rounded-full bg-accent px-1.5 text-on-accent">
            {badge.toLocaleString('pt-BR')}
            <span className="sr-only"> {badge === 1 ? 'carta' : 'cartas'}</span>
          </span>
        ) : null}
      </span>
    </button>
  )
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-bg/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl" aria-label="Seções">
      <div className="mx-auto flex max-w-5xl">
        {item('search', 'Buscar', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4')}
        {item('collection', 'Coleção', 'M4 6h16v13H4zM4 6l2-3h12l2 3M9 11h6', collectionCount)}
        {item('wallet', 'Carteira', 'M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2')}
      </div>
    </nav>
  )
}
