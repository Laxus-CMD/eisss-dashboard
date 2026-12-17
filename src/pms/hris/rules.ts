// Rules of the HRIS: names, ages, length of service, what a 201 file still needs and what a record must satisfy.
import { daysBetween } from '../../lib'
import { today } from '../clock'
import type { Db } from '../model'
import { readDate, realDate } from './dates'
import { LEVELS, PAPERS, type Draft, type Education, type HrFile, type Level, type PaperId, type Person } from './types'

export { readDate }

// ---------- People ----------

export const blankFile = (employeeId: string): HrFile => ({
  id: '', employeeId, number: '', middleName: '', suffix: '', photo: '', gender: '', birthdate: '', birthplace: '', civilStatus: '', spouse: '', children: null, homeAddress: '', permanentAddress: '',
  departmentId: '', employment: '', hired: '', contractEnd: '', status: 'Active', leftOn: '', leftReason: '', education: [], work: [], trainings: [], papers: {}, createdAt: '',
})

/** Everyone with their 201 file, by last name. People who left are archived as employees but stay here. */
export function people(db: Db): Person[] {
  const files = new Map(db.hrFiles.map((f) => [f.employeeId, f]))
  return db.employees.filter((e) => !e.archived || files.has(e.id))
    .map((e) => ({ id: e.id, e, f: files.get(e.id) ?? blankFile(e.id), hasFile: files.has(e.id) }))
    .sort((a, b) => a.e.lastName.localeCompare(b.e.lastName) || a.e.firstName.localeCompare(b.e.firstName))
}
export const current = (p: Person) => p.f.status !== 'Left'

type Named = { firstName: string; lastName: string; middleName?: string; suffix?: string }
/** "Leo D. Santos Jr." as the forms print it. */
export const fullName = (n: Named) => [n.firstName, n.middleName ? `${[...n.middleName][0]}.` : '', n.lastName, n.suffix].filter(Boolean).join(' ')
export const personName = (p: Pick<Person, 'e' | 'f'>) => fullName({ firstName: p.e.firstName, lastName: p.e.lastName, middleName: p.f.middleName, suffix: p.f.suffix })
/** "Santos, Leo D." for lists read by last name. */
export const listName = (p: Person) => `${p.e.lastName}${p.f.suffix ? ` ${p.f.suffix}` : ''}, ${p.e.firstName}${p.f.middleName ? ` ${[...p.f.middleName][0]}.` : ''}`
export const departmentName = (db: Db, departmentId: string) => db.costCenters.find((c) => c.id === departmentId)?.name ?? ''

const SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/i
const INITIAL = /^\p{L}\.?$/u
const PARTICLE = /^(de|del|dela|delos|di|la|las|los|san|santa|sta\.?|sto\.?|van|von)$/i
/** Splits a name written on one line: "First M. Last", "Last, First M." or "First Last Jr.". */
export function splitName(text: string): { firstName: string; middleName: string; lastName: string; suffix: string } {
  const out = { firstName: '', middleName: '', lastName: '', suffix: '' }
  const take = (words: string[]) => { const i = words.findIndex((w, k) => k > 0 && SUFFIX.test(w)); if (i > 0) out.suffix = words[i]!; return words.filter((_, k) => k !== i) }
  const clean = text.replace(/\s+/g, ' ').trim()
  const [before = '', ...after] = clean.split(',').map((x) => x.trim())
  const rest = after.join(' ').split(' ').filter((w) => w && !SUFFIX.test(w))
  if (rest.length) {
    out.suffix = after.join(' ').split(' ').find((w) => SUFFIX.test(w)) ?? ''
    out.lastName = take(before.split(' ')).join(' ')
    if (rest.length > 1 && INITIAL.test(rest[rest.length - 1]!)) out.middleName = rest.pop()!.replace('.', '')
    return { ...out, firstName: rest.join(' ') }
  }
  const words = take(clean.replace(/,/g, ' ').split(' ').filter(Boolean))
  if (words.length < 2) return { ...out, firstName: words.join(' ') }
  // A lone initial marks where the first name stops and the last name starts.
  const mid = words.findIndex((w, i) => i > 0 && i < words.length - 1 && INITIAL.test(w))
  if (mid > 0) return { ...out, firstName: words.slice(0, mid).join(' '), middleName: words[mid]!.replace('.', ''), lastName: words.slice(mid + 1).join(' ') }
  let cut = words.length - 1
  while (cut > 1 && PARTICLE.test(words[cut - 1]!)) cut--
  return { ...out, firstName: words.slice(0, cut).join(' '), lastName: words.slice(cut).join(' ') }
}

// ---------- Dates ----------

