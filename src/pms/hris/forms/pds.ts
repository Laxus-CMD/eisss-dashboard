// The Personal Data Sheet, 201-File Form A, with the house rules on its second page.
// Two things differ from the paper: "Civil Status" no longer breaks over two lines, and the Administrative Officer's line stays on page one.
import { Sheet, widthOf, type Page } from '../pdf/page'
import { formDate } from '../dates'
import { age, personName } from '../rules'
import { LEVELS, type HrForms, type Level, type Person } from '../types'
import { extraSheets } from './extra'

/** Lines to write on: the printed label, where it starts, where its line starts and ends, and its height on the page. */
export const LINES: Record<string, { label: string; x: number; from: number; to: number; y: number }> = {
  name: { label: 'Name of Employee', x: 72.1, from: 171.7, to: 520, y: 651.5 },
  homeAddress: { label: 'Current Address of Employee', x: 72.1, from: 228.6, to: 522, y: 637.7 },
  phone: { label: 'Contact Number/s', x: 72.1, from: 169.4, to: 301.4, y: 623.9 },
  email: { label: 'Email Ad', x: 324.1, from: 376, to: 522, y: 623.9 },
  hired: { label: 'Date of Employment', x: 72.1, from: 181, to: 259, y: 610.1 },
  position: { label: 'Position', x: 270, from: 316, to: 424, y: 610.1 },
  gender: { label: 'Gender', x: 432.1, from: 473.7, to: 522, y: 610.1 },
  birthdate: { label: 'Birthdate', x: 72.1, from: 124.4, to: 226.4, y: 596.3 },
  age: { label: 'Age', x: 252.1, from: 275, to: 347, y: 596.3 },
  civilStatus: { label: 'Civil Status', x: 376, from: 440, to: 522, y: 596.3 },
  spouse: { label: 'Name of Spouse (if Married)', x: 72.1, from: 221.6, to: 522, y: 582.5 },
}
export const SCHOOLS: Record<Level, { label: string; y: number }> = {
  Primary: { label: 'Primary', y: 509.6 }, Secondary: { label: 'Secondary', y: 495.3 }, Tertiary: { label: 'Tertiary', y: 481 }, Vocational: { label: 'Vocational School', y: 466.7 }, Graduate: { label: 'Graduate School', y: 452.4 },
}
export const SCHOOL_X = [72.3, 288, 387, 537.3] as const
export const JOB_X = [72.3, 265.5, 396, 540] as const
export const JOB_Y = [368.1, 353.8, 339.5] as const
/** Where the name under the title starts, so the import can tell whether an editor moved the page. */
export const ANCHOR = { x: 72.1, y: 651.5 }

const B = 'timesBold'
const note = { font: B, size: 11 } as const
function frame(s: Sheet, org: HrForms, name: string, signed: { printed: string }) {
  s.text(72.1, 754.5, '201-File', { font: 'helvBold', size: 13 }); s.text(468.1, 754.5, 'Form A', { font: B, size: 15 })
  s.center(277, 698.4, 'PERSONAL DATA SHEET', { font: B, size: 15 }); s.center(290, 683.7, '(For Contractual Employees only)', { font: B, size: 12 })
  s.box(435, 658.5, 94, 88)
  for (const l of Object.values(LINES)) { s.text(l.x, l.y, l.label); s.line(l.from, l.y - 1.5, l.to, l.y - 1.5) }

  s.text(72.1, 541.1, 'Educational Attainment')
  s.grid([...SCHOOL_X], [538.2, 523.9, 509.6, 495.3, 481, 466.7, 452.4])
  s.center(180, 526.8, 'Name of School'); s.center(337.5, 526.8, 'Year Graduated'); s.center(462, 526.8, 'Degree Earned')
  for (const l of LEVELS) s.text(77.8, SCHOOLS[l].y + 2.9, SCHOOLS[l].label)
  s.text(72.1, 441, 'Note: needs to submit photocopies of the Diploma/s or Certificate/s issued by the school', note)

  s.text(72.1, 413.4, 'Previous Employment Background (if any)')
  s.grid([...JOB_X], [410.5, 382.4, ...JOB_Y])
  s.center(169, 399.1, 'Name of Employer / Office Address', note); s.center(169, 385.8, '(both local and abroad)', note); s.center(330.7, 399.1, 'Period of Employment', note); s.center(468, 399.1, 'Reason of Separation', note); s.center(468, 385.8, '(i.e. resigned, ENDO)', note)
  s.text(72.1, 328.1, 'Note: may attach additional sheets if necessary', note)

  const line = name ? name : '_'.repeat(28)
  const y = s.paragraph(72.1, 306, `I, ${line} was fully apprised of my rights and obligations prior to assuming my position with the company and I fully understood as further explained all the policies, rules and regulations being enforced by the company together with its corresponding consequences and/or sanctions on described offenses defined on herein specified Company’s House Rules and Regulations, hence, as an employee of this company, I will faithfully abide the contents and intents of the aforesaid policies.`, 450.5, 13, { indent: 36 })
  s.paragraph(72.1, y - 8, 'Further, under the lawful grounds of perjury, I hereby attest the correctness and truthfulness of all information provided herein by the undersigned and as to the signing of this Personal Data Sheet, I had no court cases pending or with adverse finality filed before any tribunal and/or court including those with Quasi-judicial power.', 450.5, 13, { indent: 36 })

  if (signed.printed) s.center(396, 117, signed.printed)
  s.line(288.1, 114.5, 504, 114.5); s.text(288.1, 102, 'Signature over Printed Name of Employee'); s.text(288.1, 87, 'Date'); s.line(316, 85.5, 504, 85.5)
  s.text(72.1, 75, 'Attested by:')
  if (org.officer) s.center(171, 50, org.officer)
  s.line(72.1, 47.5, 270, 47.5); s.center(171, 35.5, 'Administrative Officer')
}

