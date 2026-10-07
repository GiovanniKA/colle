import { useState } from 'react'
import { formatBRL } from '../prices/valuation'
import { BottomPrompt } from './ui'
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
    <BottomPrompt title={target ? `Preço da Liga para ${target.product.name}?` : 'Preço da Liga'} onClose={onDone} closeLabel={status === 'saved' ? 'Fechar' : 'Cancelar'} action={status === 'saved' ? undefined : { label: status === 'saving' ? 'Salvando…' : 'Salvar', onClick: save, disabled: !target || !accessKey || status === 'saving' }}>
        <p>
          {!target
            ? 'Abra o produto no app e toque em "Abrir na Liga" antes de usar o favorito, para o app saber qual é.'
            : !accessKey
              ? 'Entre com sua chave na aba Coleção para salvar.'
              : `Menor preço em ${language}: ${formatBRL(capture.cents)}. Confira se a página da Liga é deste produto, neste idioma.`}
        </p>
        <p aria-live="polite" className="mt-2">
          {status === 'saved' && <span className="font-semibold text-ok">Preço da Liga salvo</span>}
          {status === 'error' && 'Não deu para salvar. Tente de novo.'}
        </p>
    </BottomPrompt>
  )
}
