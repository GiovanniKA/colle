import type { ReactNode } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'

/** One field as a settings-style row: name on the left, value on the right. */
export const FIELD_ROW = 'flex min-h-12 items-center justify-between gap-4 px-4 py-2 focus-within:bg-fill'

/** Fields grouped in one rounded list with hairlines between them (iOS Settings). */
export function FieldGroup({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border overflow-hidden rounded-group bg-surface">{children}</div>
}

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
      <div className="mx-auto max-w-xl px-4 pt-2 pb-16">
        <div className="mb-4 grid grid-cols-[1fr_auto_1fr] items-center pt-[env(safe-area-inset-top)]">
          <button type="button" onClick={onClose} className="-ml-2 min-h-11 justify-self-start px-2 text-body text-accent">
            Cancelar
          </button>
          <h2 className="text-body font-semibold">{title}</h2>
          <button
            type="submit"
            form="movement-form"
            disabled={!canSave}
            className="-mr-2 min-h-11 justify-self-end px-2 text-body font-semibold text-accent disabled:text-off"
          >
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
        <form
          id="movement-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSave) onSubmit()
          }}
          className="space-y-5"
        >
          {children}
          <p aria-live="polite" className="min-h-5 text-footnote">
            {message}
          </p>
        </form>
      </div>
    </div>
  )
}

export function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className={FIELD_ROW}>
      <span>Data</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="rounded-control-inner bg-fill px-2.5 py-1 text-right text-callout text-text outline-none" />
    </label>
  )
}

export function PlaceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className={FIELD_ROW}>
      <span className="shrink-0">Onde</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Loja, feira, amigo (opcional)" className="min-w-0 flex-1 bg-transparent text-right text-callout outline-none placeholder:text-muted" />
    </label>
  )
}
