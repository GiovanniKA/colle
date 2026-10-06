/**
 * Lowercase, no accents, no ' or ., '-' and ':' as spaces ("Mr. Mime" → "mr mime").
 * Must match scraper/catalog.py normalize_name (stored cards.name_search).
 */
export function normalizeName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/['’‘.]/g, '')
    .replace(/[-:]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
}

/** '004' → '4', 'tg01' → 'TG01'. Must match scraper/catalog.py number_key. */
export function numberKey(localId: string): string {
  const key = localId.trim().toUpperCase()
  return /^\d+$/.test(key) ? key.replace(/^0+/, '') || '0' : key
}
