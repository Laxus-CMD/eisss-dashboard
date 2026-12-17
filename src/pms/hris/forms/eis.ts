// The Employee Information Sheet, with every rule and box where the paper form has it.
// BOX names each place to write once. Filled sheets, blank ones to type in and the import all use it.
import { Sheet, widthOf, wrap, type Page } from '../pdf/page'
import { formDate } from '../dates'
import { age, EIS_LEVELS, highest, personName, service, toEisLevel, type EisLevel } from '../rules'
import type { HrForms, Person } from '../types'
import { extraSheets } from './extra'

/** Left, bottom, right and top of each place to write, in points. */
type Box = readonly [number, number, number, number]
const ROWS = [632.9, 611.5, 590, 568.6, 547.1] as const
const left = (i: number): Box => [121.5, ROWS[i]!, 296.7, ROWS[i]! + 21.5]
const right = (i: number): Box => [387, ROWS[i]!, 567, ROWS[i]! + 21.5]
export const BOX: Record<string, Box> = {
  name: left(0), hired: right(0), position: left(1), service: right(1), age: left(2), civilStatus: right(2), birth: left(3), spouse: right(3), phone: left(4), children: right(4),
  homeAddress: [36.3, 500.4, 296.7, 534], permanentAddress: [296.7, 500.4, 567, 534],
  school: [134.8, 434.4, 567, 457.4], course: [134.8, 411.4, 567, 434.4], year: [134.8, 388.4, 567, 411.4],
  signed: [413.5, 69, 510, 90],
}
const WORK_ROWS = [307.1, 282.9, 258.6], TRAINING_ROWS = [192.2, 169, 145.8]
WORK_ROWS.forEach((y, i) => { const h = 23.6; BOX[`work${i}.company`] = [66.1, y, 302.3, y + h]; BOX[`work${i}.position`] = [302.3, y, 401.2, y + h]; BOX[`work${i}.from`] = [401.2, y, 482.7, y + h]; BOX[`work${i}.to`] = [482.7, y, 567, y + h] })
TRAINING_ROWS.forEach((y, i) => { const h = 23.2; BOX[`training${i}.title`] = [66, y, 366.9, y + h]; BOX[`training${i}.by`] = [366.9, y, 482.9, y + h]; BOX[`training${i}.date`] = [482.9, y, 567, y + h] })
/** Left edge of each tick box for the highest education. */
export const TICKS: Record<EisLevel, number> = { Elementary: 185.5, Secondary: 259, College: 331, Vocational: 389.5 }
export const TICK_Y = 460.5, TICK = 9
/** Where "I. PERSONAL INFORMATION" starts. The import measures from here, in case an editor moved the page. */
export const ANCHOR = { x: 36.1, y: 657.3 }

const LABELS: Record<string, string> = {
  name: 'Name', hired: 'Date hired', position: 'Position', service: 'Length of service', age: 'Age', civilStatus: 'Status', birth: 'Birthdate and place', spouse: 'Name of spouse', phone: 'Contact number', children: 'Number of children',
  homeAddress: 'Home address', permanentAddress: 'Permanent address', school: 'School name', course: 'Course', year: 'Year graduated', signed: 'Date signed', company: 'Company name', from: 'From', to: 'To', title: 'Training or seminar title', by: 'Conducted by', date: 'Date',
}
const labelOf = (key: string) => { const m = /^(work|training)(\d)\.(\w+)$/.exec(key); return m ? `${LABELS[m[3]!]}, row ${Number(m[2]) + 1}` : LABELS[key] ?? key }

/** What goes in each box for one person. */
function valuesOf(p: Person): Record<string, string> {
  const { e, f } = p, top = highest(f.education), years = age(f.birthdate)
  const v: Record<string, string> = {
    name: personName(p), hired: formDate(f.hired), position: e.position, service: service(f), age: years === null ? '' : String(years), civilStatus: f.civilStatus, birth: [formDate(f.birthdate), f.birthplace].filter(Boolean).join(' '),
    spouse: f.spouse, phone: e.phone, children: f.children === null ? '' : String(f.children), homeAddress: f.homeAddress, permanentAddress: f.permanentAddress, school: top?.school ?? '', course: top?.course ?? '', year: top?.year ?? '',
  }
  f.work.slice(0, 3).forEach((w, i) => { v[`work${i}.company`] = w.company; v[`work${i}.position`] = w.position; v[`work${i}.from`] = w.from; v[`work${i}.to`] = w.to })
  f.trainings.slice(0, 3).forEach((t, i) => { v[`training${i}.title`] = t.title; v[`training${i}.by`] = t.by; v[`training${i}.date`] = t.date })
  return v
}

