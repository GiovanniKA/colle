const STORAGE_KEY = 'accessKey'
const SAVED_KEY = 'accessKeys'

/** A profile this device can open: its key (never shown) and its name, once the database told it. */
export type SavedProfile = { key: string; name: string | null }

/** The key of the profile open now, remembered on this device so it's typed only once. */
export function readAccessKey(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Opens this key's profile on the device (and saves it among the others); null closes it. */
export function saveAccessKey(key: string | null) {
  try {
    if (!key) return localStorage.removeItem(STORAGE_KEY)
    localStorage.setItem(STORAGE_KEY, key)
    if (!readSaved().some((p) => p.key === key)) writeSaved([...readSaved(), { key, name: null }])
  } catch {
    // Storage blocked (private mode): the key works until the page is closed.
  }
}

/** Every profile saved on this device, in the order they were added (the open one too). */
export function readProfiles(): SavedProfile[] {
  const saved = readSaved()
  const open = readAccessKey()
  // Before profiles, the device kept only the open key.
  return open && !saved.some((p) => p.key === open) ? [...saved, { key: open, name: null }] : saved
}

export function rememberName(key: string, name: string) {
  writeSaved(readProfiles().map((p) => (p.key === key ? { ...p, name } : p)))
}

/** Forgets a key on this device (closing its profile if it was open). */
export function forgetAccessKey(key: string) {
  writeSaved(readProfiles().filter((p) => p.key !== key))
  if (readAccessKey() === key) saveAccessKey(null)
}

function readSaved(): SavedProfile[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((p): p is SavedProfile => typeof p?.key === 'string') : []
  } catch {
    return []
  }
}

function writeSaved(profiles: SavedProfile[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(profiles))
  } catch {
    // Storage blocked: nothing to save.
  }
}
