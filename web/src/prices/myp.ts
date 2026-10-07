import type { CardResult } from '../search/types'
import { availableVariants, type Variant } from '../search/versionChips'

/** One MYP offer kept by the favorite: price text and the seller's free "versão" text. */
export type MypOffer = { p: string; v: string }
export type MypCapture = { url: string; offers: MypOffer[] }

const TARGET_KEY = 'myp-target'

/**
 * Part of the "Salvar preço" favorite for MYP card pages: the offers of stores and certified
 * sellers, NM or better, English or Portuguese (the same filter as the Liga's stores), straight
 * from each row's data-resumo. The app knows which card it is (see rememberMypTarget).
 */
export const MYP_BOOKMARK = `if(/mypcards\\.com/.test(location.host)){const o=[...document.querySelectorAll('[data-resumo]')].map(e=>{try{return JSON.parse(e.getAttribute('data-resumo'))}catch(x){return null}}).filter(r=>r&&/lojista|certificado/i.test(r.vendedor&&r.vendedor.tipo||'')&&/^(M|NM)$/.test(r.qualidade&&r.qualidade.sigla||'')&&/portugu|ingl/i.test(r.idioma&&r.idioma.nome||'')).map(r=>({p:String(r.preco),v:String(r.versao||'')}));if(!o.length){alert('Nenhuma oferta de loja em NM nesta página da MYP.');return}location.href=APP+'#myp='+encodeURIComponent(JSON.stringify({url:location.href,offers:o}));return}`

export function readMypCapture(hash: string): MypCapture | null {
  const match = /^#myp=(.+)$/.exec(hash)
  if (!match) return null
  try {
    const data = JSON.parse(decodeURIComponent(match[1]))
    if (!Array.isArray(data?.offers)) return null
    return { url: String(data.url ?? ''), offers: data.offers.map((o: MypOffer) => ({ p: String(o.p), v: String(o.v ?? '') })) }
  } catch {
    return null
  }
}

const cents = (text: string) => Math.round(Number(text.replace(/[^\d,]/g, '').replace(',', '.')) * 100)

function variantOf(versao: string, variants: Variant[]): Variant | null {
  if (variants.length === 1) return variants[0]
  const v = versao.trim()
  const guess: Variant | null = /reverse/i.test(v) ? 'reverse' : /foil|holo/i.test(v) ? 'holo' : v === '' ? 'normal' : null
  return guess && variants.includes(guess) ? guess : null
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
