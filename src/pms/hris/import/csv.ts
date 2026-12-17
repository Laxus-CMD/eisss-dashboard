// Employee records as a spreadsheet: one row per person, the same columns out and in.
import type { Db } from '../../model'
import { readDate } from '../dates'
import { blankDraft, draftOf } from '../rules'
import { CIVIL, EMPLOYMENT, GENDERS, LEVELS, PAPERS, STATUSES, type Draft, type Person } from '../types'
import type { Incoming } from './form'

/** One column: its heading, what to write and how to read it. `set` gives back what is wrong, if anything. */
interface Column { head: string; get: (d: Draft, db: Db) => string; set: (d: Partial<Draft>, text: string, db: Db) => string | void }
type TextKey = { [K in keyof Draft]: Draft[K] extends string ? (string extends Draft[K] ? K : never) : never }[keyof Draft]

const text = (head: string, k: TextKey): Column => ({ head, get: (d) => d[k], set: (d, t) => { d[k] = t } })
const date = (head: string, k: TextKey): Column => ({ head, get: (d) => d[k], set: (d, t) => { const v = readDate(t); if (!v) return `${head} "${t}" is not a date`; d[k] = v } })
const choice = <K extends 'gender' | 'civilStatus' | 'employment' | 'status'>(head: string, k: K, list: readonly Draft[K][]): Column => ({
  head, get: (d) => d[k], set: (d, t) => { const v = list.find((x) => x.toLowerCase() === t.toLowerCase()); if (!v) return `${head} "${t}" is not one of ${list.join(', ')}`; d[k] = v },
})
/** Spreadsheets drop the first zero of a mobile number. */
const phone: Column = { head: 'Contact number', get: (d) => d.phone, set: (d, t) => { d.phone = /^9\d{9}$/.test(t) ? `0${t}` : t } }

const BASE: Column[] = [
  text('Employee no.', 'number'), text('Last name', 'lastName'), text('First name', 'firstName'), text('Middle name', 'middleName'), text('Suffix', 'suffix'), text('Position', 'position'),
  {
    head: 'Department', get: (d, db) => db.costCenters.find((c) => c.id === d.departmentId)?.name ?? '',
    set: (d, t, db) => { const c = db.costCenters.find((x) => [x.name, x.code].some((n) => n.toLowerCase() === t.toLowerCase())); if (!c) return `Department "${t}" is not in Cost Centers`; d.departmentId = c.id },
  },
  choice('Employment type', 'employment', EMPLOYMENT), date('Date hired', 'hired'), date('End of contract', 'contractEnd'), choice('Work status', 'status', STATUSES), date('Last day', 'leftOn'), text('Reason of separation', 'leftReason'),
  date('Birthdate', 'birthdate'), text('Place of birth', 'birthplace'), choice('Gender', 'gender', GENDERS), choice('Civil status', 'civilStatus', CIVIL), text('Name of spouse', 'spouse'),
  { head: 'No. of children', get: (d) => (d.children === null ? '' : String(d.children)), set: (d, t) => { if (!/^\d{1,2}$/.test(t)) return `No. of children "${t}" is not a number`; d.children = Number(t) } },
  phone, text('Email', 'email'), text('Home address', 'homeAddress'), text('Permanent address', 'permanentAddress'),
  ...LEVELS.flatMap((level) => (['school', 'course', 'year'] as const).map((k): Column => ({
    head: `${level} ${k}`, get: (d) => d.education.find((x) => x.level === level)?.[k] ?? '',
    set: (d, t) => { d.education ??= []; let row = d.education.find((x) => x.level === level); if (!row) { row = { level, school: '', course: '', year: '' }; d.education.push(row) } row[k] = t },
  }))),
  ...PAPERS.map((p): Column => ({ head: `${p.name} received`, get: (d) => d.papers[p.id] ?? '', set: (d, t) => { const v = readDate(t); if (!v) return `${p.name} received "${t}" is not a date`; d.papers = { ...d.papers, [p.id]: v } } })),
]
const WORK = ['company', 'address', 'position', 'from', 'to', 'reason'] as const, TRAINING = ['title', 'by', 'date'] as const
const jobs = (i: number) => WORK.map((k): Column => ({
  head: `Work ${i + 1} ${k}`, get: (d) => d.work[i]?.[k] ?? '',
  set: (d, t) => { d.work ??= []; let w = d.work.find((x) => x.id === `in${i}`); if (!w) { w = { id: `in${i}`, company: '', address: '', position: '', from: '', to: '', reason: '' }; d.work.push(w) } w[k] = t },
}))
const courses = (i: number) => TRAINING.map((k): Column => ({
  head: `Training ${i + 1} ${k}`, get: (d) => d.trainings[i]?.[k] ?? '',
  set: (d, t) => { d.trainings ??= []; let w = d.trainings.find((x) => x.id === `in${i}`); if (!w) { w = { id: `in${i}`, title: '', by: '', date: '' }; d.trainings.push(w) } w[k] = t },
}))
/** As many work and training columns as the fullest record needs, and at least three of each, as on the paper form. */
const columns = (work = 3, trainings = 3) => [...BASE, ...Array.from({ length: work }, (_, i) => jobs(i)).flat(), ...Array.from({ length: trainings }, (_, i) => courses(i)).flat()]

