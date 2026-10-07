import { useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { productsApi, readProductTarget } from '../sealed/api'

type Props = { capture: { url: string; cents: number }; accessKey: string | null; onSaved: () => void; onDone: () => void }

/** The "Salvar preço" favorite came back from a Liga product page: confirm which product it is. */
export function LigaProductBanner({ capture, accessKey, onSaved, onDone }: Props) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const target = readProductTarget()
  const language = target?.language === 'PT' ? 'português' : 'inglês'

  const save = async () => {
    if (!target || !accessKey) return
    setStatus('saving')
    try {
      await productsApi().captureLiga(accessKey, target.product.id, target.language, capture.cents, capture.url)
      setStatus('saved')
      onSaved()
    } catch {
      setStatus('error')
    }
  }

  return (
    <section aria-labelledby="ligaprod-title" className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-xl px-3">
      <div className="rounded-2xl bg-surface p-4 shadow-2xl shadow-black/30">
        <h2 id="ligaprod-title" className="text-[17px] font-semibold">
          {target ? `Preço da Liga para ${target.product.name}?` : 'Preço da Liga'}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {!target
            ? 'Abra o produto no app e toque em "Ver na Liga" antes de usar o favorito, para o app saber qual é.'
            : !accessKey
              ? 'Entre com sua chave na aba Coleção para salvar.'
              : `Menor preço em ${language}: ${formatBRL(capture.cents)}. Confira se a página da Liga é deste produto, neste idioma.`}
        </p>
        <p aria-live="polite" className="mt-2 text-sm">
          {status === 'saved' && <span className="font-semibold text-ok">Preço da Liga salvo</span>}
          {status === 'error' && 'Não deu para salvar. Tente de novo.'}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onDone} className="rounded-xl px-4 py-2 font-semibold text-accent">
            {status === 'saved' ? 'Fechar' : 'Cancelar'}
          </button>
          {status !== 'saved' && (
            <button type="button" onClick={save} disabled={!target || !accessKey || status === 'saving'} className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50">
              {status === 'saving' ? 'Salvando…' : 'Salvar'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
