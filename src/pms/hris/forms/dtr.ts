// The Daily Time Record: one page per person for one payroll period, to sign and file.
import { formatDay } from '../../../lib'
import type { Db } from '../../model'
import { Sheet, type Page } from '../pdf/page'
import { departmentName, personName } from '../rules'
import { clock, spell, totals, WEEKDAYS, weekday, type Day, type Period } from '../time'
import type { Person } from '../types'

/** What a day is called on paper and in a spreadsheet. */
export const remark = (d: Day) => {
  const word = { in: '', present: '', open: 'No time out', leave: 'On leave', absent: 'Absent', waiting: '', rest: 'Rest day', holiday: d.holiday, none: '' }[d.kind]
  return [word, d.holiday && d.kind !== 'holiday' ? d.holiday : '', d.entry?.note].filter(Boolean).join('. ')
}
const orNone = (m: number) => (m ? spell(m) : '')

export function dtrPage(p: Person, days: readonly Day[], period: Period, db: Db): Page {
  const s = new Sheet(undefined, undefined, { font: 'helv', size: 8.5, grey: 0 }), t = totals(days)
  const left = 36, right = 559, xs = [left, 88, 122, 182, 242, 296, 346, 400, 454, right], label = { size: 7.5, grey: 0.4 }
  s.text(left, 794, 'Daily Time Record', { font: 'helvBold', size: 18 }); s.right(right, 798, db.hrForms.company, { font: 'helvBold', size: 10 }); s.right(right, 784, period.name, { size: 9, grey: 0.4 })
  ;([['Name', personName(p)], ['Employee no.', p.f.number], ['Position', p.e.position], ['Department', departmentName(db, p.f.departmentId)]] as const).forEach(([k, v], i) => { const x = left + i * 133; s.text(x, 758, k, label); s.fit(x, 745, v || 'Not set', 125, { font: 'helvBold', size: 10 }) })
  let y = 716
  s.box(left, y - 6, right - left, 19, { fill: 0.94 })
  ;['Date', 'Day', 'Time in', 'Time out', 'Hours', 'Late', 'Undertime', 'Overtime', 'Remarks'].forEach((h, i) => s.text(xs[i]! + 4, y, h, { font: 'helvBold' }))
  for (const d of days) {
    y -= 17
    const quiet = d.kind === 'rest' || d.kind === 'holiday' || d.kind === 'none' ? 0.5 : 0
    ;[formatDay(d.date), WEEKDAYS[weekday(d.date)]!, clock(d.entry?.in ?? ''), clock(d.entry?.out ?? ''), orNone(d.worked), orNone(d.late), orNone(d.under), orNone(d.over)].forEach((c, i) => s.text(xs[i]! + 4, y, c, { grey: quiet }))
    s.fit(xs[8]! + 4, y, remark(d), right - xs[8]! - 8, { grey: quiet })
    s.line(left, y - 5.5, right, y - 5.5, 0.4, 0.85)
  }
  y -= 19
  s.text(left + 4, y, 'Total', { font: 'helvBold' })
  ;['', '', '', '', orNone(t.worked), orNone(t.late), orNone(t.under), orNone(t.over)].forEach((c, i) => s.text(xs[i]! + 4, y, c, { font: 'helvBold' }))
  y -= 24
  s.text(left + 4, y, [`${t.present} present`, `${t.absent} absent`, `${t.leave} on leave`, `late ${t.lates} ${t.lates === 1 ? 'time' : 'times'}`, t.open ? `${t.open} without a time out` : ''].filter(Boolean).join(', '), { size: 9 })
  ;[['Employee', left], ['Verified by', 330]].forEach(([k, x]) => { s.line(Number(x), 62, Number(x) + 229, 62); s.text(Number(x), 50, String(k), label) })
  return s
}
