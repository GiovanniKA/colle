import { supabase } from '../lib/supabase'
import type { ParsedQuery } from './parseQuery'
import type { CardResult } from './types'

export const RESULT_LIMIT = 500

export type SearchClient = Pick<typeof supabase, 'from'>
export type SearchResult = { cards: CardResult[]; tooMany: boolean }

/** Escape LIKE wildcards so typed text is matched literally. */
function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`
}

export async function searchCards(q: ParsedQuery, client: SearchClient = supabase): Promise<SearchResult> {
  let query = client.from('card_search').select('*')
  if (q.name) query = query.ilike('name_search', containsPattern(q.name))
  if (q.numberKey) query = query.eq('number_key', q.numberKey)
  if (q.total !== null) query = query.eq('card_count_official', q.total)

  const { data, error } = await query
    .order('release_date', { ascending: false, nullsFirst: false })
    .order('number_sort', { ascending: true, nullsFirst: false })
    .order('local_id', { ascending: true })
    .limit(RESULT_LIMIT + 1)

  if (error) throw new Error(error.message)
  const rows = (data ?? []) as CardResult[]
  return { cards: rows.slice(0, RESULT_LIMIT), tooMany: rows.length > RESULT_LIMIT }
}
