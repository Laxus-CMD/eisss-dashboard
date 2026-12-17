// Reads filled Employee Information Sheets and Personal Data Sheets from a PDF: blank ones typed in with any PDF editor,
// the app's own fill-in forms and forms the app printed. One file may hold several people.
import { readPdf, PdfError, type Mark, type PdfPage, type Run } from '../pdf/read'
import * as eis from '../forms/eis'
import * as pds from '../forms/pds'
import { readDate } from '../dates'
import { EIS_LEVELS, fromEisLevel, splitName, type EisLevel } from '../rules'
import { CIVIL, GENDERS, LEVELS, type Draft, type Education, type WorkHistory } from '../types'

export interface Incoming { source: string; from: 'eis' | 'pds' | 'csv'; data: Partial<Draft>; notes: string[] }
type Values = Record<string, string>

const clean = (s: string | undefined) => { const t = (s ?? '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim(); return /^(n\s*\/?\s*a|none|nil|-+|\.)$/i.test(t) ? '' : t }
const pick = <T extends string>(list: readonly T[], text: string): T | '' => { const t = text.toLowerCase(); return (t && list.find((x) => x.toLowerCase() === t || (t.length === 1 && x[0]!.toLowerCase() === t))) || '' }

// ---------- From words to a record ----------

/** Reads one answer and says so when it makes no sense, instead of dropping it in silence. */
function reader(v: Values, notes: string[]) {
  const text = (k: string) => clean(v[k])
  return {
    text,
    date: (k: string, name: string) => { const t = text(k), d = readDate(t); if (t && !d) notes.push(`${name} "${t}" is not a date`); return d },
    choice: <T extends string>(k: string, name: string, list: readonly T[]) => { const t = text(k), c = pick(list, t); if (t && !c) notes.push(`${name} "${t}" was not understood`); return c },
  }
}
const filled = (d: Partial<Draft>) => Object.fromEntries(Object.entries(d).filter(([, x]) => (Array.isArray(x) ? x.length : x !== '' && x !== null && x !== undefined))) as Partial<Draft>
const job = (i: number, w: Partial<WorkHistory>): WorkHistory => ({ id: `in${i}`, company: '', address: '', position: '', from: '', to: '', reason: '', ...w })

export function fromEis(v: Values, level: EisLevel | '', signed: boolean): Pick<Incoming, 'data' | 'notes'> {
  const notes: string[] = [], r = reader(v, notes)
  // "02/22/2007 Lucena City": the date is as many words as make one, and the place is the rest.
  const words = r.text('birth').split(' ')
  let n = 3
  while (n && !readDate(words.slice(0, n).join(' ').replace(/[,;]$/, ''))) n--
  const birthdate = n ? readDate(words.slice(0, n).join(' ').replace(/[,;]$/, '')) : ''
  if (!n && /\d/.test(words.join(''))) notes.push(`Birthdate "${words.join(' ')}" is not a date`)
  const kids = r.text('children'), school = r.text('school'), course = r.text('course'), year = r.text('year')
  let at = level
  if (!at && (school || course)) { at = course && !/^(stem|abm|humss|gas|tvl)\b/i.test(course) ? 'College' : 'Secondary'; notes.push(`No education box was ticked, so ${at} is a guess`) }
  return {
    notes,
    data: filled({
      ...splitName(r.text('name')), position: r.text('position'), phone: r.text('phone'), hired: r.date('hired', 'Date hired'), birthdate, birthplace: words.slice(n).join(' ').replace(/^[\s,;/|-]+/, ''),
      civilStatus: r.choice('civilStatus', 'Status', CIVIL), spouse: r.text('spouse'), children: /^\d{1,2}$/.test(kids) ? Number(kids) : null, homeAddress: r.text('homeAddress'), permanentAddress: r.text('permanentAddress'),
      education: at && (school || course || year) ? [{ level: fromEisLevel[at], school, course, year }] : [],
      work: [0, 1, 2].map((i) => job(i, { company: r.text(`work${i}.company`), position: r.text(`work${i}.position`), from: r.text(`work${i}.from`), to: r.text(`work${i}.to`) })).filter((w) => w.company),
      trainings: [0, 1, 2].map((i) => ({ id: `in${i}`, title: r.text(`training${i}.title`), by: r.text(`training${i}.by`), date: r.text(`training${i}.date`) })).filter((t) => t.title),
      ...(signed && readDate(r.text('signed')) ? { papers: { eis: readDate(r.text('signed')) } } : {}),
    }),
  }
}

export function fromPds(v: Values): Pick<Incoming, 'data' | 'notes'> {
  const notes: string[] = [], r = reader(v, notes)
  const education: Education[] = LEVELS.map((level) => ({ level, school: r.text(`${level}.school`), year: r.text(`${level}.year`), course: r.text(`${level}.course`) })).filter((x) => x.school || x.course)
  const work = [0, 1, 2].map((i) => {
    const [company = '', ...address] = r.text(`work${i}.company`).split(/,\s*/)
    const period = r.text(`work${i}.period`), [from = '', to = ''] = /^\d{4}\s*[-–]\s*\d{4}$/.test(period) ? period.split(/\s*[-–]\s*/) : period.split(/\s+(?:to|until|-|–)\s+|\s*–\s*/i)
    return job(i, { company, address: address.join(', '), from, to, reason: r.text(`work${i}.reason`) })
  }).filter((w) => w.company)
  return {
    notes,
    data: filled({
      ...splitName(r.text('name')), homeAddress: r.text('homeAddress'), phone: r.text('phone'), email: r.text('email'), hired: r.date('hired', 'Date of employment'), position: r.text('position'), gender: r.choice('gender', 'Gender', GENDERS),
      birthdate: r.date('birthdate', 'Birthdate'), civilStatus: r.choice('civilStatus', 'Civil status', CIVIL), spouse: r.text('spouse'), education, work,
      // Form A is only for contractual employees.
      employment: 'Contractual',
    }),
  }
}

// ---------- From a page to words ----------

/** Runs that touch become one, because PDF writers split words for spacing. */
function join(runs: Run[]): Run[] {
  const out: Run[] = []
  for (const r of runs) {
    const last = out[out.length - 1]
    if (last && Math.abs(last.y - r.y) < 0.5 && Math.abs(last.end - r.x) < 1.5) { last.s += r.s; last.end = r.end }
    else if (r.s.trim()) out.push({ ...r })
  }
  return out
}
const find = (runs: Run[], re: RegExp) => runs.find((r) => re.test(r.s.trim()))

/** Moves and scales a page onto the paper form, measured between two printed headings. */
function align(page: PdfPage, runs: Run[], top: [RegExp, { x: number; y: number }], low: [RegExp, number]): { runs: Run[]; marks: Mark[] } {
  const a = find(runs, top[0]), b = find(runs, low[0])
  if (!a) return { runs, marks: page.marks }
  const k = b && a.y - b.y > 50 ? (top[1].y - low[1]) / (a.y - b.y) : 1
  const x = (v: number) => top[1].x + (v - a.x) * k, y = (v: number) => top[1].y + (v - a.y) * k
  return { runs: runs.map((r) => ({ s: r.s, x: x(r.x), end: x(r.end), y: y(r.y) })), marks: page.marks.map((m) => ({ x: x(m.x), y: y(m.y), w: m.w * k, h: m.h * k })) }
}
const inside = (runs: Run[], x0: number, y0: number, x1: number, y1: number) => runs.filter((r) => r.x >= x0 - 2 && r.x < x1 - 2 && r.y >= y0 - 1 && r.y < y1 - 1).sort((a, b) => (Math.abs(a.y - b.y) > 4 ? b.y - a.y : a.x - b.x)).map((r) => r.s).join(' ')

function eisPage(page: PdfPage, raw: Run[]) {
  const { runs, marks } = align(page, raw, [/^I\.\s*PERSONAL INFORMATION/i, eis.ANCHOR], [/^IV\.\s*TRAINING/i, 241.5])
  const v = Object.fromEntries(Object.entries(eis.BOX).map(([k, [x0, y0, x1, y1]]) => [k, inside(runs, x0, y0, x1, y1)]))
  // A tick is a letter typed in the box or a small pen mark near it.
  const ticks = [...runs.filter((r) => /^[xX✓✔√/vV4]$/.test(r.s.trim())).map((r) => ({ x: (r.x + r.end) / 2, y: r.y + 3 })), ...marks.filter((m) => m.w < 45 && m.h < 45).map((m) => ({ x: m.x + m.w / 2, y: m.y + m.h / 2 }))]
    .filter((t) => Math.abs(t.y - eis.TICK_Y - eis.TICK / 2) < 13)
  const far = (l: EisLevel) => Math.min(Infinity, ...ticks.map((t) => Math.abs(t.x - eis.TICKS[l] - eis.TICK / 2)))
  const level = [...EIS_LEVELS].sort((a, b) => far(a) - far(b))[0]!
  const signature = marks.some((m) => m.x + m.w > 176 && m.x < 326 && m.y < 100 && m.y + m.h > 60)
  return fromEis(v, far(level) < 18 ? level : '', signature)
}

const words = (label: string) => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')
const LABEL = new RegExp(`(?:^|\\s)(?:${Object.values(pds.LINES).map((l) => words(l.label)).join('|')})(?![a-z])`)
function pdsPage(page: PdfPage, raw: Run[]) {
  const { runs } = align(page, raw, [/^Name of Employee(?!r)/i, pds.ANCHOR], [/^Previous Employment Background/i, 413.4])
  const top = runs.filter((r) => r.y > 560 && r.y < 665)
  /** The words on one line, left to right, with what was typed just above it. */
  const line = (y: number) => top.filter((r) => r.y > y - 4 && r.y < y + 8.5).sort((a, b) => a.x - b.x).map((r) => r.s).join(' ')
  const v: Values = {}
  for (const [key, { label }] of Object.entries(pds.LINES)) {
    const re = new RegExp(`(?:^|\\s)${words(label)}(?![a-z])`), first = new RegExp(`(?:^|\\s)${words(label.split(' ')[0]!)}(?![a-z])`)
    const y = top.filter((r) => first.test(r.s)).map((r) => r.y).find((at) => re.test(line(at)))
    if (y === undefined) continue
    const all = line(y), rest = all.slice(re.exec(all)!.index + re.exec(all)![0].length), next = LABEL.exec(rest)
    v[key] = clean(next ? rest.slice(0, next.index) : rest)
    // On the paper form the line for civil status wrapped to the start of the next one.
    if (key === 'civilStatus' && !v[key]) { const below = line(y - 13.8); if (!LABEL.test(below)) v[key] = clean(below) }
  }
  const [a, b, c, d] = pds.SCHOOL_X
  for (const l of LEVELS) {
    const { label, y } = pds.SCHOOLS[l]
    v[`${l}.school`] = inside(runs, a, y, b, y + 14.3).replace(new RegExp(`^\\s*${words(label)}`), ''); v[`${l}.year`] = inside(runs, b, y, c, y + 14.3); v[`${l}.course`] = inside(runs, c, y, d, y + 14.3)
  }
  pds.JOB_Y.forEach((y, i) => { (['company', 'period', 'reason'] as const).forEach((k, n) => { v[`work${i}.${k}`] = inside(runs, pds.JOB_X[n]!, y, pds.JOB_X[n + 1]!, y + 14.3) }) })
  return fromPds(v)
}

const NOT_OURS = 'This is not an Employee Information Sheet or a Personal Data Sheet.'
export async function readForms(bytes: Uint8Array, source: string): Promise<Incoming[]> {
  const { pages, fields } = await readPdf(bytes)
  const typed = (prefix: string) => Object.fromEntries(Object.entries(fields).filter(([k]) => k.startsWith(prefix)).map(([k, x]) => [k.slice(prefix.length), x]))
  const out: Incoming[] = []
  const eisTyped = typed('eis.'), pdsTyped = typed('pds.')
  if (Object.keys(eisTyped).length) out.push({ source, from: 'eis', ...fromEis(eisTyped, EIS_LEVELS.find((l) => /^(yes|on|x)$/i.test(eisTyped[`level.${l}`] ?? '')) ?? '', false) })
  if (Object.keys(pdsTyped).length) out.push({ source, from: 'pds', ...fromPds(pdsTyped) })
  if (!out.length) {
    for (const p of pages) {
      const runs = join(p.runs), text = runs.map((r) => r.s).join(' ').replace(/\s+/g, ' ')
      if (/EMPLOYEE INFORMATION\b/.test(text) && /PERSONAL INFORMATION/.test(text)) out.push({ source, from: 'eis', ...eisPage(p, runs) })
      else if (/PERSONAL DATA SHEET/.test(text)) out.push({ source, from: 'pds', ...pdsPage(p, runs) })
    }
    if (!pages.some((p) => p.runs.length)) throw new PdfError('This PDF is a scan or a photo, so there is no text to read. Type it in, or send the fill-in form instead.')
    if (!out.length) throw new PdfError(NOT_OURS)
  }
  const named = out.filter((x) => x.data.firstName || x.data.lastName)
  if (!named.length) throw new PdfError('The form has no name on it. If it was filled in by hand, type it in instead.')
  return named
}
