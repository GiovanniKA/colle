export const PALETTES = [
  { value: 'ouro', label: 'Ouro', hint: 'Grafite e dourado, como XP e BTG', swatch: ['#0f1318', '#e9b949', '#3fcf8e'] },
  { value: 'verde', label: 'Verde', hint: 'Claro e verde, como Robinhood', swatch: ['#f5f7f5', '#0b7a43', '#cf352c'] },
  { value: 'extrato', label: 'Extrato', hint: 'Cinza-papel e azul-tinta, como um extrato', swatch: ['#f2f4f7', '#17396b', '#0f7b5f'] },
] as const
export type Palette = (typeof PALETTES)[number]['value']
export type Theme = 'auto' | 'light' | 'dark'

const PALETTE_KEY = 'palette'
const THEME_KEY = 'theme'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage blocked: the choice lasts only for this visit.
  }
}

export function readAppearance(): { palette: Palette; theme: Theme } {
  const palette = PALETTES.find((p) => p.value === read(PALETTE_KEY))?.value ?? 'ouro'
  const stored = read(THEME_KEY)
  const theme: Theme = stored === 'light' || stored === 'dark' ? stored : 'auto'
  return { palette, theme }
}

/** Puts the choice on <html> (the CSS reads data-palette and data-theme) and remembers it. */
export function applyAppearance(palette: Palette, theme: Theme, remember = true) {
  const root = document.documentElement
  root.dataset.palette = palette
  if (theme === 'auto') delete root.dataset.theme
  else root.dataset.theme = theme
  if (remember) {
    write(PALETTE_KEY, palette)
    write(THEME_KEY, theme)
  }
}
