import type { ReactNode } from 'react'
import { useDialogFocus } from '../lib/useDialogFocus'

/** One field as a settings-style row: name on the left, value on the right. */
export const FIELD_ROW = 'flex min-h-12 items-center justify-between gap-4 rounded-xl bg-surface px-4 py-2'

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
        <div className="mb-4 grid grid-cols-[1fr_auto_1fr] items-center">
          <button type="button" onClick={onClose} className="-ml-2 justify-self-start rounded-lg px-2 py-2 text-[17px] text-accent">
            Cancelar
          </button>
          <h2 className="text-[17px] font-semibold">{title}</h2>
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
          <div className="fixed inset-x-0 bottom-0 border-t border-border bg-bg/85 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
            <div className="mx-auto max-w-xl">
              <button
                type="submit"
                disabled={!canSave}
                className="w-full rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent disabled:opacity-50"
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
    <label className={FIELD_ROW}>
      <span>Data</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="bg-transparent text-right text-base text-accent outline-none" />
    </label>
  )
}

export function PlaceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className={FIELD_ROW}>
      <span className="shrink-0">Onde</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Loja, feira, amigo (opcional)" className="min-w-0 flex-1 bg-transparent text-right text-base outline-none placeholder:text-off" />
    </label>
  )
}
