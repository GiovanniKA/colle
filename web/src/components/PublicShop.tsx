import { useEffect, useMemo, useRef, useState } from 'react'
import { applyTheme, readTheme } from '../lib/appearance'
import { formatBRL } from '../prices/valuation'
import { displayProductName, displaySetName } from '../sealed/api'
import { variantLabel } from '../search/versionChips'
import { shopApi, type PublicItem, type PublicShop as Shop } from '../shop/api'
import { CardImage } from './CardImage'
import { BTN_PRIMARY, GUTTER, ProductPhoto } from './ui'

const PER_IMAGE = 12
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

/** The page behind a shop link: only what the owner put up, frozen when the link was made. */
const openShop = (token: string) => shopApi().open(token)

/** `preview`: the owner's "Ver como fica" (no link yet, so no "válido até"). */
export function PublicShop({ token, open = openShop, preview = false }: { token: string; open?: (token: string) => Promise<Shop>; preview?: boolean }) {
  const [shop, setShop] = useState<Shop | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    open(token).then(setShop, (e: Error) => setError(e.message))
  }, [token, open])

  if (error)
    return (
      <Frame>
        <p className="mt-16 text-center text-muted">{/expirou|existe/.test(error) ? 'Este link expirou ou não existe.' : error}</p>
      </Frame>
    )
  if (!shop)
    return (
      <Frame>
        <p className="mt-16 text-center text-muted" role="status">
          Carregando a lojinha…
        </p>
      </Frame>
    )
  return (
    <Frame>
      <ShopHeader shop={shop} preview={preview} />
      <ItemGrid items={shop.items} />
      {shop.items.length > 0 && <SaveImages shop={shop} preview={preview} />}
    </Frame>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  return <main className={`mx-auto min-h-dvh max-w-6xl bg-bg ${GUTTER} pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-16 text-text`}>{children}</main>
}

function ShopHeader({ shop, page, preview }: { shop: Shop; page?: string; preview?: boolean }) {
  return (
    <header>
      <h1 className="font-display text-large-title font-bold">
        {shop.title || 'Lojinha'}
        {page ? ` ${page}` : ''}
      </h1>
      {shop.description && <p className="mt-2 text-body whitespace-pre-line">{shop.description}</p>}
      <p className="mt-2 text-footnote text-muted">
        Preços de {day(shop.priced_at)}
        {!preview && ` · válido até ${day(shop.expires_at)}`} · {shop.items.length} {shop.items.length === 1 ? 'item' : 'itens'}
      </p>
      {/* The Liga's authorization (docs/autorizacoes/2026-10-15) asks to name it wherever its prices are shown. */}
      {shop.items.some((i) => i.liga_cents != null) && <p className="text-footnote text-muted">Preços "Liga" — Fonte: LigaPokémon</p>}
    </header>
  )
}

function ItemGrid({ items, forImage }: { items: PublicItem[]; forImage?: boolean }) {
  if (!items.length) return <p className="mt-10 text-center text-muted">Nada disponível no momento.</p>
  return (
    <ul className={`mt-6 grid gap-x-3 gap-y-6 ${forImage ? 'grid-cols-3' : 'grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]'}`}>
      {items.map((item, i) => (
        <li key={i}>
          <Item item={item} />
        </li>
      ))}
    </ul>
  )
}

function Item({ item }: { item: PublicItem }) {
  const details =
    item.kind === 'card'
      ? [item.number && `#${item.number}`, item.variant && item.variant !== 'normal' && variantLabel(item.variant), item.condition].filter(Boolean)
      : [item.kind_name, item.language === 'PT' ? 'Português' : 'Inglês'].filter(Boolean)
  const name = item.kind === 'card' ? item.name : displayProductName(item.name)
  return (
    <div>
      {item.kind === 'card' ? (
        <CardImage card={{ image_url: item.image_url ?? null, fallback_image_small: item.fallback_image_small ?? null, fallback_image_large: item.fallback_image_large ?? null }} alt={name} quality="low" />
      ) : (
        <ProductPhoto src={item.image_url ?? null} alt={name} className="aspect-[63/88] rounded-card p-2" />
      )}
      {/* Two lines kept for every name, so the prices of a row line up. */}
      <p className="mt-1.5 line-clamp-2 min-h-[2lh] text-subhead font-semibold">{name}</p>
      <p className="truncate text-caption1 text-muted">{item.kind === 'card' ? item.set_name : displaySetName(item.set_name)}</p>
      <p className="text-caption1 text-muted">
        {details.join(' · ')}
        {item.quantity > 1 ? ` · ${item.quantity} un.` : ''}
      </p>
      <p className="mt-0.5 font-semibold text-accent">{item.price_cents != null ? formatBRL(item.price_cents) : 'A combinar'}</p>
      {item.liga_cents != null && (
        <p className="text-caption1 text-muted">
          Liga {formatBRL(item.liga_cents)}
          {item.liga_condition ? ` (preço de ${item.liga_condition})` : ''}
        </p>
      )}
    </div>
  )
}

