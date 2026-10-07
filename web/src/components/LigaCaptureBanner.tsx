import { useState } from 'react'
import type { CaptureResult } from '../prices/api'
import type { LigaCapture } from '../prices/types'
import { formatBRL } from '../prices/valuation'
import type { CollectionState } from '../collection/useCollection'
import { BottomPrompt } from './ui'

type Props = {
  capture: LigaCapture
  collectionStatus: CollectionState['status']
  onSave: (capture: LigaCapture) => Promise<CaptureResult>
  onDone: () => void
}

const VARIANT_BY_EXTRA: Record<string, string> = { '0': 'Normal', '2': 'Foil', '3': 'Reverse' }

type Status = { kind: 'idle' | 'saving' } | { kind: 'saved' | 'error'; text: string }

/** Shown when the app is opened by the "Salvar preço" favorite from a Liga page. */
export function LigaCaptureBanner({ capture, collectionStatus, onSave, onDone }: Props) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const lines = Object.entries(capture.prices)
    .filter(([extra, price]) => VARIANT_BY_EXTRA[extra] && Number(price.p) > 0)
    .map(([extra, price]) => `${VARIANT_BY_EXTRA[extra]}: menor preço ${formatBRL(Math.round(Number(price.p) * 100))}`)

  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const result = await onSave(capture)
      setStatus(
        result.saved > 0
          ? { kind: 'saved', text: `Preço salvo para ${result.name}` }
          : { kind: 'error', text: `${result.name}: nenhum preço das versões que esta carta tem.` },
      )
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Não deu para salvar.' })
    }
  }

  const hint =
    collectionStatus === 'locked'
      ? 'Entre com sua chave na aba Coleção para salvar.'
      : collectionStatus === 'loading'
        ? 'Carregando sua coleção…'
        : collectionStatus === 'error'
          ? 'Não deu para carregar a coleção. Tente de novo na aba Coleção.'
          : null

  return (
    <BottomPrompt
      title={`Preço da Liga: ${capture.name || `${capture.set_name} ${capture.number}`}`}
      onClose={onDone}
      closeLabel={status.kind === 'saved' ? 'Fechar' : 'Cancelar'}
      action={
        status.kind === 'saved'
          ? undefined
          : { label: status.kind === 'saving' ? 'Salvando…' : 'Salvar', onClick: save, disabled: collectionStatus !== 'ready' || status.kind === 'saving' || lines.length === 0 }
      }
    >
      <p>
        {capture.set_name} {capture.number}
      </p>
      <ul className="mt-1">{lines.length ? lines.map((line) => <li key={line}>{line}</li>) : <li>Nenhum preço nesta página.</li>}</ul>
      <p aria-live="polite" className="mt-2">
        {status.kind === 'saved' || status.kind === 'error' ? <span className={status.kind === 'saved' ? 'font-semibold text-ok' : 'text-text'}>{status.text}</span> : hint}
      </p>
    </BottomPrompt>
  )
}
