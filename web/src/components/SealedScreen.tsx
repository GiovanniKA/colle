import { useEffect, useMemo, useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { filterProducts, loadProducts, type Product } from '../sealed/products'
import { displayProductName, displaySetName, productsApi } from '../sealed/api'
import { ManualProductForm } from './ManualProductForm'
import { BTN_TEXT, SearchField } from './ui'

const selectClass = 'shrink-0 appearance-none rounded-full bg-fill py-1.5 pr-8 pl-3.5 text-subhead bg-[length:12px] bg-[right_12px_center] bg-no-repeat'
const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='3'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
}

/** Sealed products: booster boxes, ETBs, tins... with the TCGplayer price converted (Liga comes later). */
export function SealedScreen({ onSelect, accessKey = null, version = 0 }: { onSelect: (product: Product) => void; accessKey?: string | null; version?: number }) {
  const [catalog, setCatalog] = useState<Product[] | null>(null)
  const [manual, setManual] = useState<Product[]>([])
  const [creating, setCreating] = useState(false)
  const [failed, setFailed] = useState(false)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<string | null>(null)
  const [year, setYear] = useState<string | null>(null)

  useEffect(() => {
    loadProducts().then(setCatalog, () => setFailed(true))
  }, [])
  // The owner's own products (registered by hand) only come with the personal key.
  useEffect(() => {
    if (!accessKey) return setManual([])
    productsApi().manualList(accessKey).then(setManual, () => setManual([]))
  }, [accessKey, version])
  const products = useMemo(() => (catalog ? [...manual, ...catalog] : null), [catalog, manual])

  const kinds = useMemo(() => [...new Set((products ?? []).map((p) => p.kind))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [products])
  const years = useMemo(() => [...new Set((products ?? []).map((p) => p.released_on?.slice(0, 4)).filter(Boolean) as string[])].sort().reverse(), [products])
  const groups = products ? filterProducts(products, { text, kind, year }) : []

  if (failed) return <p className="py-12 text-center text-muted">Não deu para carregar os lacrados. Verifique a internet.</p>
  if (!products) return <p className="py-12 text-center text-muted" role="status">Carregando lacrados…</p>

  return (
    <div>
      <SearchField value={text} onChange={setText} placeholder="Elite Trainer Box, 151, Mega…" />
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-0.5">
        <select aria-label="Tipo" value={kind ?? ''} onChange={(e) => setKind(e.target.value || null)} className={selectClass + (kind ? ' !bg-accent/15 font-semibold text-accent' : '')} style={chevron}>
          <option value="">Todo tipo</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select aria-label="Lançamento" value={year ?? ''} onChange={(e) => setYear(e.target.value || null)} className={selectClass + (year ? ' !bg-accent/15 font-semibold text-accent' : '')} style={chevron}>
          <option value="">Qualquer ano</option>
          {years.map((y) => (
            <option key={y} value={y}>
              Lançados em {y}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-3 text-footnote text-muted">
        {groups.reduce((n, g) => n + g.products.length, 0)} produtos. Preços aproximados do TCGplayer, em reais.
      </p>
      {groups.map((g) => (
        <section key={g.setName} className="mt-6">
          <h2 className="font-display text-title3 font-semibold">{displaySetName(g.setName)}</h2>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
            {g.products.map((p) => (
              <li key={p.id}>
                <ProductTile product={p} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {accessKey && (
        <div className="mt-8 rounded-card bg-surface p-4 text-subhead">
          <p className="font-semibold">Não achou o produto?</p>
          <p className="mt-1 text-muted">Kits de banca e outros produtos só do Brasil podem ser cadastrados à mão.</p>
          <button type="button" onClick={() => setCreating(true)} className={`mt-1 inline-flex items-center ${BTN_TEXT}`}>
            Cadastrar à mão
          </button>
        </div>
      )}
      {creating && accessKey && (
        <ManualProductForm
          accessKey={accessKey}
          onClose={() => setCreating(false)}
          onCreated={(product) => {
            setCreating(false)
            setManual((list) => [product, ...list])
            onSelect(product)
          }}
        />
      )}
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
          <span className="text-footnote text-muted">Sem foto</span>
        )}
      </div>
      <p className="mt-1.5 line-clamp-2 min-h-[2lh] text-footnote">{displayProductName(p.name)}</p>
      <p className="text-caption1 text-muted">{p.kind}</p>
      {p.price_cents !== null && <p className="mt-0.5 font-semibold">≈ {formatBRL(p.price_cents)}</p>}
    </button>
  )
}
