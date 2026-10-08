import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CollectionItem } from '../collection/types'
import { makeQuote } from '../prices/testQuotes'
import { makeCard } from '../search/testCards'
import { shopToken, type PublicShop as Snapshot, type Shop } from '../shop/api'
import { PublicShop } from './PublicShop'
import { ShopScreen } from './ShopScreen'

const api = { get: vi.fn(), setItem: vi.fn(), applyPercent: vi.fn(), setSettings: vi.fn(), publish: vi.fn(), unpublish: vi.fn(), open: vi.fn() }
vi.mock('../shop/api', async (original) => ({ ...(await original<typeof import('../shop/api')>()), shopApi: () => api }))

const snapshot: Snapshot = {
  description: 'Aceito troca e venda',
  priced_at: '2026-10-07T12:00:00Z',
  expires_at: '2026-10-10T12:00:00Z',
  items: [
    { kind: 'card', name: 'Charizard ex', set_name: '151', number: '199', variant: 'holo', condition: 'NM', quantity: 2, price_cents: 111100, liga_cents: 123456, image_url: null },
    { kind: 'product', name: '151 Elite Trainer Box', set_name: '151', kind_name: 'ETB', language: 'PT', quantity: 1, image_url: null },
  ],
}

describe('PublicShop', () => {
  it('shows only the frozen shop: items, prices or "a combinar", the Liga when shared', async () => {
    render(<PublicShop token="t" open={async () => snapshot} />)
    expect(await screen.findByText('Aceito troca e venda')).toBeInTheDocument()
    expect(screen.getByText(/Preços de 07\/10\/2026/)).toBeInTheDocument()
    expect(screen.getByText(/R\$\s1\.111,00/)).toBeInTheDocument()
    expect(screen.getByText(/Liga R\$\s1\.234,56/)).toBeInTheDocument()
    expect(screen.getByText('A combinar')).toBeInTheDocument()
    expect(screen.getByText(/#199 · Foil · NM · 2 un\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gerar imagem' })).toBeInTheDocument()
  })

  it('asks for the shop once (it used to ask again on every redraw)', async () => {
    api.open.mockClear().mockResolvedValue(snapshot)
    render(<PublicShop token="t" />) // the default way of asking, the one that looped
    await screen.findByText('Aceito troca e venda')
    await new Promise((r) => setTimeout(r, 50))
    expect(api.open).toHaveBeenCalledTimes(1)
  })

  it('says when the link is over', async () => {
    render(<PublicShop token="t" open={() => Promise.reject(new Error('Este link expirou ou não existe'))} />)
    expect(await screen.findByText('Este link expirou ou não existe.')).toBeInTheDocument()
  })

  it('only opens on /loja/ with a full code', () => {
    const code = 'a'.repeat(64)
    expect(shopToken(`/loja/${code}`)).toBe(code)
    expect(shopToken('/loja/abc')).toBeNull()
    expect(shopToken('/')).toBeNull()
  })
})

describe('ShopScreen', () => {
  const card = makeCard({ name: 'Charizard ex', set_name: '151', local_id: '199' })
  const owned = [{ id: 'c1', card_id: card.id, variant: 'holo', condition: 'NM', quantity: 3, card } as CollectionItem]
  const empty: Shop = { description: '', show_liga: false, items: [], link: null }

  it('puts an owned card in the shop at a % of the Liga, then makes the link', async () => {
    api.get.mockResolvedValue(empty)
    api.setItem.mockResolvedValue(null)
    api.publish.mockResolvedValue({ token: 'b'.repeat(64), expires_at: '2026-10-10T12:00:00Z' })
    render(<ShopScreen accessKey="k" cards={owned} products={[]} quotes={[makeQuote()]} onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Charizard ex/ }))
    fireEvent.change(screen.getByLabelText('Porcentagem da Liga'), { target: { value: '85' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pôr na lojinha' }))
    await waitFor(() => expect(api.setItem).toHaveBeenCalledWith('k', 'card', 'c1', 3, { mode: 'percent', cents: undefined, percent: 85 }))

    fireEvent.click(screen.getByRole('radio', { name: '7 dias' }))
    fireEvent.click(screen.getByRole('button', { name: 'Gerar link' }))
    await waitFor(() => expect(api.publish).toHaveBeenCalledWith('k', 7))
  })

  it('shows the Liga price of each card and puts everything at one % of the Liga', async () => {
    api.get.mockResolvedValue(empty)
    api.applyPercent.mockResolvedValue(empty)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<ShopScreen accessKey="k" cards={owned} products={[]} quotes={[makeQuote({ card_id: card.id, price_cents: 135000 })]} onClose={vi.fn()} />)
    expect(await screen.findByText(/Liga R\$\s1\.350,00 cada/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Porcentagem da Liga para todas'), { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: /Pôr toda a coleção/ }))
    await waitFor(() => expect(api.applyPercent).toHaveBeenCalledWith('k', 80, true))
    expect(await screen.findByText('1 item a 80% da Liga.')).toBeInTheDocument()
  })
})
