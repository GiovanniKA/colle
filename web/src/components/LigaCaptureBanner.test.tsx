import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LigaCaptureBanner } from './LigaCaptureBanner'

const capture = { set_name: '151', number: '001', url: 'u', prices: { '0': { p: '2.40' }, '3': { p: '7.00' }, '47': { p: '24.65' } } }

describe('LigaCaptureBanner', () => {
  it('lists the known versions and saves', async () => {
    const onSave = vi.fn().mockResolvedValue({ card_id: 'x', name: 'Bulbasaur', saved: 6, skipped: [] })
    render(<LigaCaptureBanner capture={capture} collectionStatus="ready" onSave={onSave} onDone={vi.fn()} />)
    expect(screen.getByText(/Normal: menor preço R\$\s2,40/)).toBeInTheDocument()
    expect(screen.queryByText(/24,65/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.getByText('Preço salvo para Bulbasaur')).toBeInTheDocument())
  })

  it('warns when nothing matched the versions of the card', async () => {
    const onSave = vi.fn().mockResolvedValue({ card_id: 'x', name: 'Charizard ex', saved: 0, skipped: ['0'] })
    render(<LigaCaptureBanner capture={capture} collectionStatus="ready" onSave={onSave} onDone={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.getByText(/nenhum preço das versões/)).toBeInTheDocument())
  })

  it('shows the server message when the card is not found', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Não achei a carta 151 #001 no catálogo'))
    render(<LigaCaptureBanner capture={capture} collectionStatus="ready" onSave={onSave} onDone={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.getByText(/Não achei a carta/)).toBeInTheDocument())
  })

  it('explains why it cannot save yet', () => {
    const { rerender } = render(<LigaCaptureBanner capture={capture} collectionStatus="locked" onSave={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByText(/Entre com sua chave/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    rerender(<LigaCaptureBanner capture={capture} collectionStatus="loading" onSave={vi.fn()} onDone={vi.fn()} />)
    expect(screen.getByText(/Carregando/)).toBeInTheDocument()
  })
})