const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) - (to.slice(8) < from.slice(8) ? 1 : 0)
export const age = (birthdate: string, on = today()) => (birthdate && birthdate <= on ? Math.floor(monthsBetween(birthdate, on) / 12) : null)
type Served = Pick<HrFile, 'hired' | 'leftOn' | 'status'>
export const serviceMonths = (f: Served) => { const to = f.status === 'Left' && f.leftOn ? f.leftOn : today(); return f.hired && f.hired <= to ? monthsBetween(f.hired, to) : null }
/** "3 yrs 2 mos" since the day they were hired. */
export function service(f: Served) {
  const n = serviceMonths(f)
  if (n === null) return ''
  const w = (k: number, one: string) => (k ? `${k} ${one}${k === 1 ? '' : 's'}` : '')
  return [w(Math.floor(n / 12), 'yr'), w(n % 12, 'mo')].filter(Boolean).join(' ') || 'Under a month'
}

// ---------- What the file holds ----------

export const highest = (list: readonly Education[]): Education | undefined => [...list].filter((x) => x.school.trim()).sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))[0]
/** The four boxes of the Employee Information Sheet. */
export const EIS_LEVELS = ['Elementary', 'Secondary', 'College', 'Vocational'] as const
export type EisLevel = (typeof EIS_LEVELS)[number]
export const toEisLevel: Record<Level, EisLevel> = { Primary: 'Elementary', Secondary: 'Secondary', Tertiary: 'College', Vocational: 'Vocational', Graduate: 'College' }
export const fromEisLevel: Record<EisLevel, Level> = { Elementary: 'Primary', Secondary: 'Secondary', College: 'Tertiary', Vocational: 'Vocational' }

export const onContract = (f: Pick<HrFile, 'employment'>) => f.employment === 'Contractual' || f.employment === 'Project-based'
/** Form A is for contractual employees only, so only they need it signed. */
export const papersFor = (f: Pick<HrFile, 'employment'>) => PAPERS.filter((p) => p.id !== 'pds' || f.employment === 'Contractual')

/** A photo kept in the record counts, as does a printed one in the folder. */
export const hasPaper = (f: Pick<HrFile, 'papers' | 'photo'>, id: PaperId) => !!f.papers[id] || (id === 'photo' && !!f.photo)

/** What a 201 file needs, and what is still missing. Optional boxes on the forms are not counted. */
export function checkFile({ e, f }: Pick<Person, 'e' | 'f'>) {
  const needs: [string, boolean][] = [
    ['Birthdate', !!f.birthdate], ['Place of birth', !!f.birthplace], ['Gender', !!f.gender], ['Civil status', !!f.civilStatus],
    ['Contact number', !!e.phone], ['Home address', !!f.homeAddress], ['Permanent address', !!f.permanentAddress],
    ['Department', !!f.departmentId], ['Employment type', !!f.employment], ['Date hired', !!f.hired], ['Education', !!highest(f.education)],
  ]
  if (f.civilStatus === 'Married') needs.push(['Name of spouse', !!f.spouse])
  if (onContract(f)) needs.push(['End of contract', !!f.contractEnd])
  for (const x of papersFor(f)) needs.push([x.name, hasPaper(f, x.id)])
  const missing = needs.filter(([, ok]) => !ok).map(([name]) => name)
  return { total: needs.length, done: needs.length - missing.length, missing, complete: !missing.length }
}

/** Contracts that end within `days`, or already ended while the person is still here. Soonest first. */
export const contractsEnding = (list: Person[], days = 60) => list.filter((p) => current(p) && onContract(p.f) && !!p.f.contractEnd && daysBetween(today(), p.f.contractEnd) <= days).sort((a, b) => a.f.contractEnd.localeCompare(b.f.contractEnd))

export interface Coming { person: Person; kind: 'birthday' | 'anniversary'; on: string; years: number }
/** Birthdays and work anniversaries in the next `days`. Someone born on February 29 has it on March 1 in a common year. */
export function comingUp(list: Person[], days = 30): Coming[] {
  const now = today(), thisYear = Number(now.slice(0, 4)), out: Coming[] = []
  for (const person of list.filter(current)) {
    for (const [kind, from] of [['birthday', person.f.birthdate], ['anniversary', person.f.hired]] as const) {
      if (!from) continue
      for (const y of [thisYear, thisYear + 1]) {
        const on = realDate(y, Number(from.slice(5, 7)), Number(from.slice(8, 10))) || `${y}-03-01`
        const left = daysBetween(now, on), years = y - Number(from.slice(0, 4))
        if (left >= 0 && left <= days && years > 0) out.push({ person, kind, on, years })
      }
    }
  }
  return out.sort((a, b) => a.on.localeCompare(b.on) || personName(a.person).localeCompare(personName(b.person)))
}

