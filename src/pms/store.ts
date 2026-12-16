// One in-browser copy of the sample data. Changes are kept in this browser until reset.
import { useMemo, useSyncExternalStore } from 'react'
import { sampleData, type Audit, type Db } from './model'
import { tasksDemo } from './sample'
import { today } from './clock'
import { AUDIT_CAP, browserStorage, parseSaved, serialize, type DataSource } from './persist'

/** The key keeps its old name so data saved before versioning is found and migrated. */
const KEY = 'eiss-pms.sample.v1'
/** Counts saves across tabs. Another tab that sees it rise reloads before its next change. */
const REV = `${KEY}.rev`
const BACKUP = `${KEY}.backup`
const listeners = new Set<() => void>()

const source: DataSource = browserStorage
const read = (k: string) => source.read(k)
const write = (k: string, v: string) => source.write(k, v)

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

source.watch((key) => { if (key === REV && catchUp()) { emit(); toast('Updated with changes made in another tab.') } })

export const useDb = () => useSyncExternalStore(subscribe, () => db)
export const getDb = () => db

/** The clock of the sample world, so dates line up with the sample records. */
export const now = () => `${today()}T${new Date().toTimeString().slice(0, 8)}`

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

/** Starts again from the full sample, or from the small Tasks demo. */
export function resetSample(kind: 'full' | 'tasks' = 'full') {
  const keepUser = db.currentUserId
  db = kind === 'tasks' ? tasksDemo() : sampleData()
  if (db.users.some((u) => u.id === keepUser)) db.currentUserId = keepUser
  // The fresh sample starts its audit log with who reset it.
  commit({ action: 'reset', type: 'Sample data', refId: 'sample', ref: kind === 'tasks' ? 'Tasks demo' : 'Sample data', old: null, new: null }, () => {})
}

/** Records of one table by id, built once per version of that table. Every commit makes new tables, so this never goes stale. */
const indexes = new WeakMap<readonly { id: string }[], Map<string, unknown>>()
export function byId<T extends { id: string }>(list: readonly T[]): Map<string, T> {
  let m = indexes.get(list) as Map<string, T> | undefined
  if (!m) { m = new Map(list.map((x) => [x.id, x])); indexes.set(list, m) }
  return m
}

/** Who is viewing and what they may do. `can` keeps its identity until the data changes, so memos that depend on it hold. */
export function useSession() {
  const d = useDb()
  return useMemo(() => {
    const user = byId(d.users).get(d.currentUserId) ?? d.users[0]!
    const role = byId(d.roles).get(user.roleId)
    const perms = new Set(role?.permissions ?? [])
    const can = (perm: string) => perms.has('super.users') || perms.has(perm)
    const employee = user.employeeId ? byId(d.employees).get(user.employeeId) : undefined
    return { user, role, can, employee, db: d }
  }, [d])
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
  user: (d: Db, id: string) => byId(d.users).get(id)?.name ?? '—',
  emp: (d: Db, id: string) => { const e = byId(d.employees).get(id); return e ? `${e.firstName} ${e.lastName}` : '—' },
  customer: (d: Db, id: string) => byId(d.customers).get(id)?.name ?? '—',
  vendor: (d: Db, id: string) => byId(d.vendors).get(id)?.name ?? '—',
  project: (d: Db, id: string) => byId(d.projects).get(id)?.name ?? '—',
  wo: (d: Db, id: string) => byId(d.projects).get(id)?.woNumber ?? '—',
  item: (d: Db, id: string) => byId(d.items).get(id)?.name ?? '—',
  cc: (d: Db, id: string) => byId(d.costCenters).get(id)?.code ?? '—',
  account: (d: Db, id: string) => { const a = byId(d.accounts).get(id); return a ? `${a.code} ${a.name}` : '—' },
  category: (d: Db, id: string) => byId(d.categories).get(id)?.name ?? '—',
  phase: (id: string) => ({ ph1: 'Engineering/Planning', ph2: 'Site Implementation', ph3: 'Report', ph4: 'Warranty', ph5: 'Unit 1 Outage', ph6: 'Unit 2 Outage' })[id] ?? id,
}
