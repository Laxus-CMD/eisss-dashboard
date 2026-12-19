// The pages a person opened last, newest first, so search can offer the way back.
import { storage } from './lib'

const KEY = 'eisss.recent'
const KEEP = 6

export function recentPages(): string[] {
  try { const v = JSON.parse(storage.get(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] }
}
export function visited(page: string) {
  storage.set(KEY, JSON.stringify([page, ...recentPages().filter((p) => p !== page)].slice(0, KEEP)))
}
