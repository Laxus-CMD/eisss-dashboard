// HR reports: the same rows as a PDF to print and a CSV to work with.
import { daysBetween, formatDay } from '../../../lib'
import { today } from '../../clock'
import type { Db } from '../../model'
import { clip, Sheet, widthOf, wrap, type Page } from '../pdf/page'
import { checkFile, contractsEnding, current, departmentName, highest, listName, onContract, service } from '../rules'
import { EMPLOYMENT, type HrForms, type Person } from '../types'

export interface Report { id: string; name: string; note: string; wide?: boolean; head: string[]; widths: number[]; right?: number[]; rows: (list: Person[], db: Db) => string[][]; total?: (rows: string[][]) => string[] | null }
const day = (iso: string) => (iso ? formatDay(iso, { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const NONE = 'No department'

export const REPORTS: Report[] = [
  {
    id: 'list', name: 'Employee master list', note: 'Everyone, with position, department and how to reach them', wide: true,
    head: ['No.', 'Name', 'Position', 'Department', 'Type', 'Hired', 'Service', 'Contact', 'Email'], widths: [58, 104, 102, 100, 64, 62, 68, 72, 140],
    rows: (list, db) => list.map((p) => [p.f.number, listName(p), p.e.position, departmentName(db, p.f.departmentId), p.f.employment, day(p.f.hired), service(p.f), p.e.phone, p.e.email]),
  },
  {
    id: 'headcount', name: 'Headcount', note: 'People by department and employment type', head: ['Department', ...EMPLOYMENT, 'Not set', 'Total'], widths: [171, 58, 70, 66, 74, 42, 42], right: [1, 2, 3, 4, 5, 6],
    rows: (list, db) => {
      const deps = [...new Set(list.map((p) => departmentName(db, p.f.departmentId) || NONE))].sort((a, b) => Number(a === NONE) - Number(b === NONE) || a.localeCompare(b))
      return deps.map((d) => { const here = list.filter((p) => (departmentName(db, p.f.departmentId) || NONE) === d); return [d, ...[...EMPLOYMENT, ''].map((t) => String(here.filter((p) => p.f.employment === t).length)), String(here.length)] })
    },
    total: (rows) => ['Total', ...[1, 2, 3, 4, 5, 6].map((i) => String(rows.reduce((n, r) => n + Number(r[i]), 0)))],
  },
  {
    id: 'files', name: '201 file status', note: 'What each file still needs', head: ['No.', 'Name', 'Complete', 'Still missing'], widths: [62, 130, 56, 275],
    rows: (list) => list.map((p) => ({ p, c: checkFile(p) })).sort((a, b) => b.c.missing.length - a.c.missing.length).map(({ p, c }) => [p.f.number, listName(p), `${c.done} of ${c.total}`, c.missing.join(', ') || 'Nothing']),
  },
  {
    id: 'contracts', name: 'Contracts', note: 'Contractual and project-based staff by end date', head: ['No.', 'Name', 'Position', 'Type', 'Hired', 'Ends', 'Days left'], widths: [58, 118, 98, 76, 62, 62, 49], right: [6],
    rows: (list) => {
      const dated = contractsEnding(list, Infinity), open = list.filter((p) => current(p) && onContract(p.f) && !p.f.contractEnd)
      return [...dated, ...open].map((p) => [p.f.number, listName(p), p.e.position, p.f.employment, day(p.f.hired), day(p.f.contractEnd) || 'Not set', p.f.contractEnd ? String(daysBetween(today(), p.f.contractEnd)) : ''])
    },
  },
  {
    id: 'trainings', name: 'Trainings and seminars', note: 'Every training on file', head: ['Name', 'Training or seminar', 'Conducted by', 'Date'], widths: [130, 205, 128, 60],
    rows: (list) => list.flatMap((p) => p.f.trainings.map((t) => [listName(p), t.title, t.by, t.date])),
  },
  {
    id: 'education', name: 'Education', note: 'Highest level reached by each person', head: ['Name', 'Level', 'School', 'Degree or course', 'Year'], widths: [130, 62, 158, 135, 38],
    rows: (list) => list.map((p) => { const t = highest(p.f.education); return [listName(p), t?.level ?? 'Not on file', t?.school ?? '', t?.course ?? '', t?.year ?? ''] }),
  },
]

const SIZE = 8.5, LEAD = 11, PAD = 5
/** A report on as many pages as it needs. Long cells wrap to three lines. The heading row repeats on every page. */
export function reportPages(r: Report, rows: string[][], org: HrForms, scope: string): Page[] {
  const [w, h] = r.wide ? [841.9, 595.3] : [595.3, 841.9], left = 36, right = w - 36
  const k = (right - left) / r.widths.reduce((a, b) => a + b, 0), xs = r.widths.reduce<number[]>((a, x) => [...a, a[a.length - 1]! + x * k], [left])
  const room = (i: number) => xs[i + 1]! - xs[i]! - PAD * 2
  const sheets: Sheet[] = []
  let s!: Sheet, y = 0
  const cell = (i: number, at: number, t: string, bold?: boolean, grey = 0) => { const style = { font: bold ? 'helvBold' : 'helv', size: SIZE, grey } as const; if (r.right?.includes(i)) s.right(xs[i + 1]! - PAD, at, t, style); else s.text(xs[i]! + PAD, at, t, style) }
  const start = () => {
    s = new Sheet(w, h, { font: 'helv', size: SIZE, grey: 0 }); sheets.push(s)
    y = h - 48
    if (sheets.length === 1) {
      s.text(left, y, r.name, { font: 'helvBold', size: 18 }); s.right(right, y + 4, org.company, { font: 'helvBold', size: 10 })
      s.text(left, y - 17, `${scope}. As of ${day(today())}.`, { size: 9, grey: 0.4 }); y -= 42
    }
    s.box(left, y - 6, right - left, 20, { fill: 0.94 })
    r.head.forEach((t, i) => cell(i, y, clip(t, 'helvBold', SIZE, room(i)), true))
    y -= 20
  }
  start()
  for (const row of rows) {
    const cells = row.map((c, i) => { const lines = wrap(c, 'helv', SIZE, room(i)); return lines.length > 3 ? [...lines.slice(0, 2), clip(lines.slice(2).join(' '), 'helv', SIZE, room(i))] : lines })
    const tall = Math.max(1, ...cells.map((c) => c.length)) * LEAD + 8
    if (y - tall < 44) start()
    cells.forEach((lines, i) => lines.forEach((t, n) => cell(i, y - n * LEAD, t)))
    y -= tall
    s.line(left, y + LEAD - 1, right, y + LEAD - 1, 0.4, 0.85)
  }
  if (!rows.length) s.text(left + PAD, y - 4, 'Nothing to show.', { grey: 0.4 })
  const total = rows.length ? r.total?.(rows) : null
  if (total) total.forEach((t, i) => cell(i, y - 3, t, true))
  sheets.forEach((p, i) => { const t = `Page ${i + 1} of ${sheets.length}`; p.text(left, 26, `${org.company} Human Resources. Confidential.`, { size: 7.5, grey: 0.45 }); p.text(right - widthOf(t, 'helv', 7.5), 26, t, { size: 7.5, grey: 0.45 }) })
  return sheets
}
