// How the sample database is kept in localStorage: versioned, checked on load and migrated forward.
import type { CostCenter, Db, Employee, Role } from './model'
import { today } from './clock'
import { HR_ROLE, hrRole, hrSample, timeSample } from './hris/sample'
import type { HrFile } from './hris/types'

/** Bump when the shape of Db changes, and add a step to MIGRATIONS that brings the previous version up. */
export const SCHEMA_VERSION = 5
/** The audit log keeps this many newest entries, so it cannot fill the browser's storage on its own. */
export const AUDIT_CAP = 2000

export interface Saved { v: number; db: Db }

const rows = <T,>(x: unknown) => (Array.isArray(x) ? (x as T[]) : [])

/** Each step takes data at version n and returns it at version n + 1. */
const MIGRATIONS: Record<number, (d: Record<string, unknown>) => Record<string, unknown>> = {
  // Version 1 saved the database bare, before numbering series. Nothing to change in the records themselves.
  1: (d) => ({ ...d, seq: d.seq ?? {} }),
  // Version 3 lets Project Managers add and edit their projects' milestones.
  2: (d) => ({ ...d, roles: Array.isArray(d.roles) ? d.roles.map((r: { name?: string; permissions?: string[] }) => (r?.name === 'Project Manager' && Array.isArray(r.permissions) ? { ...r, permissions: [...new Set([...r.permissions, 'milestones.create', 'milestones.edit'])] } : r)) : d.roles }),
  // Version 4 adds the HRIS: a role for it, and 201 files for the sample people still on the list.
  3: (d) => ({
    ...d,
    roles: !Array.isArray(d.roles) || rows<Role>(d.roles).some((r) => r?.name === HR_ROLE) ? d.roles : [...rows<Role>(d.roles), hrRole()],
    hrFiles: d.hrFiles ?? hrSample(rows<Employee>(d.employees), rows<CostCenter>(d.costCenters)),
  }),
  // Version 5 adds time records, with sample times for the sample people. The work schedule comes from the sample settings.
  4: (d) => ({ ...d, attendance: d.attendance ?? timeSample(rows<HrFile>(d.hrFiles), today()) }),
}

const kind = (x: unknown) => (Array.isArray(x) ? 'array' : x === null ? 'null' : typeof x)

/**
 * Reads what was saved. Returns the database at the current version, or null when it cannot be used:
 * not JSON, from a newer version of the app, or with a table of the wrong kind.
 * A table the saved data does not have yet (added in a later version) starts empty, or from the sample for settings.
 */
export function parseSaved(text: string, fresh: Db): Db | null {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return null }
  if (kind(raw) !== 'object') return null
  const wrapped = raw as Partial<Saved>
  let v = typeof wrapped.v === 'number' && kind(wrapped.db) === 'object' ? wrapped.v : 1
  let d = (v === 1 && !('db' in (raw as object)) ? raw : wrapped.db) as Record<string, unknown>
  if (v > SCHEMA_VERSION) return null
  for (; v < SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v]
    if (!step) return null
    d = step(d)
  }
  const out: Record<string, unknown> = { ...d }
  for (const [k, value] of Object.entries(fresh)) {
    if (!(k in d)) out[k] = Array.isArray(value) ? [] : value
    else if (kind(d[k]) !== kind(value)) return null
  }
  const db = out as unknown as Db
  if (!db.users.some((u) => u.id === db.currentUserId)) db.currentUserId = db.users[0]?.id ?? fresh.currentUserId
  if (!db.users.length) return null
  return db
}

export const serialize = (db: Db) => JSON.stringify({ v: SCHEMA_VERSION, db } satisfies Saved)

/**
 * Where the store keeps its data. The browser's localStorage today. A server API can take its place later
 * without changing the store's callers: read and write text by key, and report changes made elsewhere.
 */
export interface DataSource {
  read(key: string): string | null
  /** False when the write failed, for example because storage is full or blocked. */
  write(key: string, value: string): boolean
  /** Calls back with the key when another copy of the app (another tab) changed it. */
  watch(onChange: (key: string) => void): void
}

export const browserStorage: DataSource = {
  read: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  write: (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } },
  watch: (fn) => { if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key) fn(e.key) }) },
}