/**
 * PNGs of the shop (12 items each), made on the phone. Two steps, because iPhones only open the
 * share sheet right after a tap: "Gerar imagem" draws them (and shows them, to press and save),
 * then "Compartilhar" sends the ready files.
 */
function SaveImages({ shop, preview }: { shop: Shop; preview?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [drawing, setDrawing] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [message, setMessage] = useState('')
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
  const pages = Array.from({ length: Math.ceil(shop.items.length / PER_IMAGE) }, (_, i) => shop.items.slice(i * PER_IMAGE, (i + 1) * PER_IMAGE))
  const canShare = files.length > 0 && !!navigator.canShare?.({ files })

  const draw = async () => {
    setDrawing(true)
    setMessage('')
    try {
      const { toBlob } = await import('html-to-image')
      // The image is always light, whatever the phone's theme, so it looks the same in every group.
      document.documentElement.dataset.theme = 'light'
      await new Promise((r) => setTimeout(r, 100)) // the copies below get drawn (a timer: hidden tabs pause animation frames)
      const options = { pixelRatio: 3, imagePlaceholder: PLACEHOLDER, backgroundColor: getComputedStyle(document.body).backgroundColor }
      const made: File[] = []
      for (const [i, node] of ([...(ref.current?.children ?? [])] as HTMLElement[]).entries()) {
        await toBlob(node, options) // Safari leaves the photos out of the first drawing
        const blob = await toBlob(node, options)
        if (blob) made.push(new File([blob], `lojinha-${i + 1}.png`, { type: 'image/png' }))
      }
      setFiles(made)
    } catch {
      setMessage('Não deu para gerar a imagem. Tente de novo.')
    } finally {
      applyTheme(readTheme(), false) // back to the viewer's theme
      setDrawing(false)
    }
  }

  const share = async () => {
    try {
      await navigator.share({ files })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setMessage('Não deu para compartilhar. Toque e segure a imagem para salvar.')
    }
  }

  return (
    <div className="mt-10">
      {files.length === 0 ? (
        <button type="button" onClick={draw} disabled={drawing} className={`w-full ${BTN_PRIMARY}`}>
          {drawing ? 'Gerando…' : pages.length > 1 ? `Gerar imagens (${pages.length})` : 'Gerar imagem'}
        </button>
      ) : (
        <>
          {canShare ? (
            <button type="button" onClick={share} className={`w-full ${BTN_PRIMARY}`}>
              Compartilhar {files.length > 1 ? `as ${files.length} imagens` : 'imagem'}
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <a key={f.name} href={urls[i]} download={f.name} className={BTN_PRIMARY}>
                  Baixar {files.length > 1 ? `${i + 1}/${files.length}` : 'imagem'}
                </a>
              ))}
            </div>
          )}
          <p className="mt-2 text-center text-footnote text-muted">Ou toque e segure a imagem para salvar nas Fotos.</p>
          <ul className="mt-3 space-y-3">
            {urls.map((u, i) => (
              <li key={u}>
                <img src={u} alt={`Imagem da lojinha ${i + 1} de ${urls.length}`} className="w-full rounded-group" />
              </li>
            ))}
          </ul>
        </>
      )}
      <p aria-live="polite" className="mt-2 text-center text-footnote text-muted">
        {message}
      </p>
      {/* What goes in each image: drawn off screen at a phone's width, only while drawing. */}
      <div ref={ref} aria-hidden="true" className="pointer-events-none fixed top-0 -left-[9999px]">
        {drawing &&
          pages.map((items, i) => (
            <div key={i} className="w-[390px] bg-bg px-4 py-6 text-text">
              <ShopHeader shop={shop} page={pages.length > 1 ? `${i + 1}/${pages.length}` : undefined} preview={preview} />
              <ItemGrid items={items} forImage />
            </div>
          ))}
      </div>
    </div>
  )
}

const PLACEHOLDER =
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="63" height="88"><rect width="63" height="88" rx="4" fill="#8e8e93" fill-opacity="0.25"/></svg>')
