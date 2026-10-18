import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

/** The three button looks of the app (iOS-like pills): one main action per screen. */
export const BTN_PRIMARY = 'rounded-full bg-accent px-5 py-3 font-semibold text-on-accent active:scale-[0.97] disabled:opacity-50'
export const BTN_SECONDARY = 'rounded-full bg-fill px-5 py-3 font-semibold text-accent active:scale-[0.97]'
export const BTN_TEXT = 'min-h-11 px-1 font-semibold text-accent'

/** A list row with a hairline under it (none after the last one). */
export const ROW = 'flex items-center gap-3 border-b border-border py-3 last:border-0'

/** Page side margins: grow with the window (16 / 24 / 40 px). BLEED undoes them for edge-to-edge rows. */
export const GUTTER = 'px-4 sm:px-6 lg:px-10'
export const BLEED = '-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10'

/** Card grids: as many columns as fit the window, each card at least 6.25 rem (8.5 rem on wider screens). */
export const CARD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-x-3 gap-y-4 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]'

/** Section title inside a screen ("Na sua coleção", "Histórico"...). */
/** Pill-shaped <select> of the filter rows (with SELECT_CHEVRON as its style). */
export const SELECT_PILL =
  'field-sizing-content max-w-full shrink-0 appearance-none truncate rounded-full bg-fill py-1.5 pr-8 pl-3.5 text-subhead bg-[length:12px] bg-[right_12px_center] bg-no-repeat'
export const SELECT_CHEVRON = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='3'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
}
/** Chosen filter: tinted gold. */
export const SELECT_ON = ' !bg-accent/15 font-semibold text-accent'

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

/** iOS switch: on/off, gold when on (the accent marks what is selected). */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors motion-reduce:transition-none ${checked ? 'bg-accent' : 'bg-fill'}`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 left-0.5 h-[27px] w-[27px] rounded-full bg-elevated shadow-sm transition-transform motion-reduce:transition-none ${checked ? 'translate-x-5' : ''}`}
      />
    </button>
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

type ProductPhotoProps = { src: string | null; alt?: string; className?: string; lazy?: boolean }

/** A sealed product's photo, never cut out: on a light plate the photo's white backdrop multiplies
 * into, so white boxes and blisters keep their edges in both themes. Size and radius via className. */
export function ProductPhoto({ src, alt = '', className = '', lazy = false }: ProductPhotoProps) {
  if (!src) return <div className={`flex items-center justify-center bg-placeholder text-footnote text-muted ${className}`}>{alt && 'Sem foto'}</div>
  return (
    <div className={`isolate flex items-center justify-center overflow-hidden bg-plate ${className}`}>
      <img src={src} alt={alt} loading={lazy ? 'lazy' : undefined} decoding="async" className="max-h-full max-w-full object-contain mix-blend-multiply" />
    </div>
  )
}
