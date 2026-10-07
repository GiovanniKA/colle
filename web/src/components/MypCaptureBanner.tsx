import { useState } from 'react'
import { pricesApi } from '../prices/api'
import { mypPrices, readMypTarget, type MypCapture } from '../prices/myp'
import { formatBRL } from '../prices/valuation'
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
    <section aria-labelledby="myp-title" className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-xl px-3">
      <div className="rounded-2xl bg-surface p-4 shadow-2xl shadow-black/30">
        <h2 id="myp-title" className="text-[17px] font-semibold">
          {card ? `Preço da MYP para ${card.name}?` : 'Preço da MYP'}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {!card
            ? 'Abra a carta no app e toque em "Ver na MYP" antes de usar o favorito, para o app saber qual carta é.'
            : !accessKey
              ? 'Entre com sua chave na aba Coleção para salvar.'
              : `${card.set_name}, ${card.local_id}. Menor oferta de loja em NM, inglês ou português.`}
        </p>
        {card && (
          <ul className="mt-2">
            {entries.length ? (
              entries.map(([variant, cents]) => (
                <li key={variant} className="flex justify-between border-b border-border py-1.5 text-sm last:border-0">
                  <span>{variantLabel(variant)}</span>
                  <span className="font-semibold">{formatBRL(cents)}</span>
                </li>
              ))
            ) : (
              <li className="text-sm text-muted">Nenhuma oferta das versões que esta carta tem.</li>
            )}
          </ul>
        )}
        <p aria-live="polite" className="mt-2 text-sm">
          {status === 'saved' && <span className="font-semibold text-ok">Preço da MYP salvo</span>}
          {status === 'error' && 'Não deu para salvar. Tente de novo.'}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onDone} className="rounded-xl px-4 py-2 font-semibold text-accent">
            {status === 'saved' ? 'Fechar' : 'Cancelar'}
          </button>
          {status !== 'saved' && (
            <button
              type="button"
              onClick={save}
              disabled={!card || !accessKey || entries.length === 0 || status === 'saving'}
              className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50"
            >
              {status === 'saving' ? 'Salvando…' : 'Salvar'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
