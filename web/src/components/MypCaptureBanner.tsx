import { useEffect, useState } from 'react'
import { pricesApi } from '../prices/api'
import { mypPrices, mypSearchText, readMypTarget, type MypCapture } from '../prices/myp'
import { parseQuery } from '../search/parseQuery'
import { searchCards } from '../search/searchCards'
import type { CardResult } from '../search/types'
import { formatBRL } from '../prices/valuation'
import { BottomPrompt } from './ui'
import { variantLabel, type Variant } from '../search/versionChips'

type Props = {
  capture: MypCapture
  accessKey: string | null
  onSaved: (cardId: string) => void
  onDone: () => void
  search?: (text: string) => Promise<CardResult[]>
}

async function searchByTitle(text: string): Promise<CardResult[]> {
  const q = parseQuery(text)
  return 'error' in q ? [] : (await searchCards(q)).cards
}

/** Shown when the "Salvar preço" favorite comes back from a MYP card page: the owner confirms the card. */
export function MypCaptureBanner({ capture, accessKey, onSaved, onDone, search = searchByTitle }: Props) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  // The remembered card counts only if the page is about it (an old "Abrir na MYP" can be left over).
  const [card, setCard] = useState<CardResult | null>(() => {
    const remembered = readMypTarget()
    const q = capture.title ? parseQuery(mypSearchText(capture.title)) : null
    if (!remembered || !q || 'error' in q || !q.numberKey) return remembered
    return remembered.number_key === q.numberKey ? remembered : null
  })
  // No remembered card (e.g. favorite used in Safari, app opened from the home screen): look it up by the page title.
  const [options, setOptions] = useState<CardResult[] | null>(null)
  useEffect(() => {
    if (card || !capture.title) return
    let live = true
    search(mypSearchText(capture.title))
      .then((found) => {
        if (!live) return
        if (found.length === 1) setCard(found[0])
        else setOptions(found)
      })
      .catch(() => live && setOptions([]))
    return () => {
      live = false
    }
  }, [card, capture.title, search])
  const prices = card ? mypPrices(capture.offers, card) : {}
  const entries = Object.entries(prices) as [Variant, number][]

  const save = async () => {
    if (!card || !accessKey) return
    setStatus('saving')
    try {
      await pricesApi().captureMyp(accessKey, card.id, capture.url, prices)
      setStatus('saved')
      onSaved(card.id)
    } catch {
      setStatus('error')
    }
  }

  return (
    <BottomPrompt title={card ? `Preço da MYP para ${card.name}?` : 'Preço da MYP'} onClose={onDone} closeLabel={status === 'saved' ? 'Fechar' : 'Cancelar'} action={
        status === 'saved' ? undefined : { label: status === 'saving' ? 'Salvando…' : 'Salvar', onClick: save, disabled: !card || !accessKey || entries.length === 0 || status === 'saving' }
      }
    >
        {!card && options && options.length > 1 && (
          <>
            <p>Qual destas é a carta?</p>
            <ul className="mt-2 max-h-48 overflow-y-auto">
              {options.slice(0, 20).map((option) => (
                <li key={option.id} className="border-b border-border last:border-0">
                  <button type="button" onClick={() => setCard(option)} className="min-h-11 w-full text-left text-text">
                    {option.name} · {option.set_name}, {option.local_id}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p>
          {!card
            ? options === null && capture.title
              ? 'Procurando a carta…'
              : options && options.length > 1
                ? ''
                : 'Não achei esta carta. Abra a carta no app e toque em "Abrir na MYP" antes de usar o favorito.'
            : !accessKey
              ? 'Entre com sua chave na aba Coleção para salvar.'
              : `${card.set_name}, ${card.local_id}. Menor oferta de loja em NM, inglês ou português.`}
        </p>
        {card && (
          <ul className="mt-2">
            {entries.length ? (
              entries.map(([variant, cents]) => (
                <li key={variant} className="flex justify-between border-b border-border py-1.5 text-text last:border-0">
                  <span>{entries.length > 1 ? variantLabel(variant) : 'Menor preço'}</span>
                  <span className="font-semibold">{formatBRL(cents)}</span>
                </li>
              ))
            ) : (
              <li>Nenhuma oferta das versões que esta carta tem.</li>
            )}
          </ul>
        )}
        <p aria-live="polite" className="mt-2">
          {status === 'saved' && <span className="font-semibold text-ok">Preço da MYP salvo</span>}
          {status === 'error' && 'Não deu para salvar. Tente de novo.'}
        </p>
    </BottomPrompt>
  )
}
