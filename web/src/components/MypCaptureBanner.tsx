import { useState } from 'react'
import { pricesApi } from '../prices/api'
import { mypPrices, readMypTarget, type MypCapture } from '../prices/myp'
import { formatBRL } from '../prices/valuation'
import { BottomPrompt } from './ui'
import { variantLabel, type Variant } from '../search/versionChips'

type Props = { capture: MypCapture; accessKey: string | null; onSaved: (cardId: string) => void; onDone: () => void }

/** Shown when the "Salvar preço" favorite comes back from a MYP card page: the owner confirms the card. */
export function MypCaptureBanner({ capture, accessKey, onSaved, onDone }: Props) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const card = readMypTarget()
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
        <p>
          {!card
            ? 'Abra a carta no app e toque em "Abrir na MYP" antes de usar o favorito, para o app saber qual carta é.'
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
