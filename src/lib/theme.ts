// Light or dark. Follows the phone unless a theme was picked with the (temporary) switch on the map screen.
// index.html sets data-theme before the page paints; the CSS reads it.
export type Theme = 'light' | 'dark'

const KEY = 'sakto-theme'
const EVENT = 'sakto-theme'
const BAR = { light: '#f6f5f2', dark: '#0a1022' }

export const resolveTheme = (saved: string | null, systemDark: boolean): Theme =>
  saved === 'light' || saved === 'dark' ? saved : systemDark ? 'dark' : 'light'

const saved = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
const systemQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

export const currentTheme = (): Theme => resolveTheme(saved(), systemQuery()?.matches === true)

function apply() {
  const t = currentTheme()
  document.documentElement.dataset.theme = t
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', BAR[t])
  dispatchEvent(new Event(EVENT))
}

/** Call once at startup: applies the theme and keeps following the phone's setting. */
export function startTheme() {
  apply()
  systemQuery()?.addEventListener('change', apply)
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t)
  } catch {
    // private mode: the switch still works for this visit
  }
  apply()
}

export function onThemeChange(cb: (t: Theme) => void): () => void {
  const fn = () => cb(currentTheme())
  addEventListener(EVENT, fn)
  return () => removeEventListener(EVENT, fn)
}
