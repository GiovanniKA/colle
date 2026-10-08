import { describe, expect, it } from 'vitest'
import { makeCard } from '../search/testCards'
import { mypPrices, readMypCapture } from './myp'

describe('mypPrices', () => {
  it('takes the lowest offer per version the card has', () => {
    const card = makeCard({ has_normal: true, has_holo: false, has_reverse: true })
    const offers = [
      { p: 'R$ 12,00', v: '' },
      { p: 'R$ 9,50', v: '' },
      { p: 'R$ 30,00', v: 'Reverse Foil' },
      { p: 'R$ 1.200,00', v: 'Altered Art' }, // not a version we know: left out
      { p: 'R$ 5,00', v: 'Foil' }, // the card has no Foil
    ]
    expect(mypPrices(offers, card)).toEqual({ normal: 950, reverse: 3000 })
  })

  it('counts every offer for a card with only one version', () => {
    const card = makeCard({ has_normal: false, has_holo: true, has_reverse: false })
    expect(mypPrices([{ p: 'R$ 2.500,00', v: 'Full-Art' }, { p: 'R$ 2.400,00', v: '' }], card)).toEqual({ holo: 240000 })
  })

  it('takes offers with no version as Foil when the card has no Normal', () => {
    const card = makeCard({ has_normal: false, has_holo: true, has_reverse: true })
    const offers = [{ p: 'R$ 1,50', v: '' }, { p: 'R$ 1,80', v: 'Foil' }, { p: 'R$ 1,75', v: 'Reverse Foil' }]
    expect(mypPrices(offers, card)).toEqual({ holo: 150, reverse: 175 })
  })

  it('keeps 1st edition apart, and out when the card has none', () => {
    const offers = [{ p: 'R$ 900,00', v: '1ª Edição Foil' }, { p: 'R$ 300,00', v: 'Foil' }]
    expect(mypPrices(offers, makeCard({ has_holo: true, has_first_edition: true }))).toEqual({ first_edition: 90000, holo: 30000 })
    expect(mypPrices(offers, makeCard({ has_holo: true }))).toEqual({ holo: 30000 })
  })
})

describe('readMypCapture', () => {
  it('reads the favorite data from the address', () => {
    const data = { url: 'https://mypcards.com/pokemon/produto/1/x', offers: [{ p: 'R$ 1,00', v: '' }] }
    expect(readMypCapture('#myp=' + encodeURIComponent(JSON.stringify(data)))).toEqual({ ...data, title: '' })
    expect(readMypCapture('#liga=x')).toBeNull()
  })
})

describe('"Salvar preço" favorite on a MYP page', () => {
  it('keeps only store offers and opens the app with them', async () => {
    const { ligaBookmarklet } = await import('./liga')
    const code = ligaBookmarklet('https://app.test').slice('javascript:'.length)
    const row = (tipo: string, preco: string) => ({
      getAttribute: () => JSON.stringify({ preco, versao: '', vendedor: { tipo }, qualidade: { sigla: 'NM' }, idioma: { nome: 'Português' } }),
    })
    const location = { host: 'mypcards.com', href: 'https://mypcards.com/pokemon/produto/1/x' }
    const document = { querySelectorAll: () => [row('Lojista', 'R$ 10,00'), row('', 'R$ 1,00')] }
    new Function('location', 'document', 'alert', code)(location, document, () => {})
    expect(readMypCapture(new URL(location.href).hash)?.offers).toEqual([{ p: 'R$ 10,00', v: '' }])
  })

  it('reads the offer tables of the real page (10/2026)', async () => {
    const { ligaBookmarklet } = await import('./liga')
    const code = ligaBookmarklet('https://app.test').slice('javascript:'.length)
    const row = (versao: string, sigla: string, idioma: string, preco: string) =>
      `<tr data-key="1"><td class="estoque-lista-nomeenfoil">${versao}</td>` +
      `<td class="estoque-lista-qualidadenome"><div class="qualidade-inner"><span class="qualidade-texto"><span class="chip-verde">` +
      `<span class="flag-icon" title="${idioma}"></span>${sigla}</span></span></div></td>` +
      `<td class="estoque-lista-precoestoque"><span class="moeda">${preco}</span></td></tr>`
    document.body.innerHTML =
      `<div id="lista-anuncio-lojistas-certificados"><table><tbody>` +
      row('Foil', 'NM', 'Português', 'R$ 0,49') +
      row('Foil', 'SP', 'Português', 'R$ 0,10') +
      row('', 'NM', 'Japonês', 'R$ 0,20') +
      row('Reverse Foil', 'NM', 'Inglês', '<span class="moeda-promocao">R$ 2,00</span>R$ 1,80') +
      `</tbody></table></div><div id="lista-anuncio-demais-vendedores"><table><tbody>` +
      row('', 'NM', 'Português', 'R$ 0,05') +
      `</tbody></table></div>`
    document.title = 'Sylveon (040/131) | Pokémon | MYP Cards'
    const location = { host: 'mypcards.com', href: 'https://mypcards.com/pokemon/produto/1/x' }
    new Function('location', 'alert', code)(location, () => {})
    expect(readMypCapture(new URL(location.href).hash)?.title).toBe(document.title)
    expect(readMypCapture(new URL(location.href).hash)?.offers).toEqual([
      { p: 'R$ 0,49', v: 'Foil' },
      { p: 'R$ 1,80', v: 'Reverse Foil' },
    ])
    document.body.innerHTML = ''
  })
})

describe('"Salvar preço" favorite on a Liga product page', () => {
  const run = (search: string, globals: Record<string, unknown>) => {
    const location = { host: 'www.ligapokemon.com.br', search, href: `https://www.ligapokemon.com.br/${search}` }
    const names = ['location', 'document', 'alert', ...Object.keys(globals)]
    return import('./liga').then(({ ligaBookmarklet }) => {
      const code = ligaBookmarklet('https://app.test').slice('javascript:'.length)
      new Function(...names, code)(location, { title: 'X | Liga' }, () => {}, ...Object.values(globals))
      return location.href
    })
  }

  it('sends the lowest price of a product page', async () => {
    const { readLigaProductCapture } = await import('../sealed/api')
    const href = await run('?view=prod/view&pcode=1', { prod_avg: { p: 199.9, m: 250, g: 300 } })
    expect(readLigaProductCapture(new URL(href).hash)).toEqual({ url: expect.stringContaining('pcode=1'), cents: 19990 })
  })

  it('still treats card pages as cards', async () => {
    const editions = [{ code: 'MEW', name: '151', num: '199', price: { '2': { p: 1 } } }]
    const href = await run('?view=cards/card&ed=MEW', { cards_editions: editions, prod_avg: { p: 1 } })
    expect(new URL(href).hash.startsWith('#liga=')).toBe(true)
  })
})
