import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CollectionItem } from '../collection/types'
import { makeQuote } from '../prices/testQuotes'
import { makeCard } from '../search/testCards'
import { shopToken, type PublicShop as Snapshot, type Shop } from '../shop/api'
import { PublicShop } from './PublicShop'
import { CardShop, ShopScreen } from './ShopScreen'

const api = { get: vi.fn(), setItem: vi.fn(), putMany: vi.fn(), applyPercent: vi.fn(), setSettings: vi.fn(), setTitle: vi.fn(), publish: vi.fn(), unpublish: vi.fn(), open: vi.fn() }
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
    expect(screen.getByText('Preços "Liga" — Fonte: LigaPokémon')).toBeInTheDocument() // the Liga's authorization asks for it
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

  it('lets the visitor sort by price, "a combinar" last', async () => {
    const items = [...snapshot.items, { kind: 'card', name: 'Bulbasaur', set_name: '151', number: '1', condition: 'NM', quantity: 1, price_cents: 500, image_url: null }] as Snapshot['items']
    render(<PublicShop token="t" open={async () => ({ ...snapshot, items })} />)
    fireEvent.change(await screen.findByLabelText('Ordenar'), { target: { value: 'price' } })
    const names = () => screen.getAllByRole('listitem').map((li) => li.querySelector('p')?.textContent)
    expect(names()).toEqual(['Charizard ex', 'Bulbasaur', '151 Elite Trainer Box']) // most expensive first
    fireEvent.click(screen.getByRole('button', { name: /^Decrescente/ })) // the arrow flips it
    expect(names()).toEqual(['Bulbasaur', 'Charizard ex', '151 Elite Trainer Box'])
    expect(screen.getByRole('button', { name: 'Gerar imagem' })).toBeInTheDocument() // up to 12 items: one picture, not a PDF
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
    expect(screen.getByText(/Liga hoje: R\$\s1\.350,00 → R\$\s1\.148,00/)).toBeInTheDocument() // before it is in the shop too
    fireEvent.click(screen.getByRole('button', { name: 'Pôr na lojinha' }))
    await waitFor(() => expect(api.setItem).toHaveBeenCalledWith('k', 'card', 'c1', 3, { mode: 'percent', cents: undefined, percent: 85 }))

    fireEvent.click(screen.getByRole('radio', { name: '7 dias' }))
    fireEvent.click(screen.getByRole('button', { name: 'Gerar link' }))
    await waitFor(() => expect(api.publish).toHaveBeenCalledWith('k', 7))
  })

  it('shows the Liga price of each card and puts everything at one % of the Liga', async () => {
    api.get.mockResolvedValue(empty)
    api.applyPercent.mockResolvedValue(empty)
    render(<ShopScreen accessKey="k" cards={owned} products={[]} quotes={[makeQuote({ card_id: card.id, price_cents: 135000 })]} onClose={vi.fn()} />)
    expect(await screen.findByText(/Liga R\$\s1\.350,00 cada/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Porcentagem da Liga para todas'), { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: /Pôr toda a coleção/ }))
    expect(api.applyPercent).not.toHaveBeenCalled() // asks first, inside the app (the browser's confirm doesn't open everywhere)
    fireEvent.click(screen.getByRole('button', { name: 'Pôr todos' }))
    await waitFor(() => expect(api.applyPercent).toHaveBeenCalledWith('k', 80, true))
    expect(await screen.findByText('1 item a 80% da Liga.')).toBeInTheDocument()
  })

  it('sums what is for sale and counts the "a combinar" items', async () => {
    const item = (id: string, final_cents: number | null, quantity: number) =>
      ({ id, kind: 'card', collection_item_id: id, product_item_id: null, name: id, set_name: '151', owned: 3, quantity, price_mode: final_cents == null ? 'ask' : 'fixed', price_cents: final_cents, percent: null, liga_cents: null, final_cents, image_url: null }) as const
    api.get.mockResolvedValue({ ...empty, items: [item('c1', 1000, 2), item('c2', 500, 1), item('c3', null, 1)] })
    const cards = ['c1', 'c2', 'c3'].map((id) => ({ ...owned[0], id }))
    render(<ShopScreen accessKey="k" cards={cards} products={[]} quotes={[]} onClose={vi.fn()} />)
    expect((await screen.findByText(/À venda/)).textContent).toMatch(/^À venda: R\$\s25,00 · 1 a combinar$/)
  })

  it('"Ver como fica" shows the page the link would show, with the shop name', async () => {
    const item = { id: 's1', kind: 'product', collection_item_id: null, product_item_id: 'p1', name: 'Pokemon TCG: Trainer\'s Toolkit (2025)', set_name: 'Miscellaneous Cards & Products', kind_name: "Trainer's Toolkit", language: 'EN', owned: 1, quantity: 1, price_mode: 'fixed', price_cents: 30000, percent: null, liga_cents: 40000, final_cents: 30000, image_url: null } as const
    api.get.mockResolvedValue({ ...empty, title: 'Lojinha do Gio', items: [item] })
    render(<ShopScreen accessKey="k" cards={[]} products={[]} quotes={[]} onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Ver como fica/ }))
    const page = within(screen.getByRole('dialog', { name: 'Como fica a lojinha' }))
    expect(await page.findByRole('heading', { name: 'Lojinha do Gio' })).toBeInTheDocument()
    expect(page.getByText("Trainer's Toolkit (2025)")).toBeInTheDocument()
    expect(page.getByText('Outros produtos')).toBeInTheDocument()
    expect(page.queryByText(/Liga R\$/)).toBeNull() // "mostrar Liga" is off
  })

  it('asks before turning the link off', async () => {
    api.get.mockResolvedValue({ ...empty, link: { created_at: '2026-10-17T12:00:00Z', expires_at: '2026-10-20T12:00:00Z' } })
    api.unpublish.mockClear().mockResolvedValue(null)
    render(<ShopScreen accessKey="k" cards={[]} products={[]} quotes={[]} onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Desativar agora' }))
    expect(api.unpublish).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Desativar' }))
    await waitFor(() => expect(api.unpublish).toHaveBeenCalledWith('k'))
  })

  it('selects a whole lot, or cards one by one, and puts them in at once', async () => {
    const lot1 = { id: 3, happened_on: '2026-10-18', note: 'Lote 1', place: null }
    const cards = [
      { ...owned[0], id: 'a', lot: lot1 },
      { ...owned[0], id: 'b', lot: lot1 },
      { ...owned[0], id: 'c', lot: { ...lot1, id: 4, note: 'Lote 2' } },
    ] as CollectionItem[]
    api.get.mockResolvedValue(empty)
    api.putMany.mockClear().mockResolvedValue(empty)
    render(<ShopScreen accessKey="k" cards={cards} products={[]} quotes={[]} onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Selecionar' }))
    fireEvent.change(screen.getByLabelText('Selecionar um lote inteiro'), { target: { value: '3' } })
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Pôr 2 na lojinha' }))
    fireEvent.change(screen.getByLabelText('Porcentagem da Liga para os selecionados'), { target: { value: '85' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pôr na lojinha' }))
    await waitFor(() => expect(api.putMany).toHaveBeenCalledWith('k', ['a', 'b'], [], 85))
  })

  it('applies the % of one item to all the items in the shop', async () => {
    const item = { id: 's1', kind: 'card', collection_item_id: 'c1', product_item_id: null, name: 'Charizard ex', set_name: '151', owned: 3, quantity: 1, price_mode: 'percent', price_cents: null, percent: 90, liga_cents: null, final_cents: null, image_url: null } as const
    api.get.mockResolvedValue({ ...empty, items: [item] })
    api.applyPercent.mockClear().mockResolvedValue(empty)
    render(<ShopScreen accessKey="k" cards={owned} products={[]} quotes={[]} onClose={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Charizard ex/ }))
    fireEvent.change(screen.getByLabelText('Porcentagem da Liga'), { target: { value: '75' } })
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar 75% a todas da lojinha' }))
    await waitFor(() => expect(api.applyPercent).toHaveBeenCalledWith('k', 75, false))
  })
})

describe('CardShop (on the card screen)', () => {
  const card = makeCard({ name: 'Charizard ex', set_name: '151', local_id: '199' })
  const owned = [{ id: 'c1', card_id: card.id, variant: 'holo', condition: 'NM', quantity: 3, card } as CollectionItem]

  it('puts an owned copy in the shop right from the card, then shows it there', async () => {
    api.get.mockResolvedValue({ description: '', show_liga: false, items: [], link: null })
    api.setItem.mockResolvedValue({ id: 's1', kind: 'card', collection_item_id: 'c1', product_item_id: null, name: 'Charizard ex', set_name: '151', owned: 3, quantity: 2, price_mode: 'fixed', price_cents: 50000, percent: null, liga_cents: null, final_cents: 50000, image_url: null })
    render(<CardShop accessKey="k" owned={owned} quotes={[]} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Pôr na lojinha' }))
    const editor = within(screen.getByRole('alertdialog'))
    fireEvent.click(editor.getByRole('radio', { name: 'A combinar' }))
    fireEvent.click(editor.getByRole('button', { name: 'Pôr na lojinha' }))
    await waitFor(() => expect(api.setItem).toHaveBeenCalledWith('k', 'card', 'c1', 3, { mode: 'ask', cents: undefined, percent: undefined }))
    expect((await screen.findByText(/2 de 3/)).textContent).toMatch(/^2 de 3 · R\$\s500,00$/)
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
  })

  it('shows nothing without copies', () => {
    const { container } = render(<CardShop accessKey="k" owned={[]} quotes={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
