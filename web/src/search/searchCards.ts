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

/** Cards of the newest set already released: what the search shows before anything is typed. */
export async function latestSetCards(client: Pick<typeof supabase, 'from'> = supabase): Promise<{ setName: string; cards: CardResult[] }> {
  const today = new Date().toISOString().slice(0, 10)
  const { data: sets, error } = await client.from('sets').select('id,name').lte('release_date', today).order('release_date', { ascending: false }).limit(1)
  if (error) throw new Error(error.message)
  const set = sets?.[0]
  if (!set) return { setName: '', cards: [] }
  const { data, error: cardsError } = await client.from('card_search').select('*').eq('set_id', set.id).order('number_sort', { ascending: true, nullsFirst: false }).limit(RESULT_LIMIT)
  if (cardsError) throw new Error(cardsError.message)
  return { setName: set.name, cards: (data ?? []) as CardResult[] }
}