export function toSheet(list: Person[], db: Db): { head: string[]; rows: string[][] } {
  const most = (k: 'work' | 'trainings') => Math.max(3, ...list.map((p) => p.f[k].length))
  const cols = columns(most('work'), most('trainings'))
  return { head: cols.map((c) => c.head), rows: list.map((p) => { const d = draftOf(p); return cols.map((c) => c.get(d, db)) }) }
}
/** The headings with one made-up row, to show how each column is written. */
export function template(db: Db): { head: string[]; rows: string[][] } {
  const cols = columns()
  const d: Draft = {
    ...blankDraft(), lastName: 'Santos', firstName: 'Juana', middleName: 'Reyes', position: 'Technician', departmentId: db.costCenters[0]?.id ?? '', employment: 'Contractual', hired: '2026-01-05', contractEnd: '2026-12-31', birthdate: '1998-03-14', birthplace: 'Lipa City',
    gender: 'Female', civilStatus: 'Single', children: 0, phone: '0917 000 0000', email: 'juana.santos@company.example', homeAddress: '12 Mabini Street, Lipa City', permanentAddress: '12 Mabini Street, Lipa City', education: [{ level: 'Secondary', school: 'Lipa National High School', course: '', year: '2014' }],
  }
  return { head: cols.map((c) => c.head), rows: [cols.map((c) => c.get(d, db))] }
}

/** Splits CSV text into rows. Quoted cells may hold commas, quotes and line breaks. Also reads the semicolons and tabs some spreadsheets use. */
export function parseCsv(raw: string): string[][] {
  const s = raw.replace(/^\uFEFF/, ''), first = s.split(/\r?\n/, 1)[0] ?? ''
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0]!
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  const endCell = () => { row.push(cell.trim()); cell = '' }, endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = [] }
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"' && !cell.trim()) { cell = ''; quoted = true }
    else if (c === sep) endCell()
    else if (c === '\n') endRow()
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) endRow()
  return rows
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export const MAX_ROWS = 1000
export function fromCsv(raw: string, source: string, db: Db): { rows: Incoming[]; ignored: string[]; cut: number } {
  const [head = [], ...body] = parseCsv(raw)
  const count = (word: string) => Math.max(3, ...head.map((h) => Number(new RegExp(`^${word}(\\d{1,2})[a-z]`).exec(key(h))?.[1] ?? 0)))
  const byKey = new Map(columns(count('work'), count('training')).map((c) => [key(c.head), c]))
  const cols = head.map((h) => byKey.get(key(h)))
  if (!cols.some((c) => c?.head === 'Last name') && !cols.some((c) => c?.head === 'Employee no.')) throw new Error('The columns do not match. Download the template to see the headings this needs.')
  const rows = body.slice(0, MAX_ROWS).map((cells, i): Incoming => {
    const data: Partial<Draft> = {}, notes: string[] = []
    // The export puts a quote mark before text a spreadsheet could take for a formula.
    cols.forEach((c, k) => { const t = (cells[k] ?? '').replace(/^'(?=[=+\-@])/, ''); const bad = c && t ? c.set(data, t, db) : undefined; if (bad) notes.push(bad) })
    return { source: `${source}, row ${i + 2}`, from: 'csv', data, notes }
  })
  return { rows, ignored: head.filter((h, i) => h && !cols[i]), cut: Math.max(0, body.length - MAX_ROWS) }
}
