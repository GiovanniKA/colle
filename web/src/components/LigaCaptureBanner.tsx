import { useState } from 'react'
import type { CaptureResult } from '../prices/api'
import type { LigaCapture } from '../prices/types'
import { formatBRL } from '../prices/valuation'
import type { CollectionState } from '../collection/useCollection'

type Props = {
  capture: LigaCapture
  collectionStatus: CollectionState['status']
  onSave: (capture: LigaCapture) => Promise<CaptureResult>
  onDone: () => void
}

const VARIANT_BY_EXTRA: Record<string, string> = { '0': 'Sem marcação', '2': 'Foil', '3': 'Reverse' }

type Status = { kind: 'idle' | 'saving' } | { kind: 'saved' | 'error'; text: string }

/** Shown when the app is opened by the "Salvar preço" favorite from a Liga page. */
export function LigaCaptureBanner({ capture, collectionStatus, onSave, onDone }: Props) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const lines = Object.entries(capture.prices)
    .filter(([extra, price]) => VARIANT_BY_EXTRA[extra] && Number(price.p) > 0)
    .map(([extra, price]) => `${VARIANT_BY_EXTRA[extra]}: a partir de ${formatBRL(Math.round(Number(price.p) * 100))}`)

  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const result = await onSave(capture)
      setStatus(
        result.saved > 0
          ? { kind: 'saved', text: `${result.name}: ${result.saved} preços salvos ✓` }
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

  // At the bottom, above the tab bar, so it never covers the key form at the top.
  return (
    <section aria-labelledby="liga-title" className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-xl px-3">
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-2xl shadow-black/30">
        <h2 id="liga-title" className="font-display text-lg font-bold">
          Preços da Liga · {capture.set_name} #{capture.number}
        </h2>
        <ul className="mt-1 text-sm text-muted">
          {lines.length ? lines.map((line) => <li key={line}>{line}</li>) : <li>Nenhum preço nesta página.</li>}
        </ul>
        <p aria-live="polite" className="mt-2 text-sm">
          {status.kind === 'saved' || status.kind === 'error' ? (
            <span className={status.kind === 'saved' ? 'font-bold text-ok' : ''}>{status.text}</span>
          ) : (
            hint
          )}
        </p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onDone} className="rounded-xl border border-border px-4 py-2 font-bold">
            {status.kind === 'saved' ? 'Fechar' : 'Cancelar'}
          </button>
          {status.kind !== 'saved' && (
            <button
              type="button"
              onClick={save}
              disabled={collectionStatus !== 'ready' || status.kind === 'saving' || lines.length === 0}
              className="rounded-xl bg-accent px-4 py-2 font-bold text-on-accent disabled:opacity-50"
            >
              {status.kind === 'saving' ? 'Salvando…' : 'Salvar preços'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
