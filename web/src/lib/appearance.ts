export type Theme = 'auto' | 'light' | 'dark'

const THEME_KEY = 'theme'

export function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'auto'
  } catch {
    return 'auto'
  }
}

/** Puts the choice on <html> (the CSS reads data-theme) and remembers it. */
export function applyTheme(theme: Theme, remember = true) {
  const root = document.documentElement
  if (theme === 'auto') delete root.dataset.theme
  else root.dataset.theme = theme
  if (!remember) return
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Storage blocked: the choice lasts only for this visit.
  }
}
