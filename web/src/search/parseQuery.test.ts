import { describe, expect, it } from 'vitest'
import { parseQuery } from './parseQuery'

const q = (name: string | null, numberKey: string | null = null, total: number | null = null) => ({
  name,
  numberKey,
  total,
})

describe('parseQuery', () => {
  it.each([
    ['charizard', q('charizard')],
    ['Charizard EX', q('charizard ex')],
    ['charizard 199', q('charizard', '199')],
    ['charizard 4', q('charizard', '4')],
    ['charizard 004', q('charizard', '4')],
    ['charizard 199/165', q('charizard', '199', 165)],
    ['199/165', q(null, '199', 165)],
    ['199', q(null, '199')],
    ['charizard tg01', q('charizard', 'TG01')],
    ['porygon2', q('porygon2')],
    ['tg01', q('tg01')],
    ['mewtwo ex 150', q('mewtwo ex', '150')],
    ['  charizard   199  ', q('charizard', '199')],
    ['Flabébé', q('flabebe')],
    ['char*zard', q('charzard')],
  ])('%s', (input, expected) => {
    expect(parseQuery(input)).toEqual(expected)
  })

  it.each(['a', '   ', '', '**', '*a*'])('"%s" is too short', (input) => {
    expect(parseQuery(input)).toEqual({ error: 'too_short' })
  })
})
