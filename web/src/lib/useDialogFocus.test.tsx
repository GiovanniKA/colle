import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { useDialogFocus } from './useDialogFocus'

function Dialog({ onClose }: { onClose: () => void }) {
  const ref = useDialogFocus<HTMLDivElement>()
  return (
    <div ref={ref} tabIndex={-1} role="dialog">
      <button type="button">Primeiro</button>
      <button type="button" onClick={onClose}>
        Fechar
      </button>
    </div>
  )
}

function Page() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <input aria-label="Busca" onKeyDown={(event) => event.key === 'Enter' && setOpen(true)} />
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open && <Dialog onClose={() => setOpen(false)} />}
    </>
  )
}

describe('useDialogFocus', () => {
  it('moves focus into the dialog and back to the opener on close', () => {
    render(<Page />)
    const opener = screen.getByText('Abrir')
    opener.focus()
    fireEvent.click(opener)
    expect(screen.getByRole('dialog')).toHaveFocus()
    fireEvent.click(screen.getByText('Fechar'))
    expect(opener).toHaveFocus()
  })

  it('keeps Tab inside the dialog', () => {
    render(<Page />)
    fireEvent.click(screen.getByText('Abrir'))
    screen.getByText('Fechar').focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(screen.getByText('Primeiro')).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(screen.getByText('Fechar')).toHaveFocus()
  })

  it('does not focus a text box again when closing (iPhone keyboard)', () => {
    render(<Page />)
    const input = screen.getByLabelText('Busca')
    input.focus()
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.click(screen.getByText('Fechar'))
    expect(input).not.toHaveFocus()
  })

  it('brings Tab back into the dialog if focus escaped', () => {
    render(<Page />)
    fireEvent.click(screen.getByText('Abrir'))
    screen.getByLabelText('Busca').focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(screen.getByText('Primeiro')).toHaveFocus()
  })
})
