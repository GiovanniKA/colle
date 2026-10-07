export type Tab = 'search' | 'collection' | 'wallet'

const TABS: { value: Tab; label: string; path: string }[] = [
  { value: 'search', label: 'Buscar', path: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4' },
  { value: 'collection', label: 'Coleção', path: 'M4 6h16v13H4zM4 6l2-3h12l2 3M9 11h6' },
  { value: 'wallet', label: 'Carteira', path: 'M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2' },
]

/** Bottom navigation, like iOS tab bars: no counters (on iOS a badge means something new). */
export function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-bg/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl" aria-label="Seções">
      <div className="mx-auto flex max-w-5xl">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            aria-current={tab === t.value ? 'page' : undefined}
            className={`flex min-h-12 flex-1 flex-col items-center gap-0.5 pt-1.5 pb-1 text-[11px] font-medium ${tab === t.value ? 'text-accent' : 'text-muted'}`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={tab === t.value ? 2.25 : 1.75} aria-hidden="true">
              <path d={t.path} />
            </svg>
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
