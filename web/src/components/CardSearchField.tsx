import { useState } from 'react'
import { parseQuery } from '../search/parseQuery'
import { searchCards } from '../search/searchCards'
import type { CardResult } from '../search/types'
import { formatNumber } from '../search/groupBySet'
import { CardImage } from './CardImage'

/** Small search used inside the movement forms to pick a card to add as a line. */
export function CardSearchField({ onPick }: { onPick: (card: CardResult) => void }) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<CardResult[] | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const parsed = parseQuery(text)
    if ('error' in parsed) return
    setBusy(true)
    try {
      const { cards } = await searchCards(parsed)
      setResults(cards.slice(0, 12))
    } catch {
      setResults([])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {/* Not a <form> on purpose: this lives inside the movement form, and forms can't nest. */}
      <div role="search" className="flex gap-2">
        <input
          type="search"
          aria-label="Buscar carta para adicionar"
          placeholder="Buscar carta"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void submit()
            }
          }}
          className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-base outline-none focus:border-accent"
        />
        <button type="button" onClick={submit} className="rounded-xl bg-accent px-4 py-2 font-bold text-on-accent">
          Buscar
        </button>
      </div>
      {busy && <p className="mt-2 text-sm text-muted">Buscando…</p>}
      {results && results.length === 0 && !busy && <p className="mt-2 text-sm text-muted">Nada encontrado.</p>}
      {results && results.length > 0 && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-border">
          {results.map((card) => (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(card)
                  setResults(null)
                  setText('')
                }}
                className="flex w-full items-center gap-2 border-b border-border px-2 py-2 text-left last:border-0 active:bg-bg"
              >
                <CardImage card={card} alt={card.name} quality="low" className="w-8 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{card.name}</span>
                  <span className="block truncate text-xs text-muted">{card.set_name} · {formatNumber(card)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
