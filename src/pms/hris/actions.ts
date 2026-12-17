// Saving employee records. Each change lands on the employee and the 201 file together, with one audit entry.
import { today } from '../clock'
import { commit, uid } from '../store'
import type { Db } from '../model'
import { changed, type Planned } from './import/plan'
import { draftOf, fullName, people, tidy } from './rules'
import type { Draft, HrFile, HrForms, Person } from './types'

/** Writes a draft into the database. Creates the employee when there is no id. */
function write(db: Db, draft: Draft, id?: string): string {
  const { firstName, lastName, position, email, phone, ...file } = tidy(draft)
  const employeeId = id ?? uid('emp'), own = { firstName, lastName, position, email, phone, archived: file.status === 'Left' }
  const e = db.employees.find((x) => x.id === employeeId)
  if (e) Object.assign(e, own)
  else db.employees.push({ id: employeeId, isProjectManager: false, isProponent: false, ...own })
  const i = db.hrFiles.findIndex((f) => f.employeeId === employeeId), was = db.hrFiles[i]
  const next: HrFile = { ...file, id: was?.id ?? uid('hrf'), employeeId, createdAt: was?.createdAt ?? today(), work: file.work.map((w) => (w.id.startsWith('in') ? { ...w, id: uid('wrk') } : w)), trainings: file.trainings.map((t) => (t.id.startsWith('in') ? { ...t, id: uid('trn') } : t)) }
  if (was) db.hrFiles[i] = next
  else db.hrFiles.push(next)
  return employeeId
}

/** The audit log says which fields changed, not what they say. It is read by people who may not see employee records. */
export function savePerson(draft: Draft, before?: Person): string {
  const clean = tidy(draft), name = fullName(clean)
  let id = before?.id
  const fields = before ? changed(draftOf(before), clean) : []
  if (before && before.hasFile && !fields.length) return before.id
  commit({ action: before ? 'update' : 'create', type: 'Employee record', refId: before?.id ?? clean.number, ref: `${clean.number} ${name}`, old: null, new: before ? { changed: fields.join(', ') || 'Opened a 201 file' } : { number: clean.number, position: clean.position } }, (d) => { id = write(d, clean, before?.id) })
  return id!
}

export function saveImport(rows: Planned[]) {
  const added = rows.filter((r) => !r.targetId).length
  commit({ action: 'import', type: 'Employee record', refId: uid('imp'), ref: `${rows.length} employee${rows.length === 1 ? '' : 's'}`, old: null, new: { added, updated: rows.length - added } }, (d) => { for (const r of rows) write(d, r.draft, r.targetId) })
}

/** Removes the employee and the 201 file. Callers check `ties` first. */
export function removePerson(p: Person) {
  commit({ action: 'delete', type: 'Employee record', refId: p.id, ref: `${p.f.number} ${fullName(p.e)}`.trim(), old: { number: p.f.number, position: p.e.position }, new: null }, (d) => {
    d.employees = d.employees.filter((e) => e.id !== p.id)
    d.hrFiles = d.hrFiles.filter((f) => f.employeeId !== p.id)
    d.attendance = d.attendance.filter((t) => t.employeeId !== p.id)
  })
}

export function saveForms(next: HrForms) {
  commit({ action: 'update', type: 'HR forms', refId: 'hrForms', ref: 'Company details on forms', old: null, new: { company: next.company, document: next.docNumber, revision: next.revision, rules: next.rules.length } }, (d) => { d.hrForms = next })
}

/** The record as it is now, by employee id. */
export const personById = (db: Db, id: string) => people(db).find((p) => p.id === id)
