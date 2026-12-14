import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LineChart } from './LineChart'

const DAY = 86_400_000
const START = Date.UTC(2026, 9, 1, 12)
const series = [{ label: 'Liga', color: 'red', points: [1000, 1500, 1200].map((y, i) => ({ x: START + i * DAY, y })) }]
const text = () => document.body.textContent?.replace(/\s/g, ' ')

describe('LineChart', () => {
  it('shows the scale, where it started and the latest value', () => {
    render(<LineChart series={series} description="Preço" />)
    expect(text()).toContain('03/10/2026') // the day shown: the latest
    expect(text()).toContain('R$ 12,00')
    expect(text()).toContain('Começou em R$ 10,00')
    expect(text()).toContain('R$ 15,00') // top of the scale
  })

  it('picks a day with the arrow keys', () => {
    render(<LineChart series={series} description="Preço" />)
    const chart = screen.getByRole('img', { name: /Preço/ })
    fireEvent.keyDown(chart, { key: 'ArrowLeft' })
    expect(screen.getByRole('status').textContent).toContain('02/10/2026')
    fireEvent.keyDown(chart, { key: 'Escape' })
    expect(screen.getByRole('status').textContent).toContain('03/10/2026')
  })
})
