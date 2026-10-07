import { useEffect, useMemo, useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { filterProducts, loadProducts, type Product } from '../sealed/products'

const selectClass = 'shrink-0 appearance-none rounded-full bg-surface py-1.5 pr-3 pl-3 text-sm'

/** Sealed products: booster boxes, ETBs, tins... with the TCGplayer price converted (Liga comes later). */
export function SealedScreen({ onSelect }: { onSelect: (product: Product) => void }) {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<string | null>(null)
  const [year, setYear] = useState<string | null>(null)

  useEffect(() => {
    loadProducts().then(setProducts, () => setFailed(true))
  }, [])

  const kinds = useMemo(() => [...new Set((products ?? []).map((p) => p.kind))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [products])
  const years = useMemo(() => [...new Set((products ?? []).map((p) => p.released_on?.slice(0, 4)).filter(Boolean) as string[])].sort().reverse(), [products])
  const groups = products ? filterProducts(products, { text, kind, year }) : []

  if (failed) return <p className="py-12 text-center text-muted">Não deu para carregar os lacrados. Verifique a internet.</p>
  if (!products) return <p className="py-12 text-center text-muted" role="status">Carregando lacrados…</p>

  return (
    <div>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Elite Trainer Box, 151, Mega…"
        aria-label="Filtrar lacrados"
        className="w-full rounded-xl bg-surface px-4 py-2.5 text-base outline-none placeholder:text-off"
      />
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <select aria-label="Tipo" value={kind ?? ''} onChange={(e) => setKind(e.target.value || null)} className={selectClass + (kind ? ' font-semibold text-accent' : '')}>
          <option value="">Todo tipo</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select aria-label="Lançamento" value={year ?? ''} onChange={(e) => setYear(e.target.value || null)} className={selectClass + (year ? ' font-semibold text-accent' : '')}>
          <option value="">Qualquer ano</option>
          {years.map((y) => (
            <option key={y} value={y}>
              Lançados em {y}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-3 text-sm text-muted">
        {groups.reduce((n, g) => n + g.products.length, 0)} produtos. Preço do TCGplayer convertido em reais; o da Liga vem pelo favorito, na página do produto.
      </p>
      {groups.map((g) => (
        <section key={g.setName} className="mt-6">
          <h2 className="font-display text-lg font-bold tracking-tight">{g.setName}</h2>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
            {g.products.map((p) => (
              <li key={p.id}>
                <ProductTile product={p} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ProductTile({ product: p, onSelect }: { product: Product; onSelect: (product: Product) => void }) {
  return (
    <button type="button" onClick={() => onSelect(p)} className="block w-full text-left">
      <div className="flex aspect-square items-center justify-center p-1">
        {p.image_url ? (
          <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain drop-shadow-xl" />
        ) : (
          <span className="text-sm text-off">Sem foto</span>
        )}
      </div>
      <p className="mt-1.5 line-clamp-2 text-sm leading-snug">{p.name}</p>
      <p className="text-xs text-muted">{p.kind}</p>
      {p.price_cents !== null && <p className="mt-0.5 font-semibold">≈ {formatBRL(p.price_cents)}</p>}
    </button>
  )
}
