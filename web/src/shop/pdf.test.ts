import { describe, expect, it } from 'vitest'
import { jpegsToPdf } from './pdf'

describe('jpegsToPdf', () => {
  it('makes one page per picture, with an index that points at each object', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0x00, 0x01, 0xff, 0xd9])
    const pdf = jpegsToPdf([{ jpeg, width: 1170, height: 2340 }, { jpeg, width: 1170, height: 1170 }])
    const text = new TextDecoder('latin1').decode(pdf)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Count 2 /Kids [3 0 R 6 0 R]')
    expect(text).toContain('/MediaBox [0 0 390 780]') // 390 points wide, height in proportion
    expect(text).toContain('/MediaBox [0 0 390 390]')
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(8)
    offsets.forEach((o, i) => expect(text.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true))
    const start = Number(/startxref\n(\d+)/.exec(text)![1])
    expect(text.slice(start).startsWith('xref')).toBe(true)
  })
})