const B = { font: 'timesBold' } as const
/** Everything printed on the empty form. */
function frame(s: Sheet, org: HrForms) {
  if (org.logo) s.image(30, 716, 108, 108, org.logo)
  else wrap(org.company, 'timesBold', 20, 120).slice(0, 4).forEach((line, i) => s.center(84, 776 - i * 22, line, { ...B, size: 20 }))
  s.center(295, 746.8, 'EMPLOYEE INFORMATION', { ...B, size: 22 }); s.center(295, 721.5, 'SHEET', { ...B, size: 22 })
  s.box(419, 774.3, 151, 46)
  ;[['Document Number:', org.docNumber, 805.4], ['Revision:', org.revision, 793.8], ['Effectivity:', formDate(org.effectivity), 782.3]].forEach(([k, v, y]) => { s.text(426, Number(y), String(k), { size: 8 }); s.fit(491, Number(y), String(v), 76, { ...B, size: 9 }) })
  s.box(473.5, 665.5, 96, 88)

  s.text(36.1, 657.3, 'I.PERSONAL INFORMATION', { ...B, size: 12 })
  s.grid([36.3, 296.7, 567], [654.4, 500.4])
  for (const y of ROWS) s.line(36.3, y, 567, y)
  s.line(121.5, 654.4, 121.5, 547.1); s.line(387, 654.4, 387, 547.1)
  ;['Name', 'Position', 'Age', 'Birthdate & Place', 'Contact Number'].forEach((t, i) => s.text(41.8, ROWS[i]! + 7.2, t))
  ;['Date Hired', 'Length of Service', 'Status', 'Name of Spouse', 'No. of Children'].forEach((t, i) => s.text(302.2, ROWS[i]! + 7.2, t))
  s.text(41.8, 537.6, 'Home Address:'); s.text(302.2, 537.6, 'Permanent Address:')

  s.text(36.1, 483.3, 'II.EDUCATION INFORMATION', { ...B, size: 12 })
  s.text(41.3, 462, 'Highest Education Attainment:', B)
  for (const l of EIS_LEVELS) { s.box(TICKS[l], TICK_Y, TICK, TICK); s.text(TICKS[l] + 14, 462, l) }
  s.grid([134.8, 567], [457.4, 434.4, 411.4, 388.4])
  s.text(41.3, 442.4, 'School Name', B); s.text(41.3, 426.2, '(Disregard if not applicable)', { size: 6.5 }); s.text(41.3, 415.3, 'Course', B); s.text(41.3, 396.4, 'Year Graduated', B)

  s.text(36.1, 367.8, 'III.WORK EXPERIENCE', { ...B, size: 12 })
  s.grid([36, 66.1, 302.3, 401.2, 567], [364.9, 330.7, 307.1, 282.9, 258.6]); s.line(401.2, 349, 567, 349); s.line(482.7, 349, 482.7, 258.6)
  s.center(51, 344.3, 'No.', B); s.center(184.2, 344.3, 'Company Name', B); s.center(351.7, 344.3, 'Position', B); s.center(484, 353.4, 'Date', B); s.center(442, 336.3, 'From', B); s.center(525, 336.3, 'To', B)
  WORK_ROWS.forEach((y, i) => s.center(51, y + 8.4, String(i + 1), B))

  s.text(36.1, 241.5, 'IV.TRAINING’S/SEMINAR’S ATTENDED', { ...B, size: 12 })
  s.grid([36, 66, 366.9, 482.9, 567], [238.6, 215.4, 192.2, 169, 145.8])
  s.center(51, 223.5, 'No.', B); s.center(216.5, 223.5, 'Training/ Seminar Title', B); s.center(425, 223.5, 'Conducted by:', B); s.center(525, 223.5, 'Date', B)
  TRAINING_ROWS.forEach((y, i) => s.center(51, y + 8.2, String(i + 1), B))

  s.text(95.8, 118.9, 'I hereby certify that the above information given are true and correct as to the best of my knowledge.')
  s.text(89.7, 72.7, 'Employee Signature:'); s.line(176, 71, 326, 71)
  s.text(357.5, 72.7, 'Date Signed:'); s.line(413.5, 71, 510, 71)
}

const INK = { font: 'helv', size: 9 } as const
/** The sheet for one person, with more pages when their work or trainings do not fit in three rows. */
export function eisPages(p: Person, org: HrForms): Page[] {
  const s = new Sheet()
  frame(s, org)
  if (p.f.photo) s.image(479, 667, 85, 85, p.f.photo)
  else { s.center(521.5, 712.7, 'Attach Photo'); s.center(521.5, 701.1, '1x1') }
  for (const [key, value] of Object.entries(valuesOf(p))) {
    const [x0, y0, x1, y1] = BOX[key]!
    if (!key.endsWith('Address')) { s.fit(x0 + 6, y0 + 7.4, value, x1 - x0 - 10, INK); continue }
    // Addresses have room for two lines.
    const size = widthOf(value, 'helv', 9) > (x1 - x0 - 12) * 1.9 ? 7.5 : 9
    const lines = wrap(value, 'helv', size, x1 - x0 - 12)
    lines.slice(0, 2).forEach((line, i) => s.fit(x0 + 6, y1 - 13 - i * 12, i === 1 && lines.length > 2 ? lines.slice(1).join(' ') : line, x1 - x0 - 12, { font: 'helv', size }))
  }
  const top = highest(p.f.education)
  if (top) s.text(TICKS[toEisLevel[top.level]] + 1.6, TICK_Y + 1.4, 'X', { font: 'helvBold', size: 9 })
  return [s, ...extraSheets(p, org, { work: 3, trainings: 3 })]
}

/** An empty sheet people can type into on a computer or fill in by hand. */
export function eisBlank(org: HrForms): Page[] {
  const s = new Sheet()
  frame(s, org)
  s.center(521.5, 712.7, 'Attach Photo'); s.center(521.5, 701.1, '1x1')
  for (const [key, [x0, y0, x1, y1]] of Object.entries(BOX)) s.field({ name: `eis.${key}`, label: labelOf(key), x: x0 + 3, y: y0 + 2, w: x1 - x0 - 6, h: y1 - y0 - 4, kind: key.endsWith('Address') ? 'lines' : 'text' })
  for (const l of EIS_LEVELS) s.field({ name: `eis.level.${l}`, label: `Highest education: ${l}`, x: TICKS[l], y: TICK_Y, w: TICK, h: TICK, kind: 'tick' })
  return [s]
}
