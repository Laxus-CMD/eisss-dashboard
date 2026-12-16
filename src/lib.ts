/** localStorage that never throws. Some browsers block it (private modes, strict cookie settings), and the app must still open. */
export const storage = {
  get: (key: string) => { try { return localStorage.getItem(key) } catch { return null } },
  set: (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* blocked: the choice lasts for this visit */ } },
}

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

const DAY = 86_400_000
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

export const daysBetween = (from: string, to: string) => Math.round((ms(to) - ms(from)) / DAY)
export const formatDay = (iso: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  new Date(ms(iso)).toLocaleDateString('en-PH', { ...options, timeZone: 'UTC' })

/** Whole months covering every date given, with a way to place a date along them in percent. */
export function monthScale(dates: string[]) {
  const sorted = [...dates].sort()
  const first = new Date(ms(sorted[0]!))
  const last = new Date(ms(sorted[sorted.length - 1]!))
  const start = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1)
  const end = Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1)
  const at = (t: number) => ((t - start) / (end - start)) * 100
  const months: { label: string; left: number }[] = []
  for (let d = new Date(start); d.getTime() < end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push({ label: d.toLocaleDateString('en-PH', { month: 'short', timeZone: 'UTC' }), left: at(d.getTime()) })
  }
  return { months, at: (iso: string) => at(ms(iso)) }
}

/** True when the person asked for less motion, or the page cannot tell. Charts and counters then show their final state at once. */
export const stillMotion = () => typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
