import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ProductItem } from '../sealed/api'
import type { Product } from '../sealed/products'
import { ProductPage } from './ProductPage'

const api = { ligaLatest: vi.fn(async (): Promise<unknown[]> => []), ligaHistory: vi.fn(async (): Promise<unknown[]> => []), movements: vi.fn(async () => []), sell: vi.fn(), add: vi.fn() }
vi.mock('../sealed/api', async (original) => ({ ...(await original<typeof import('../sealed/api')>()), productsApi: () => api }))

const product = { id: 1, name: '151 Elite Trainer Box', kind: 'ETB', set_name: '151', released_on: '2023-09-22', image_url: null, url: null, price_usd: 100, price_cents: 50000, fx_date: '2026-10-06' } as Product
const owned = [{ id: 'i1', product_id: 1, language: 'EN', quantity: 1, cost_cents: 0, cost_quantity: 0, product, liga: null }] as ProductItem[]

describe('ProductPage', () => {
  it('never keeps "Vendi" once there is nothing left to sell', () => {
    const props = { product, accessKey: 'k', onChanged: vi.fn(), onBack: vi.fn() }
    const { rerender } = render(<ProductPage {...props} owned={owned} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Vendi' }))
    expect(screen.getByRole('button', { name: 'Registrar venda' })).toBeInTheDocument()
    rerender(<ProductPage {...props} owned={[]} />) // sold everything
    expect(screen.queryByRole('button', { name: 'Registrar venda' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Adicionar em inglês' })).toBeInTheDocument()
  })

  it('draws the Liga price history of the chosen language', async () => {
    api.ligaLatest.mockResolvedValueOnce([{ language: 'EN', price_cents: 45000, collected_at: '2026-10-14T10:00:00Z', url: null }])
    api.ligaHistory.mockResolvedValueOnce([
      { language: 'EN', price_cents: 50000, collected_at: '2026-10-07T10:00:00Z' },
      { language: 'PT', price_cents: 30000, collected_at: '2026-10-07T10:00:00Z' },
      { language: 'EN', price_cents: 45000, collected_at: '2026-10-14T10:00:00Z' },
    ])
    render(<ProductPage product={product} accessKey="k" owned={owned} onChanged={vi.fn()} onBack={vi.fn()} />)
    expect(await screen.findByText(/−R\$\s50,00 \(−10%\)/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Histórico de preço/ })).toBeInTheDocument()
  })

  it('shows the typed value of a product registered by hand, outside the wallet', () => {
    const manual = { ...product, id: -1, name: 'Kit Banca Pikachu', kind: 'Kit', set_name: 'Cadastrados à mão', released_on: '2025-01-01', price_cents: null, price_usd: null, manual: true, typed_price_cents: 9990 } as Product
    render(<ProductPage product={manual} accessKey="k" owned={[]} onChanged={vi.fn()} onBack={vi.fn()} />)
    expect(screen.getByText(/Não entra na carteira até ligar à Liga/)).toBeInTheDocument()
    expect(screen.getByText(/Cadastrado à mão, 2025/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Escolher na Liga' })).toBeInTheDocument()
  })

  it('"Troquei" opens the trade form with this product in the chosen language', () => {
    const onTrade = vi.fn()
    render(<ProductPage product={product} accessKey="k" owned={owned} onChanged={vi.fn()} onBack={vi.fn()} onTrade={onTrade} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Troquei' }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar troca' }))
    expect(onTrade).toHaveBeenCalledWith('EN')
  })
})
