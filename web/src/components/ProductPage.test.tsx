import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ProductItem } from '../sealed/api'
import type { Product } from '../sealed/products'
import { ProductPage } from './ProductPage'

const api = { ligaLatest: vi.fn(async () => []), movements: vi.fn(async () => []), sell: vi.fn(), add: vi.fn() }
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
})
