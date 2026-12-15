import { useSyncExternalStore } from 'react'

export type ThemeChoice = 'light' | 'dark' | 'system'
/** The same key the live PMS uses for its dark mode flag. */
export const THEME_KEY = 'eiss-pms.theme'

const listeners = new Set<() => void>()
const media = window.matchMedia('(prefers-color-scheme: dark)')

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let choice = read()
export const isDark = () => (choice === 'system' ? media.matches : choice === 'dark')

function apply() {
  const root = document.documentElement
  // Swap every color in one frame, with no half-done fades.
  root.classList.add('theme-switching')
  root.classList.toggle('dark', isDark())
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
  listeners.forEach((fn) => fn())
}

media.addEventListener('change', () => { if (choice === 'system') apply() })
// Another tab changed the choice.
window.addEventListener('storage', (e) => { if (e.key === THEME_KEY) { choice = read(); apply() } })

export function setTheme(next: ThemeChoice) {
  choice = next
  try {
    if (next === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, next)
  } catch { /* private mode: the choice lasts for this visit */ }
  apply()
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn) }
/** The saved choice and whether the page is dark right now. */
export function useTheme() {
  const c = useSyncExternalStore(subscribe, () => choice)
  const dark = useSyncExternalStore(subscribe, isDark)
  return { choice: c, dark, set: setTheme }
}
