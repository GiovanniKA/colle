import { useEffect, useRef } from 'react'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Keyboard focus for a dialog: moves focus into it when it opens, keeps Tab inside it,
 * and gives focus back to whatever opened it (e.g. the card tile) when it closes.
 * Focus never goes back to a text box: on iPhone that would pop the keyboard up again.
 * Put the returned ref on an element with tabIndex={-1}.
 */
export function useDialogFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const active = document.activeElement
    const opener = active instanceof HTMLElement && !active.matches('input, textarea, body') ? active : null
    const dialog = ref.current
    dialog?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) return
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!first) {
        event.preventDefault()
      } else if (!dialog.contains(active)) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return ref
}
