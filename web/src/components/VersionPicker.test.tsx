import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeCard } from '../search/testCards'
import { VersionPicker } from './VersionPicker'

describe('VersionPicker', () => {
  it('offers the versions of the card and, apart, the other special ones', () => {
    const onChange = vi.fn()
    render(<VersionPicker card={makeCard({ has_normal: true, liga_extras: ['master_ball'] })} value="normal" onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'Master Ball' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Outra versão especial'), { target: { value: 'misprint' } })
    expect(onChange).toHaveBeenCalledWith('misprint')
  })

  it('a version picked from the others stays visible as the chosen one', () => {
    render(<VersionPicker card={makeCard()} value="misprint" onChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: 'Misprint' })).toHaveAttribute('aria-checked', 'true')
  })
})
