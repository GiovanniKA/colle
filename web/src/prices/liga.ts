import type { CardResult } from '../search/types'
import { MYP_BOOKMARK } from './myp'
import type { LigaCapture } from './types'

const LIGA = 'https://www.ligapokemon.com.br/'

/** Liga search for this card's name, to open in the owner's own browser. */
export function ligaSearchUrl(card: Pick<CardResult, 'name'>): string {
  return `${LIGA}?view=cards/search&card=${encodeURIComponent(card.name)}`
}

/**
 * Bookmarklet the owner saves as a favorite and taps on a Liga (or MYP, see myp.ts) card page. It reads the price
 * summary the page already has (`cards_editions`, the same numbers shown on screen as
 * "Preço Médio de Venda no Marketplace") and opens the app with it in the address (#liga=...).
 * It carries no key: the app saves it with the key stored on the device.
 */
export function ligaBookmarklet(appOrigin: string): string {
  const code = `(()=>{const APP=${JSON.stringify(appOrigin + '/')};${MYP_BOOKMARK}if(/view=prod/.test(location.search)&&typeof prod_avg!=='undefined'&&prod_avg){location.href=APP+'#ligaprod='+encodeURIComponent(JSON.stringify({url:location.href,p:prod_avg.p}));return}const l=typeof cards_editions!=='undefined'?cards_editions:window.cards_editions;if(!Array.isArray(l)||!l.length){alert('Abra a página de uma carta ou de um produto na Liga.');return}const ed=new URL(location.href).searchParams.get('ed');const e=l.find(x=>x.code===ed)||(l.length===1?l[0]:null);if(!e){alert('Esta carta aparece em várias expansões. Abra a página pela expansão certa.');return}const d={set_name:String(e.name),number:String(e.num),name:String(typeof document!=='undefined'?document.title:'').split(' | ')[0],url:location.href,prices:e.price||{}};location.href=APP+'#liga='+encodeURIComponent(JSON.stringify(d))})()`
  return `javascript:${code}`
}

/** Reads a capture from the app address (#liga=...), or null. */
export function readLigaCapture(hash: string): LigaCapture | null {
  const match = /^#liga=(.+)$/.exec(hash)
  if (!match) return null
  try {
    const data = JSON.parse(decodeURIComponent(match[1]))
    if (data?.set_name == null || data?.number == null || typeof data?.prices !== 'object' || data.prices === null) return null
    return {
      set_name: String(data.set_name),
      number: String(data.number),
      ...(data.name ? { name: String(data.name) } : {}),
      url: String(data.url ?? ''),
      prices: data.prices,
    }
  } catch {
    return null
  }
}
