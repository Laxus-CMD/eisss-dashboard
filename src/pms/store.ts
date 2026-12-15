// One in-browser copy of the sample data. Changes are kept in this browser until reset.
import { useSyncExternalStore } from 'react'
import { sampleData, TODAY, type Audit, type Db } from './model'

const KEY = 'eiss-pms.sample.v1'
const listeners = new Set<() => void>()

function load(): Db {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return JSON.parse(saved) as Db
  } catch { /* fall back to fresh sample data */ }
  return sampleData()
}

let db = load()
let n = Date.now() % 100000

export const uid = (prefix: string) => `${prefix}${(++n).toString(36)}${Math.random().toString(36).slice(2, 5)}`
const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn) }
const emit = () => listeners.forEach((fn) => fn())
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* storage full or blocked: changes last for this visit */ }
}

export const useDb = () => useSyncExternalStore(subscribe, () => db)
export const getDb = () => db

/** The clock of the sample world, so dates line up with the sample records. */
export const now = () => `${TODAY}T${new Date().toTimeString().slice(0, 8)}`

export interface Change { action: string; type: string; refId: string; ref: string; old?: Record<string, unknown> | null; new?: Record<string, unknown> | null }

/** Every change goes through here, with its audit entry. */
export function commit(change: Change | null, fn: (d: Db) => void) {
  const next = structuredClone(db)
  fn(next)
  if (change) {
    const entry: Audit = { id: uid('aud'), at: now(), userId: next.currentUserId, ip: '10.0.1.24', old: null, new: null, ...change } as Audit
    next.audit.unshift(entry)
  }
  db = next
  save()
  emit()
}

export function resetSample() {
  const keepUser = db.currentUserId
  db = sampleData()
  if (db.users.some((u) => u.id === keepUser)) db.currentUserId = keepUser
  // The fresh sample starts its audit log with who reset it.
  commit({ action: 'reset', type: 'Sample data', refId: 'sample', ref: 'Sample data', old: null, new: null }, () => {})
}

export function useSession() {
  const d = useDb()
  const user = d.users.find((u) => u.id === d.currentUserId) ?? d.users[0]!
  const role = d.roles.find((r) => r.id === user.roleId)
  const perms = new Set(role?.permissions ?? [])
  const can = (perm: string) => perms.has('super.users') || perms.has(perm)
  const employee = d.employees.find((e) => e.id === user.employeeId)
  return { user, role, can, employee, db: d }
}

export function switchUser(id: string) {
  commit(null, (d) => { d.currentUserId = id })
}

// Short messages after an action, read out by screen readers.
let toastText = ''
let toastTimer = 0
export function toast(text: string) {
  toastText = text
  clearTimeout(toastTimer)
  emit()
  toastTimer = window.setTimeout(() => { toastText = ''; emit() }, 3800)
}
export const useToast = () => useSyncExternalStore(subscribe, () => toastText)

// Names for ids.
export const nameOf = {
  user: (d: Db, id: string) => d.users.find((u) => u.id === id)?.name ?? '—',
  emp: (d: Db, id: string) => { const e = d.employees.find((x) => x.id === id); return e ? `${e.firstName} ${e.lastName}` : '—' },
  customer: (d: Db, id: string) => d.customers.find((c) => c.id === id)?.name ?? '—',
  vendor: (d: Db, id: string) => d.vendors.find((v) => v.id === id)?.name ?? '—',
  project: (d: Db, id: string) => d.projects.find((p) => p.id === id)?.name ?? '—',
  wo: (d: Db, id: string) => d.projects.find((p) => p.id === id)?.woNumber ?? '—',
  item: (d: Db, id: string) => d.items.find((i) => i.id === id)?.name ?? '—',
  cc: (d: Db, id: string) => d.costCenters.find((c) => c.id === id)?.code ?? '—',
  account: (d: Db, id: string) => { const a = d.accounts.find((x) => x.id === id); return a ? `${a.code} ${a.name}` : '—' },
  category: (d: Db, id: string) => d.categories.find((c) => c.id === id)?.name ?? '—',
  phase: (id: string) => ({ ph1: 'Engineering/Planning', ph2: 'Site Implementation', ph3: 'Report', ph4: 'Warranty', ph5: 'Unit 1 Outage', ph6: 'Unit 2 Outage' })[id] ?? id,
}
