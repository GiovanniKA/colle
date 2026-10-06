import { normalizeName, numberKey } from './normalize'

export type ParsedQuery = { name: string | null; numberKey: string | null; total: number | null }

const MIN_LENGTH = 2

/**
 * "charizard 199/165" → name + number + set total.
 * With 2+ words, the last word is a number if it has a digit.
 * A single word is a number only if it is all digits or "N/T".
 */
export function parseQuery(input: string): ParsedQuery | { error: 'too_short' } {
  // PostgREST reads "*" as a LIKE wildcard; no card name contains it.
  const words = input.replace(/\*/g, '').trim().split(/\s+/).filter(Boolean)
  if (words.join(' ').length < MIN_LENGTH) return { error: 'too_short' }

  const last = words[words.length - 1]
  const lastIsNumber = words.length > 1 ? /\d/.test(last) : /^\d+(\/\d+)?$/.test(last)
  if (!lastIsNumber) return { name: normalizeName(words.join(' ')), numberKey: null, total: null }

  const [numberPart, totalPart] = last.split('/')
  const name = normalizeName(words.slice(0, -1).join(' '))
  return {
    name: name || null,
    numberKey: numberKey(numberPart),
    total: totalPart && /^\d+$/.test(totalPart) ? Number(totalPart) : null,
  }
}
