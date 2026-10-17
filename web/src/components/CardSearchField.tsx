import { useState } from 'react'
import { parseQuery } from '../search/parseQuery'
import { searchCards } from '../search/searchCards'
import type { CardResult } from '../search/types'
import { formatNumber } from '../search/groupBySet'
import { CardImage } from './CardImage'
import { SearchField } from './ui'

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
      <SearchField value={text} onChange={setText} placeholder="Buscar carta para adicionar" onSubmit={() => void submit()} />
      {busy && <p className="mt-2 text-footnote text-muted">Buscando…</p>}
      {results && results.length === 0 && !busy && <p className="mt-2 text-footnote text-muted">Nada encontrado.</p>}
      {results && results.length > 0 && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-group bg-surface">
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
                  <span className="block truncate text-footnote">{card.name}</span>
                  <span className="block truncate text-caption1 text-muted">{formatNumber(card)}, {card.set_name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
