import { describe, expect, it, vi } from 'vitest'
import { ligaBookmarklet, ligaSearchUrl, readLigaCapture } from './liga'

/** Runs the favorite's code against a fake Liga page. */
function runBookmarklet(page: { href: string; cards_editions?: unknown }) {
  const code = ligaBookmarklet('http://localhost:5173').replace(/^javascript:/, '')
  const location = { href: page.href }
  const alert = vi.fn()
  const document = { title: 'Charizard ex (199/165) | Busca de Cartas | LigaPokemon' }
  new Function('window', 'location', 'alert', 'document', code)({ cards_editions: page.cards_editions }, location, alert, document)
  return { location, alert }
}

const page = {
  href: 'https://www.ligapokemon.com.br/?view=cards/card&card=Charizard%20ex%20(199/165)&ed=MEW&num=199',
  cards_editions: [
    { code: 'OTHER', name: 'Outra', num: '1', price: {} },
    { code: 'MEW', name: '151', num: '199', price: { '2': { p: '1350.00', m: '3275.31', g: '6250.00' } } },
  ],
}

describe('Liga favorite (bookmarklet)', () => {
  it('opens the app with the prices of the edition in the address', () => {
    const { location, alert } = runBookmarklet(page)
    expect(alert).not.toHaveBeenCalled()
    expect(location.href.startsWith('http://localhost:5173/#liga=')).toBe(true)
    const capture = readLigaCapture(location.href.slice(location.href.indexOf('#')))
    expect(capture).toEqual({ set_name: '151', number: '199', name: 'Charizard ex (199/165)', url: page.href, prices: page.cards_editions[1].price })
  })

  it('asks for the right edition when the card is in several and none matches', () => {
    const { location, alert } = runBookmarklet({ ...page, href: 'https://www.ligapokemon.com.br/?view=cards/card&card=X' })
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('várias expansões'))
    expect(location.href).toBe('https://www.ligapokemon.com.br/?view=cards/card&card=X')
  })

  it('accepts numbers sent as numbers', () => {
    const { location } = runBookmarklet({ href: page.href, cards_editions: [{ code: 'MEW', name: 151, num: 199, price: {} }] })
    expect(readLigaCapture(location.href.slice(location.href.indexOf('#')))).toMatchObject({ set_name: '151', number: '199' })
  })

  it('warns when the page is not a card page', () => {
    const { location, alert } = runBookmarklet({ href: 'https://www.ligapokemon.com.br/' })
    expect(alert).toHaveBeenCalledWith('Abra a página de uma carta ou de um produto na Liga.')
    expect(location.href).toBe('https://www.ligapokemon.com.br/')
  })
})

describe('readLigaCapture', () => {
  it('ignores other addresses and broken data', () => {
    expect(readLigaCapture('')).toBeNull()
    expect(readLigaCapture('#outra')).toBeNull()
    expect(readLigaCapture('#liga=%7Bquebrado')).toBeNull()
    expect(readLigaCapture('#liga=' + encodeURIComponent('{"set_name":"151"}'))).toBeNull()
  })
})

describe('ligaSearchUrl', () => {
  it('searches the card name on the Liga', () => {
    expect(ligaSearchUrl({ name: 'Charizard ex' })).toBe('https://www.ligapokemon.com.br/?view=cards/search&card=Charizard%20ex')
  })
})
