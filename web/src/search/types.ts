/** One row of the `card_search` view in Supabase. */
export type CardResult = {
  id: string
  set_id: string
  local_id: string
  number_key: string
  number_sort: number | null
  name: string
  name_search: string
  category: string | null
  rarity: string | null
  image_url: string | null
  /** pokemontcg.io images, only for cards TCGdex has no image for (absent before migration 0003). */
  fallback_image_small?: string | null
  fallback_image_large?: string | null
  has_normal: boolean
  has_holo: boolean
  has_reverse: boolean
  has_first_edition: boolean
  has_w_promo: boolean
  /** Special versions the Liga prices apart for this card (Misprint, Master Ball...; 0036). */
  liga_extras?: string[]
  set_name: string
  release_date: string | null
  card_count_official: number | null
}
