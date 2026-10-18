import { useEffect, useMemo, useRef, useState } from 'react'
import { applyTheme, readTheme } from '../lib/appearance'
import { formatBRL } from '../prices/valuation'
import { displayProductName, displaySetName } from '../sealed/api'
import { variantLabel } from '../search/versionChips'
import { shopApi, type PublicItem, type PublicShop as Shop } from '../shop/api'
import { CardImage } from './CardImage'
import { orderItems, SHOP_ORDERS, type Direction, type ShopOrder } from '../shop/order'
import { jpegsToPdf } from '../shop/pdf'
import { BTN_PRIMARY, GUTTER, ProductPhoto, SELECT_CHEVRON, SELECT_PILL } from './ui'

const PER_IMAGE = 12
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

/** The page behind a shop link: only what the owner put up, frozen when the link was made. */
const openShop = (token: string) => shopApi().open(token)

/** `preview`: the owner's "Ver como fica" (no link yet, so no "válido até"). */
export function PublicShop({ token, open = openShop, preview = false }: { token: string; open?: (token: string) => Promise<Shop>; preview?: boolean }) {
  const [shop, setShop] = useState<Shop | null>(null)
  const [error, setError] = useState('')
  const [order, setOrder] = useState<ShopOrder>('name')
  const [direction, setDirection] = useState<Direction>('asc')
  const items = useMemo(() => (shop ? orderItems(shop.items, order, direction) : []), [shop, order, direction])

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
      {items.length > 1 && (
        <div className="mt-4 flex items-center gap-2">
          <select
            aria-label="Ordenar"
            value={order}
            onChange={(e) => {
              const next = SHOP_ORDERS.find((o) => o.value === e.target.value)!
              setOrder(next.value)
              setDirection(next.start) // each order starts its natural way (newest, most expensive, A→Z)
            }}
            className={SELECT_PILL}
            style={SELECT_CHEVRON}
          >
            {SHOP_ORDERS.map((o) => (
              <option key={o.value} value={o.value}>
                Ordenar: {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setDirection(direction === 'asc' ? 'desc' : 'asc')}
            aria-label={direction === 'asc' ? 'Crescente (toque para decrescente)' : 'Decrescente (toque para crescente)'}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-fill text-text"
          >
            <svg viewBox="0 0 24 24" className={`h-4 w-4 ${direction === 'desc' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      )}
      <ItemGrid items={items} />
      {/* The image or PDF follows the order on screen; a new order starts it over. */}
      {items.length > 0 && <SaveImages key={order + direction} shop={{ ...shop, items }} preview={preview} />}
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
          <Item item={item} forDrawing={forImage} />
        </li>
      ))}
    </ul>
  )
}

function Item({ item, forDrawing }: { item: PublicItem; forDrawing?: boolean }) {
  const details =
    item.kind === 'card'
      ? [item.number && `#${item.number}`, item.variant && item.variant !== 'normal' && variantLabel(item.variant), item.condition].filter(Boolean)
      : [item.kind_name, item.language === 'PT' ? 'Português' : 'Inglês'].filter(Boolean)
  const name = item.kind === 'card' ? item.name : displayProductName(item.name)
  return (
    <div>
      {item.kind === 'card' ? (
        <CardImage card={{ image_url: item.image_url ?? null, fallback_image_small: item.fallback_image_small ?? null, fallback_image_large: item.fallback_image_large ?? null }} alt={name} quality="low" forDrawing={forDrawing} />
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
 * The shop as one PNG (up to 12 items) or one PDF with a page per 12 items, made on the phone.
 * Two steps, because iPhones only open the share sheet right after a tap: "Gerar" draws the pages
 * (and shows them, to press and save), then "Compartilhar" sends the ready file.
 */
function SaveImages({ shop, preview }: { shop: Shop; preview?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [drawing, setDrawing] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [pictures, setPictures] = useState<Blob[]>([])
  const [message, setMessage] = useState('')
  const urls = useMemo(() => pictures.map((p) => URL.createObjectURL(p)), [pictures])
  const fileUrl = useMemo(() => file && URL.createObjectURL(file), [file])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
  useEffect(() => () => void (fileUrl && URL.revokeObjectURL(fileUrl)), [fileUrl])
  const pages = Array.from({ length: Math.ceil(shop.items.length / PER_IMAGE) }, (_, i) => shop.items.slice(i * PER_IMAGE, (i + 1) * PER_IMAGE))
  const pdf = pages.length > 1
  const canShare = !!file && !!navigator.canShare?.({ files: [file] })

  const draw = async () => {
    setDrawing(true)
    setMessage('')
    try {
      const { toBlob, toJpeg } = await import('html-to-image')
      // The image is always light, whatever the phone's theme, so it looks the same in every group.
      document.documentElement.dataset.theme = 'light'
      await new Promise((r) => setTimeout(r, 100)) // the copies below get drawn (a timer: hidden tabs pause animation frames)
      await photosLoaded(ref.current)
      const options = { pixelRatio: 3, imagePlaceholder: PLACEHOLDER, backgroundColor: getComputedStyle(document.body).backgroundColor }
      const nodes = [...(ref.current?.children ?? [])] as HTMLElement[]
      if (!pdf) {
        await toBlob(nodes[0], options) // Safari leaves the photos out of the first drawing
        const blob = await toBlob(nodes[0], options)
        if (!blob) throw new Error('sem imagem')
        setPictures([blob])
        setFile(new File([blob], 'lojinha.png', { type: 'image/png' }))
        return
      }
      const drawn = []
      for (const node of nodes) {
        await toJpeg(node, options) // same as above
        const jpeg = await fetch(await toJpeg(node, { ...options, quality: 0.9 })).then((r) => r.blob())
        const { width, height } = await createImageBitmap(jpeg)
        drawn.push({ blob: jpeg, width, height, jpeg: new Uint8Array(await jpeg.arrayBuffer()) })
      }
      setPictures(drawn.map((d) => d.blob))
      setFile(new File([jpegsToPdf(drawn) as BlobPart], 'lojinha.pdf', { type: 'application/pdf' }))
    } catch {
      setMessage('Não deu para gerar a imagem. Tente de novo.')
    } finally {
      applyTheme(readTheme(), false) // back to the viewer's theme
      setDrawing(false)
    }
  }

  const share = async () => {
    try {
      if (file) await navigator.share({ files: [file] })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setMessage(pdf ? 'Não deu para compartilhar. Use "Baixar PDF".' : 'Não deu para compartilhar. Toque e segure a imagem para salvar.')
    }
  }

  return (
    <div className="mt-10">
      {!file ? (
        <button type="button" onClick={draw} disabled={drawing} className={`w-full ${BTN_PRIMARY}`}>
          {drawing ? 'Gerando…' : pdf ? `Gerar PDF (${pages.length} páginas)` : 'Gerar imagem'}
        </button>
      ) : (
        <>
          {canShare ? (
            <button type="button" onClick={share} className={`w-full ${BTN_PRIMARY}`}>
              Compartilhar {pdf ? 'PDF' : 'imagem'}
            </button>
          ) : (
            <a href={fileUrl ?? undefined} download={file.name} className={`block w-full text-center ${BTN_PRIMARY}`}>
              Baixar {pdf ? 'PDF' : 'imagem'}
            </a>
          )}
          {!pdf && <p className="mt-2 text-center text-footnote text-muted">Ou toque e segure a imagem para salvar nas Fotos.</p>}
          <ul className="mt-3 space-y-3">
            {urls.map((u, i) => (
              <li key={u}>
                <img src={u} alt={pdf ? `Página ${i + 1} de ${urls.length} do PDF` : 'Imagem da lojinha'} className="w-full rounded-group" />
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

/** Waits for every photo of the pages (or 15 s): the drawing only has what already arrived. */
function photosLoaded(root: HTMLElement | null, timeout = 15_000) {
  const pending = [...(root?.querySelectorAll('img') ?? [])].filter((img) => !img.complete)
  const all = Promise.all(
    pending.map(
      (img) =>
        new Promise((done) => {
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true }) // a missing photo shows the grey card
        }),
    ),
  )
  return Promise.race([all, new Promise((done) => setTimeout(done, timeout))])
}

const PLACEHOLDER =
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="63" height="88"><rect width="63" height="88" rx="4" fill="#8e8e93" fill-opacity="0.25"/></svg>')
