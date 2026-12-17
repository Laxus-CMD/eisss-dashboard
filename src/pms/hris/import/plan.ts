// What an import will do before anything is saved: who is new, who is already here and what would change.
import type { Db } from '../../model'
import { blankDraft, draftOf, nextNumber, people, tidy, validate, type Errors } from '../rules'
import type { Draft, Person } from '../types'
import type { Incoming } from './form'

export interface Planned { key: string; sources: string[]; from: Incoming['from']; draft: Draft; targetId?: string; changes: string[]; notes: string[] }

export const FIELD_NAMES: Record<keyof Draft, string> = {
  firstName: 'First name', lastName: 'Last name', middleName: 'Middle name', suffix: 'Suffix', position: 'Position', email: 'Email', phone: 'Contact number', number: 'Employee number', photo: 'Photo', gender: 'Gender', birthdate: 'Birthdate', birthplace: 'Place of birth',
  civilStatus: 'Civil status', spouse: 'Name of spouse', children: 'Number of children', homeAddress: 'Home address', permanentAddress: 'Permanent address', departmentId: 'Department', employment: 'Employment type', hired: 'Date hired', contractEnd: 'End of contract',
  status: 'Work status', leftOn: 'Last day', leftReason: 'Reason of separation', education: 'Education', work: 'Work experience', trainings: 'Trainings', papers: '201 file papers',
}
/** The names of the fields that differ. Personal details themselves stay out of the audit log. */
export const changed = (a: Draft, b: Draft) => (Object.keys(FIELD_NAMES) as (keyof Draft)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => FIELD_NAMES[k])

const plain = (s: string | undefined) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
type Who = Pick<Partial<Draft>, 'number' | 'firstName' | 'lastName' | 'birthdate'>
/** The same employee number, or the same full name with no birthdate that says otherwise. */
export function samePerson(a: Who, b: Who) {
  if (a.number && b.number) return plain(a.number) === plain(b.number)
  if (!plain(a.lastName) || plain(a.lastName) !== plain(b.lastName) || plain(a.firstName) !== plain(b.firstName)) return false
  return !a.birthdate || !b.birthdate || a.birthdate === b.birthdate
}

/** Adds rows from `more` to `list`. A row about the same thing fills in or updates the one already there. Nothing is removed. */
function mergeRows<T extends object>(list: T[], more: T[], id: (x: T) => string): T[] {
  const out = list.map((x) => ({ ...x }))
  for (const x of more) {
    const at = out.find((y) => plain(id(y)) === plain(id(x)))
    if (at) { for (const [k, v] of Object.entries(x)) if (v !== '' && k !== 'id') (at as Record<string, unknown>)[k] = v }
    // Each source numbers its own rows from zero, so a joined list numbers them again.
    else out.push('id' in x ? { ...x, id: `in${out.length}` } : { ...x })
  }
  return out
}
/** Puts what was read over what is there. An empty answer never clears one that is already filled in. */
export function merge(base: Draft, data: Partial<Draft>): Draft {
  const out = structuredClone(base)
  for (const [k, v] of Object.entries(data)) if (v !== '' && v !== null && v !== undefined && !Array.isArray(v) && typeof v !== 'object') (out as unknown as Record<string, unknown>)[k] = v
  // The forms print a middle initial. It does not replace a full middle name.
  if (base.middleName && data.middleName && data.middleName.length === 1) out.middleName = base.middleName
  out.education = mergeRows(base.education, data.education ?? [], (x) => x.level)
  out.work = mergeRows(base.work, data.work ?? [], (x) => `${x.company}${x.position && base.work.filter((w) => plain(w.company) === plain(x.company)).length > 1 ? x.position : ''}`)
  out.trainings = mergeRows(base.trainings, data.trainings ?? [], (x) => x.title)
  out.papers = { ...base.papers, ...data.papers }
  return out
}

export function plan(incoming: Incoming[], db: Db): Planned[] {
  const everyone = people(db), out: Planned[] = []
  const draftFor = (p: Person) => ({ ...draftOf(p), number: p.f.number || nextNumber(db, out.map((x) => x.draft.number)) })
  incoming.forEach((x, i) => {
    // Two papers about one person, such as both forms, make one record.
    const twin = out.find((y) => samePerson(y.draft, x.data))
    if (twin) { twin.draft = tidy(merge(twin.draft, x.data)); twin.sources.push(x.source); twin.notes.push(...x.notes); return }
    const there = everyone.find((p) => samePerson({ ...p.e, number: p.f.number, birthdate: p.f.birthdate }, x.data))
    const base = there ? draftFor(there) : { ...blankDraft(), number: x.data.number || nextNumber(db, out.map((y) => y.draft.number)) }
    out.push({ key: `${i}`, sources: [x.source], from: x.from, draft: tidy(merge(base, x.data)), targetId: there?.id, changes: [], notes: [...x.notes] })
  })
  for (const p of out) { const before = everyone.find((x) => x.id === p.targetId); p.changes = before ? changed(draftOf(before), p.draft) : [] }
  return out
}

/** What stops this row from being saved, against the records there are and the rest of the same import. */
export function problemsOf(p: Planned, all: Planned[], db: Db): Errors {
  const e = validate(p.draft, db, p.targetId)
  const twin = (f: (d: Draft) => string) => !!f(p.draft) && all.some((x) => x !== p && f(x.draft).trim().toLowerCase() === f(p.draft).trim().toLowerCase())
  if (twin((d) => d.number)) e.number = 'Another row has the same employee number.'
  if (twin((d) => d.email)) e.email = 'Another row has the same email.'
  return e
}
