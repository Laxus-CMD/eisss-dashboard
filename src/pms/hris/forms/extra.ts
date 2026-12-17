// The additional sheet, for work and trainings that do not fit in the three rows of a form.
import { clip, Sheet, type Page } from '../pdf/page'
import { personName } from '../rules'
import type { HrForms, Person } from '../types'

const PER_PAGE = 22
export function extraSheets(p: Person, org: HrForms, shown: { work: number; trainings?: number }): Page[] {
  const work = p.f.work.slice(shown.work).map((w) => [[w.company, w.address].filter(Boolean).join(', '), w.position, [w.from, w.to].filter(Boolean).join(' to '), w.reason])
  const trainings = shown.trainings === undefined ? [] : p.f.trainings.slice(shown.trainings).map((t) => [t.title, t.by, t.date, ''])
  const blocks = [
    { title: 'Work experience', head: ['Company', 'Position', 'Period', 'Reason of separation'], rows: work },
    { title: 'Trainings and seminars', head: ['Title', 'Conducted by', 'Date', ''], rows: trainings },
  ].flatMap((b) => Array.from({ length: Math.ceil(b.rows.length / PER_PAGE) }, (_, i) => ({ ...b, rows: b.rows.slice(i * PER_PAGE, (i + 1) * PER_PAGE) })))
  return blocks.map((b) => {
    const s = new Sheet(), xs = [36, 246, 366, 456, 567]
    s.text(36, 780, 'ADDITIONAL SHEET', { font: 'timesBold', size: 16 }); s.right(567, 780, org.company)
    s.text(36, 756, personName(p), { font: 'timesBold', size: 12 }); s.text(36, 730, b.title, { font: 'timesBold', size: 12 })
    const ys = Array.from({ length: b.rows.length + 2 }, (_, i) => 722 - i * 22)
    s.grid(xs, ys)
    b.head.forEach((h, i) => s.text(xs[i]! + 5, 722 - 15, h, { font: 'timesBold' }))
    b.rows.forEach((r, k) => r.forEach((c, i) => s.text(xs[i]! + 5, ys[k + 1]! - 15, clip(c, 'helv', 8.5, xs[i + 1]! - xs[i]! - 10), { font: 'helv', size: 8.5 })))
    return s
  })
}
