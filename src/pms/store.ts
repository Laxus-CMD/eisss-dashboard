// One in-browser copy of the sample data. Changes are kept in this browser until reset.
import { useSyncExternalStore } from 'react'
import { sampleData, TODAY, type Audit, type Db } from './model'
import { AUDIT_CAP, parseSaved, serialize } from './persist'

/** The key keeps its old name so data saved before versioning is found and migrated. */
const KEY = 'eiss-pms.sample.v1'
/** Counts saves across tabs. Another tab that sees it rise reloads before its next change. */
const REV = `${KEY}.rev`
const BACKUP = `${KEY}.backup`
const listeners = new Set<() => void>()

const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); return true } catch { return false } }

/** A message to show once the app is up, when saved data could not be used. */
let notice = ''

function load(): Db {
  const saved = read(KEY)
  if (!saved) return sampleData()
  const db = parseSaved(saved, sampleData())
  if (db) return db
  // Keep what could not be read, so nothing is lost for good, and start from the sample.
  write(BACKUP, saved)
  notice = 'Saved data from an older or newer version could not be opened. A copy was kept and the sample was restored.'
  return sampleData()
}

let db = load()
let rev = Number(read(REV) ?? 0)
let n = Date.now() % 100000

export const uid = (prefix: string) => `${prefix}${(++n).toString(36)}${Math.random().toString(36).slice(2, 5)}`
const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn) }
const emit = () => listeners.forEach((fn) => fn())

/** Saves the database. When storage is full it drops older audit entries and tries again, then says so. */
function save() {
  if (write(KEY, serialize(db)) && write(REV, String(rev))) return
  if (db.audit.length > 200) {
    db = { ...db, audit: db.audit.slice(0, 200) }
    if (write(KEY, serialize(db)) && write(REV, String(rev))) return toast('Storage was nearly full, so older audit entries were removed.')
  }
  toast('Changes are not being saved. This browser\'s storage is full or blocked, so they will be lost on reload.')
}

/** Picks up a newer copy saved by another tab, so a change here never overwrites one made there. */
function catchUp() {
  const theirs = Number(read(REV) ?? 0)
  if (theirs <= rev) return false
  const saved = read(KEY)
  const next = saved ? parseSaved(saved, sampleData()) : null
  rev = theirs
  if (next) { db = next; return true }
  return false
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === REV && catchUp()) { emit(); toast('Updated with changes made in another tab.') }
  })
}

export const useDb = () => useSyncExternalStore(subscribe, () => db)
export const getDb = () => db

/** The clock of the sample world, so dates line up with the sample records. */
export const now = () => `${TODAY}T${new Date().toTimeString().slice(0, 8)}`

export interface Change { action: string; type: string; refId: string; ref: string; old?: Record<string, unknown> | null; new?: Record<string, unknown> | null }

/** Every change goes through here, with its audit entry. */
export function commit(change: Change | null, fn: (d: Db) => void) {
  catchUp()
  const next = structuredClone(db)
  fn(next)
  if (change) {
    // A sample app has no real address to record.
    const entry: Audit = { id: uid('aud'), at: now(), userId: next.currentUserId, ip: 'sample', old: null, new: null, ...change } as Audit
    next.audit.unshift(entry)
    if (next.audit.length > AUDIT_CAP) next.audit.length = AUDIT_CAP
  }
  db = next
  rev++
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
export const currentToast = () => toastText

if (notice) toast(notice)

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
