import type { ReactNode } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'

/** Full-screen shell shared by the buy and sell forms. */
export function FormShell({
  title,
  onClose,
  onSubmit,
  canSave,
  saving,
  message,
  children,
}: {
  title: string
  onClose: () => void
  onSubmit: () => void
  canSave: boolean
  saving: boolean
  message: string
  children: ReactNode
}) {
  const ref = useDialogFocus<HTMLDivElement>()
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-40 overflow-y-auto bg-bg outline-none">
      <div className="mx-auto max-w-xl px-4 pt-4 pb-32">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 font-bold text-muted">
            Cancelar
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (canSave) onSubmit()
          }}
          className="space-y-5"
        >
          {children}
          <p aria-live="polite" className="min-h-5 text-sm">
            {message}
          </p>
          <div className="fixed inset-x-0 bottom-0 border-t border-border bg-surface p-3 pb-[env(safe-area-inset-bottom)]">
            <div className="mx-auto max-w-xl">
              <button
                type="submit"
                disabled={!canSave}
                className="w-full rounded-xl bg-accent px-5 py-3 font-bold text-on-accent disabled:opacity-50"
              >
                {saving ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">Data</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="rounded-xl border border-border bg-surface px-3 py-3 text-base outline-none focus:border-accent" />
    </label>
  )
}

export function PlaceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">Onde (opcional)</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Loja, feira, amigo…" className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-base outline-none focus:border-accent" />
    </label>
  )
}