/** The house rules, on as many pages as they need. */
function rules(org: HrForms): Page[] {
  const out: Sheet[] = []
  let s!: Sheet, y = 0
  const start = () => { s = new Sheet(undefined, undefined, { font: B, size: 12, grey: 0 }); out.push(s); s.center(297.6, 755, 'COMPANY’S HOUSE RULES and REGULATIONS'); y = 727 }
  start()
  org.rules.filter((r) => r.trim()).forEach((rule, i) => {
    const text = `${i + 1}.  ${rule.trim()}`
    const high = (Math.ceil(widthOf(text, B, 12) / 430) + 1) * 13.8
    if (y < 727 && y - high < 60) start()
    y = s.paragraph(72.1, y, text, 450.5, 13.8, { indent: 18 })
  })
  return out
}

const base = { font: B, size: 12, grey: 0 } as const
const INK = { font: 'helv', size: 9.5 } as const
export function pdsPages(p: Person, org: HrForms): Page[] {
  const s = new Sheet(undefined, undefined, base), { e, f } = p, name = personName(p), years = age(f.birthdate)
  frame(s, org, name, { printed: name })
  if (f.photo) s.image(440, 660.5, 84, 84, f.photo)
  else s.center(482, 704.9, '2 X 2 Photo', { font: B, size: 11 })
  const values: Record<string, string> = { name, homeAddress: f.homeAddress, phone: e.phone, email: e.email, hired: formDate(f.hired), position: e.position, gender: f.gender, birthdate: formDate(f.birthdate), age: years === null ? '' : String(years), civilStatus: f.civilStatus, spouse: f.spouse }
  for (const [key, value] of Object.entries(values)) { const l = LINES[key]!; s.fit(l.from + 3, l.y + 0.8, value, l.to - l.from - 4, INK) }
  for (const x of f.education) {
    const { label, y } = SCHOOLS[x.level], from = 77.8 + widthOf(label, B, 12) + 8
    s.fit(from, y + 4, x.school, SCHOOL_X[1] - from - 4, { ...INK, size: 9 }); s.fit(SCHOOL_X[1] + 6, y + 4, x.year, 88, { ...INK, size: 9 }); s.fit(SCHOOL_X[2] + 6, y + 4, x.course, 140, { ...INK, size: 9 })
  }
  f.work.slice(0, 3).forEach((w, i) => {
    const y = JOB_Y[i]! + 4
    s.fit(JOB_X[0] + 6, y, [w.company, w.address].filter(Boolean).join(', '), 182, { ...INK, size: 9 }); s.fit(JOB_X[1] + 6, y, [w.from, w.to].filter(Boolean).join(' to '), 120, { ...INK, size: 9 }); s.fit(JOB_X[2] + 6, y, w.reason, 134, { ...INK, size: 9 })
  })
  return [s, ...extraSheets(p, org, { work: 3 }), ...rules(org)]
}

/** An empty Form A people can type into on a computer or fill in by hand. */
export function pdsBlank(org: HrForms): Page[] {
  const s = new Sheet(undefined, undefined, base)
  frame(s, org, '', { printed: '' })
  s.center(482, 704.9, '2 X 2 Photo', { font: B, size: 11 })
  for (const [key, l] of Object.entries(LINES)) s.field({ name: `pds.${key}`, label: l.label, x: l.from, y: l.y - 1.5, w: l.to - l.from, h: 12.5, kind: 'text' })
  for (const level of LEVELS) {
    const { label, y } = SCHOOLS[level], from = 77.8 + widthOf(label, B, 12) + 5
    ;([['school', from, SCHOOL_X[1]], ['year', SCHOOL_X[1], SCHOOL_X[2]], ['course', SCHOOL_X[2], SCHOOL_X[3]]] as const).forEach(([k, x0, x1]) => s.field({ name: `pds.${level}.${k}`, label: `${label}: ${k === 'course' ? 'degree earned' : k === 'year' ? 'year graduated' : 'name of school'}`, x: x0 + 1, y: y + 1, w: x1 - x0 - 2, h: 12.3, kind: 'text' }))
  }
  JOB_Y.forEach((y, i) => (['company', 'period', 'reason'] as const).forEach((k, c) => s.field({ name: `pds.work${i}.${k}`, label: `${k === 'company' ? 'Employer and office address' : k === 'period' ? 'Period of employment' : 'Reason of separation'}, row ${i + 1}`, x: JOB_X[c]! + 1, y: y + 1, w: JOB_X[c + 1]! - JOB_X[c]! - 2, h: 12.3, kind: 'text' })))
  return [s, ...rules(org)]
}
