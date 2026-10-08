import { useEffect, useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { ligaCategory, productsApi, type Language, type LigaProduct } from '../sealed/api'
import { normalizeName } from '../search/normalize'
import type { Product } from '../sealed/products'
import { ROW, SearchField } from './ui'

const SHELVES = [10, 27, 28, 24, 25, 26, 38]

/** onLinked gets the product back: one registered by hand takes the Liga's name and photo. */
type Props = { product: Product; language: Language; accessKey: string; onLinked: (product: Product) => void }

/**
 * Pick which Liga product this sealed product is (once per language). Starts on the shelf where its
 * kind usually is; "Todas as prateleiras" searches every shelf. After that, prices come every week.
 */
export function LigaLinkPicker({ product, language, accessKey, onLinked }: Props) {
  const [open, setOpen] = useState(false)
  const [everywhere, setEverywhere] = useState(false)
  const [items, setItems] = useState<LigaProduct[] | null>(null)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState<number | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const api = productsApi()
    const shelves = everywhere ? SHELVES : [ligaCategory(product.kind)]
    setItems(null)
    Promise.all(shelves.map((c) => api.ligaShelf(accessKey, c, language))).then(
      (lists) => setItems(lists.flat()),
      () => setItems([]),
    )
  }, [open, everywhere, accessKey, language, product.kind])

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 inline-flex min-h-11 items-center font-semibold text-accent">
        Escolher na Liga
      </button>
    )

  const words = normalizeName(text).split(' ').filter(Boolean)
  const shown = (items ?? []).filter((i) => words.every((w) => normalizeName(i.name).includes(w)))
  const link = async (item: LigaProduct) => {
    setSaving(item.pcode)
    setError('')
    try {
      const linked = await productsApi().linkLiga(accessKey, product.id, language, item.pcode)
      setOpen(false)
      onLinked(linked.product ?? product)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não deu para ligar.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <p className="text-[15px] text-muted">Qual destes é o seu, em {language === 'EN' ? 'inglês' : 'português'}? Depois disso o preço da Liga atualiza sozinho toda semana.</p>
      <SearchField value={text} onChange={setText} placeholder="Filtrar pelo nome" />
      {items === null ? (
        <p className="py-4 text-center text-muted" role="status">
          Carregando a Liga…
        </p>
      ) : (
        <ul className="max-h-96 overflow-y-auto">
          {shown.map((item) => (
            <li key={item.pcode} className={ROW}>
              <button type="button" onClick={() => void link(item)} disabled={saving !== null} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60">
                <span className="min-w-0 flex-1 text-[15px] leading-snug">{saving === item.pcode ? 'Ligando…' : item.name}</span>
                {item.price_cents !== null && <span className="shrink-0 font-semibold tabular-nums">{formatBRL(item.price_cents)}</span>}
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="py-4 text-center text-muted">Nada nesta prateleira.</li>}
        </ul>
      )}
      {error && <p className="text-[15px]">{error}</p>}
      <div className="flex gap-4">
        {!everywhere && (
          <button type="button" onClick={() => setEverywhere(true)} className="min-h-11 font-semibold text-accent">
            Todas as prateleiras
          </button>
        )}
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 font-semibold text-accent">
          Cancelar
        </button>
      </div>
    </div>
  )
}
