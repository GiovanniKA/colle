import { describe, expect, it } from 'vitest'
import { historySeries } from './history'

const p = (source: 'liga' | 'tcgplayer', condition: string | null, cents: number, at: string, variant = 'holo') =>
  ({ source, condition, price_cents: cents, collected_at: at, variant }) as never

describe('historySeries', () => {
  it('takes the lowest NM-or-better Liga price per collection, and the converted price', () => {
    const series = historySeries(
      [
        p('liga', 'NM', 300, '2026-10-01T00:00:00Z'),
        p('liga', 'M', 280, '2026-10-01T00:00:00Z'),
        p('liga', 'D', 100, '2026-10-01T00:00:00Z'),
        p('liga', null, 100, '2026-10-01T00:00:00Z'),
        p('liga', 'NM', 320, '2026-10-08T00:00:00Z'),
        p('liga', null, 150, '2026-09-20T00:00:00Z'),
        p('tcgplayer', null, 250, '2026-10-02T00:00:00Z'),
        p('liga', 'NM', 9, '2026-10-01T00:00:00Z', 'reverse'),
      ],
      'holo',
    )
    expect(series.liga.map((x) => x.y)).toEqual([150, 280, 320])
    expect(series.converted.map((x) => x.y)).toEqual([250])
  })
})
