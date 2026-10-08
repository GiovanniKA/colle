import type { CardResult } from '../search/types'
import { availableVariants, type Variant } from '../search/versionChips'

/** One MYP offer kept by the favorite: price text and the seller's free "versão" text. */
export type MypOffer = { p: string; v: string }
/** title: the MYP page title ("Sylveon (040/131) | Pokémon | MYP Cards"), to find the card when
 * the app doesn't remember it (the iPhone home-screen app and Safari keep separate storage). */
export type MypCapture = { url: string; offers: MypOffer[]; title: string }

const TARGET_KEY = 'myp-target'

/**
 * Part of the "Salvar preço" favorite for MYP card pages: the offers of stores and certified
 * sellers, NM or better, English or Portuguese (the same filter as the Liga's stores), straight
 * from each row's data-resumo, or (the real page in 10/2026) from the rows of the "Lojistas e
 * Certificados" table: version, quality chip, language flag and price (the promo price when
 * there is one). Only the first page of offers, which is sorted by price, is loaded.
 * The app knows which card it is (see rememberMypTarget).
 */
export const MYP_BOOKMARK = `if(/mypcards\\.com/.test(location.host)){let o=[...document.querySelectorAll('[data-resumo]')].map(e=>{try{return JSON.parse(e.getAttribute('data-resumo'))}catch(x){return null}}).filter(r=>r&&/lojista|certificado/i.test(r.vendedor&&r.vendedor.tipo||'')&&/^(M|NM)$/.test(r.qualidade&&r.qualidade.sigla||'')&&/portugu|ingl/i.test(r.idioma&&r.idioma.nome||'')).map(r=>({p:String(r.preco),v:String(r.versao||'')}));if(!o.length){const t=(r,s)=>{const e=r.querySelector(s);return e?e.textContent.trim():''};o=[...document.querySelectorAll('#lista-anuncio-lojistas-certificados tr[data-key]')].map(r=>{const f=r.querySelector('.flag-icon'),m=r.querySelector('.estoque-lista-precoestoque .moeda');return{q:t(r,'.qualidade-texto'),i:f?f.title:'',v:t(r,'.estoque-lista-nomeenfoil'),p:m?[...m.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim():''}}).filter(r=>/^(M|NM)$/.test(r.q)&&/portugu|ingl/i.test(r.i)&&r.p).map(r=>({p:r.p,v:r.v}))}if(!o.length){alert('Nenhuma oferta de loja em NM nesta página da MYP.');return}location.href=APP+'#myp='+encodeURIComponent(JSON.stringify({url:location.href,offers:o,t:document.title}));return}`

export function readMypCapture(hash: string): MypCapture | null {
  const match = /^#myp=(.+)$/.exec(hash)
  if (!match) return null
  try {
    const data = JSON.parse(decodeURIComponent(match[1]))
    if (!Array.isArray(data?.offers)) return null
    return {
      url: String(data.url ?? ''),
      offers: data.offers.map((o: MypOffer) => ({ p: String(o.p), v: String(o.v ?? '') })),
      title: String(data.t ?? ''),
    }
  } catch {
    return null
  }
}

/** "Sylveon (040/131) | Pokémon | MYP Cards" → "Sylveon 040/131", a search the catalog understands. */
export function mypSearchText(title: string): string {
  return title.split(' | ')[0].replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
}

const cents = (text: string) => Math.round(Number(text.replace(/[^\d,]/g, '').replace(',', '.')) * 100)

function variantOf(versao: string, variants: Variant[]): Variant | null {
  const v = versao.trim()
  // 1st edition is its own price; with no 1st edition printing, the offer is left out.
  if (/1.? ?ed|1st|primeira/i.test(v)) return variants.includes('first_edition') ? 'first_edition' : null
  if (variants.length === 1) return variants[0]
  if (/reverse/i.test(v)) return variants.includes('reverse') ? 'reverse' : null
  if (/foil|holo/i.test(v)) return variants.includes('holo') ? 'holo' : null
  // No version written: the card's base printing (Normal, or Foil for holo-only rares).
  if (v === '') return variants.includes('normal') ? 'normal' : variants.includes('holo') ? 'holo' : null
  return null
}

/** Lowest offer per version this card has (cents). Free-text versions we can't place stay out. */
export function mypPrices(offers: MypOffer[], card: CardResult): Partial<Record<Variant, number>> {
  const variants = availableVariants(card)
  const best: Partial<Record<Variant, number>> = {}
  for (const offer of offers) {
    const variant = variantOf(offer.v, variants)
    const value = cents(offer.p)
    if (variant && value > 0 && !(value >= (best[variant] ?? Infinity))) best[variant] = value
  }
  return best
}

/** The card the owner went to look up on MYP (the favorite comes back without knowing it). */
export function rememberMypTarget(card: CardResult) {
  try {
    localStorage.setItem(TARGET_KEY, JSON.stringify(card))
  } catch {
    // Storage blocked: the favorite will ask to open MYP from the card again.
  }
}

export function forgetMypTarget() {
  try {
    localStorage.removeItem(TARGET_KEY)
  } catch {
    // nothing remembered
  }
}

export function readMypTarget(): CardResult | null {
  try {
    return JSON.parse(localStorage.getItem(TARGET_KEY) ?? 'null')
  } catch {
    return null
  }
}
