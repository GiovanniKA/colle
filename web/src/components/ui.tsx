import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

/** The three button looks of the app (iOS-like pills): one main action per screen. */
export const BTN_PRIMARY = 'rounded-full bg-accent px-5 py-3 font-semibold text-on-accent active:scale-[0.97] disabled:opacity-50'
export const BTN_SECONDARY = 'rounded-full bg-fill px-5 py-3 font-semibold text-accent active:scale-[0.97]'
export const BTN_TEXT = 'min-h-11 px-1 font-semibold text-accent'

/** A list row with a hairline under it (none after the last one). */
export const ROW = 'flex items-center gap-3 border-b border-border py-3 last:border-0'

/** Section title inside a screen ("Na sua coleção", "Histórico"...). */
export const SECTION_TITLE = 'font-display text-title2 font-bold'

type SegmentedProps<T extends string> = {
  label: string
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
}

/** iOS segmented control: one choice among a few, arrow keys move between them. */
export function Segmented<T extends string>({ label, options, value, onChange, size = 'md' }: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const move = (event: KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid rounded-control bg-fill p-0.5"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option, index) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            className={`rounded-control-inner ${size === 'sm' ? 'min-h-8 text-footnote' : 'min-h-9 text-footnote'} ${checked ? 'bg-segment font-semibold shadow-sm' : 'font-medium text-text'}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

type StepperProps = {
  value: number
  onChange: (value: number) => void
  /** Below this the "−" turns into "Remover" (when min is 0) or stops. */
  min?: number
  max?: number
  /** What is counted, for screen readers ("Charmander"). */
  name?: string
  disabled?: boolean
}

/** iOS stepper: number, then a split pill with − and +. */
export function Stepper({ value, onChange, min = 1, max = 9999, name, disabled }: StepperProps) {
  const button = 'grid h-9 w-11 place-items-center text-title3 font-medium disabled:text-off'
  const removes = min === 0 && value === 1
  return (
    <div role="group" aria-label={name ? `Quantidade de ${name}` : 'Quantidade'} className="flex items-center gap-3">
      <span className="min-w-6 text-right font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <span className="inline-flex items-center rounded-control bg-fill">
        <button type="button" className={button} onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label={removes ? 'Remover' : 'Diminuir'}>
          {removes ? (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            </svg>
          ) : (
            '−'
          )}
        </button>
        <span className="h-4 w-px bg-border" aria-hidden="true" />
        <button type="button" className={button} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Aumentar">
          +
        </button>
      </span>
    </div>
  )
}

type SearchFieldProps = {
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Called on the keyboard's "buscar" key; without it the field filters as you type. */
  onSubmit?: () => void
}

/** iOS search field: magnifier inside, no border, the keyboard's search key searches. */
export function SearchField({ value, onChange, placeholder, onSubmit }: SearchFieldProps) {
  return (
    // Not a <form>: it also lives inside the movement forms, and forms can't nest.
    <div role="search" className="relative">
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 h-[18px] w-[18px] -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden="true">
        <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />
      </svg>
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          event.currentTarget.blur() // closes the phone keyboard
          onSubmit?.()
        }}
        className="w-full rounded-control bg-fill py-2.5 pr-3 pl-10 text-body text-text outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
      />
    </div>
  )
}

/** Disclosure arrow for <details>: points right, turns down when open (needs `group` on <details>). */
export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

type BottomPromptProps = {
  title: string
  children: ReactNode
  /** Main action; hidden once done. */
  action?: { label: string; onClick: () => void; disabled?: boolean }
  onClose: () => void
  closeLabel: string
}

/** A question that slides in above the tab bar (the favorite's "Salvar preço" results). Takes the focus. */
export function BottomPrompt({ title, children, action, onClose, closeLabel }: BottomPromptProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => titleRef.current?.focus(), [])
  return (
    <section role="alertdialog" aria-labelledby="prompt-title" className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl px-3">
      <div className="animate-[slide-up_220ms_ease-out] rounded-card bg-surface p-4 shadow-2xl shadow-black/40">
        <h2 id="prompt-title" ref={titleRef} tabIndex={-1} className="text-body font-semibold outline-none">
          {title}
        </h2>
        <div className="mt-1 text-subhead text-muted">{children}</div>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-11 rounded-full px-4 font-semibold text-accent">
            {closeLabel}
          </button>
          {action && (
            <button type="button" onClick={action.onClick} disabled={action.disabled} className={`min-h-11 ${BTN_PRIMARY} py-0`}>
              {action.label}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