/** Other records that name this employee, in words. A person with any of these cannot be deleted. */
export function ties(db: Db, id: string): string[] {
  const n = (k: number, one: string) => (k ? [`${k} ${one}${k === 1 ? '' : 's'}`] : [])
  return [...n(db.projects.filter((p) => p.managerId === id || p.proponentId === id).length, 'project'), ...n(db.tasks.filter((t) => t.assigneeId === id).length, 'task'), ...n(db.users.filter((u) => u.employeeId === id).length, 'user account'), ...n(db.liqs.filter((l) => l.liquidatedFor === id).length, 'cash advance')]
}
/** Open work someone still holds, to hand over before they leave. */
export const openWork = (db: Db, id: string) => ({
  projects: db.projects.filter((p) => !p.archived && p.status !== 'Completed' && (p.managerId === id || p.proponentId === id)).length,
  tasks: db.tasks.filter((t) => t.assigneeId === id && t.status !== 'Completed').length,
})

// ---------- Drafts ----------

export function draftOf({ e, f }: Pick<Person, 'e' | 'f'>): Draft {
  const { id: _id, employeeId: _employee, createdAt: _created, ...file } = structuredClone(f)
  return { firstName: e.firstName, lastName: e.lastName, position: e.position, email: e.email, phone: e.phone, ...file }
}
export const blankDraft = (): Draft => draftOf({ e: { id: '', firstName: '', lastName: '', position: '', email: '', phone: '', isProjectManager: false, isProponent: false }, f: blankFile('') })

/** The next free number in the series EMP-0001. `taken` holds numbers given out but not saved yet. */
export function nextNumber(db: Db, taken: readonly string[] = []) {
  const top = Math.max(0, ...[...db.hrFiles.map((f) => f.number), ...taken].map((n) => Number(/^EMP-(\d{1,9})$/.exec(n)?.[1] ?? 0)))
  return `EMP-${String(top + 1).padStart(4, '0')}`
}

export type SectionId = 'personal' | 'employment' | 'background' | 'papers'
export type Errors = Partial<Record<string, string>>
const EMPLOYMENT_KEYS = ['position', 'number', 'hired', 'contractEnd', 'leftOn']
export const sectionOf = (key: string): SectionId => (EMPLOYMENT_KEYS.includes(key) ? 'employment' : /^(education|work|trainings)/.test(key) ? 'background' : 'personal')

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export function validate(d: Draft, db: Db, selfId?: string): Errors {
  const e: Errors = {}
  if (!d.firstName.trim()) e.firstName = 'First name is required.'
  if (!d.lastName.trim()) e.lastName = 'Last name is required.'
  if (!d.position.trim()) e.position = 'Position is required.'
  if (d.email.trim() && !EMAIL.test(d.email.trim())) e.email = 'Enter a valid email address.'
  else if (d.email.trim() && db.employees.some((x) => x.id !== selfId && same(x.email, d.email))) e.email = 'Another employee already has this email.'
  if (!d.number.trim()) e.number = 'Employee number is required.'
  else if (db.hrFiles.some((f) => f.employeeId !== selfId && same(f.number, d.number))) e.number = 'Another employee already has this number.'
  if (d.birthdate && d.birthdate > today()) e.birthdate = 'The birthdate is in the future.'
  else if (d.birthdate && (age(d.birthdate) ?? 0) < 15) e.birthdate = 'An employee must be at least 15.'
  else if (d.birthdate && d.hired && d.hired <= d.birthdate) e.hired = 'This is before the birthdate.'
  if (d.children !== null && !(Number.isInteger(d.children) && d.children >= 0 && d.children <= 30)) e.children = 'Enter a number from 0 to 30.'
  if (onContract(d) && d.contractEnd && d.hired && d.contractEnd < d.hired) e.contractEnd = 'This is before the date hired.'
  if (d.status === 'Left') {
    if (!d.leftOn) e.leftOn = 'Enter the last day of work.'
    else if (d.hired && d.leftOn < d.hired) e.leftOn = 'This is before the date hired.'
  }
  for (const x of d.education) if (x.year.trim() && !/^(19|20)\d{2}$/.test(x.year.trim())) e[`education.${x.level}`] = 'Enter the year as four digits.'
  d.work.forEach((w, i) => { if (!w.company.trim()) e[`work.${i}`] = 'Enter the company name or remove this row.' })
  d.trainings.forEach((t, i) => { if (!t.title.trim()) e[`trainings.${i}`] = 'Enter the title or remove this row.' })
  return e
}

/** Trims text and drops what no longer applies, such as a spouse once someone is single. */
export function tidy(d: Draft): Draft {
  const out = structuredClone(d), loose = out as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(loose)) if (typeof v === 'string') loose[k] = v.trim()
  out.middleName = out.middleName.replace(/\.$/, '')
  if (out.civilStatus === 'Single') out.spouse = ''
  if (!onContract(out)) out.contractEnd = ''
  if (out.status !== 'Left') { out.leftOn = ''; out.leftReason = '' }
  out.education = out.education.filter((x) => x.school.trim() || x.course.trim() || x.year.trim())
  for (const k of Object.keys(out.papers) as PaperId[]) if (!out.papers[k]) delete out.papers[k]
  return out
}
