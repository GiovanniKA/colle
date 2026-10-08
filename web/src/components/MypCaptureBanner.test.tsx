import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeCard } from '../search/testCards'
import { forgetMypTarget, rememberMypTarget } from '../prices/myp'
import { MypCaptureBanner } from './MypCaptureBanner'

const capture = { url: 'u', offers: [{ p: 'R$ 0,49', v: 'Foil' }], title: 'Sylveon (040/131) | Pokémon | MYP Cards' }
const sylveon = makeCard({ id: 'sv08.5-040', name: 'Sylveon', set_name: 'Prismatic Evolutions', local_id: '040', number_key: '40' })

describe('MypCaptureBanner', () => {
  afterEach(() => forgetMypTarget())

  it('uses the card remembered when "Abrir na MYP" was tapped', () => {
    rememberMypTarget(sylveon)
    const search = vi.fn()
    render(<MypCaptureBanner capture={capture} accessKey="k" onSaved={vi.fn()} onDone={vi.fn()} search={search} />)
    expect(screen.getByText('Preço da MYP para Sylveon?')).toBeInTheDocument()
    expect(search).not.toHaveBeenCalled()
  })

  it('finds the card by the page title when nothing is remembered', async () => {
    const search = vi.fn().mockResolvedValue([sylveon])
    render(<MypCaptureBanner capture={capture} accessKey="k" onSaved={vi.fn()} onDone={vi.fn()} search={search} />)
    expect(search).toHaveBeenCalledWith('Sylveon 040/131')
    expect(await screen.findByText('Preço da MYP para Sylveon?')).toBeInTheDocument()
    expect(screen.getByText(/0,49/)).toBeInTheDocument()
  })

  it('asks which one when the title matches several cards', async () => {
    const other = makeCard({ id: 'x-040', name: 'Sylveon', set_name: 'Outra', local_id: '040' })
    const search = vi.fn().mockResolvedValue([sylveon, other])
    render(<MypCaptureBanner capture={capture} accessKey="k" onSaved={vi.fn()} onDone={vi.fn()} search={search} />)
    fireEvent.click(await screen.findByRole('button', { name: /Prismatic Evolutions, 040/ }))
    expect(screen.getByText('Preço da MYP para Sylveon?')).toBeInTheDocument()
  })

  it('explains when the card is not found', async () => {
    const search = vi.fn().mockResolvedValue([])
    render(<MypCaptureBanner capture={capture} accessKey="k" onSaved={vi.fn()} onDone={vi.fn()} search={search} />)
    await waitFor(() => expect(screen.getByText(/Não achei esta carta/)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })

  it('ignores a remembered card that is not the one on the page', async () => {
    rememberMypTarget(makeCard({ id: 'sv03.5-199', name: 'Charizard ex', number_key: '199' }))
    const search = vi.fn().mockResolvedValue([sylveon])
    render(<MypCaptureBanner capture={capture} accessKey="k" onSaved={vi.fn()} onDone={vi.fn()} search={search} />)
    expect(await screen.findByText('Preço da MYP para Sylveon?')).toBeInTheDocument()
  })
})
