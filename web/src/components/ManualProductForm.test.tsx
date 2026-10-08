import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ManualProductForm } from './ManualProductForm'

const api = { manualCreate: vi.fn() }
vi.mock('../sealed/api', async (original) => ({ ...(await original<typeof import('../sealed/api')>()), productsApi: () => api }))

describe('ManualProductForm', () => {
  it('creates the product and opens it', async () => {
    const created = { id: -1, name: 'Kit Banca Pikachu' }
    api.manualCreate.mockResolvedValueOnce(created)
    const onCreated = vi.fn()
    render(<ManualProductForm accessKey="k" onClose={vi.fn()} onCreated={onCreated} />)
    const save = screen.getByRole('button', { name: 'Salvar' })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByPlaceholderText('Kit Banca Pikachu'), { target: { value: ' Kit Banca Pikachu ' } })
    fireEvent.change(screen.getByPlaceholderText('Opcional'), { target: { value: '2025' } })
    fireEvent.change(screen.getByLabelText('Valor que você acha que vale'), { target: { value: '99,90' } })
    fireEvent.click(save)
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created))
    expect(api.manualCreate).toHaveBeenCalledWith('k', 'Kit Banca Pikachu', 'Kit', 2025, 9990)
    expect(screen.getByText(/não entra na carteira/)).toBeInTheDocument()
  })

  it('shows the database message when saving fails', async () => {
    api.manualCreate.mockRejectedValueOnce(new Error('Ano inválido'))
    render(<ManualProductForm accessKey="k" onClose={vi.fn()} onCreated={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText('Kit Banca Pikachu'), { target: { value: 'Kit' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Ano inválido')).toBeInTheDocument()
  })
})
