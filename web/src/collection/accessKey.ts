const STORAGE_KEY = 'accessKey'

/** The owner's personal key, remembered on this device so it's typed only once. */
export function readAccessKey(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveAccessKey(key: string | null) {
  try {
    if (key) localStorage.setItem(STORAGE_KEY, key)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked (private mode): the key works until the page is closed.
  }
}
