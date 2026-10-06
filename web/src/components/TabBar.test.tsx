import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TabBar } from './TabBar'

describe('TabBar', () => {
  it('shows the three tabs and reports changes', () => {
    const onChange = vi.fn()
    render(<TabBar tab="search" onChange={onChange} collectionCount={3} />)
    expect(screen.getByText('Buscar')).toBeInTheDocument()
    expect(screen.getByText('Coleção')).toBeInTheDocument()
    expect(screen.getByText('Carteira')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Carteira'))
    expect(onChange).toHaveBeenCalledWith('wallet')
  })
})
