import { describe, expect, it } from 'vitest'
import { normalizeName } from './normalize'

// Same vectors as scraper/tests/test_catalog.py — both sides must agree.
const VECTORS: [string, string][] = [
  ['Charizard ex', 'charizard ex'],
  ['Flabébé', 'flabebe'],
  ['Farfetch’d', 'farfetchd'],
  ["Farfetch'd", 'farfetchd'],
  ['  Mr.  Mime ', 'mr mime'],
  ['Porygon-Z', 'porygon z'],
  ['Ho-Oh', 'ho oh'],
  ['Type: Null', 'type null'],
  ['Nidoran♀', 'nidoran♀'],
]

describe('normalizeName', () => {
  it.each(VECTORS)('%s → %s', (raw, expected) => {
    expect(normalizeName(raw)).toBe(expected)
  })
})
