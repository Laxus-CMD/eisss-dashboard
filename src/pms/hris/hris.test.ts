// The HRIS without its pages: reading names and dates, the 201 file check, both PDF forms out and back in, and imports.
import { beforeEach, describe, expect, it } from 'vitest'
import { getDb, resetSample } from '../store'
import { savePerson, saveImport } from './actions'
import { readDate } from './dates'
import { eisBlank, eisPages } from './forms/eis'
import { pdsBlank, pdsPages } from './forms/pds'
import { REPORTS, reportPages } from './forms/reports'
import { fromCsv, parseCsv, toSheet } from './import/csv'
import { readForms, type Incoming } from './import/form'
import { plan, problemsOf } from './import/plan'
import type { Page } from './pdf/page'
import { readPdf } from './pdf/read'
import { writePdf } from './pdf/write'
import { blankDraft, checkFile, contractsEnding, draftOf, people, splitName, tidy, validate } from './rules'
import type { Draft, Person } from './types'

const latin = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('')
const toBytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0))
const find = (last: string) => people(getDb()).find((p) => p.e.lastName === last)!
const full = (): Person => {
  const p = structuredClone(find('Bautista'))
  Object.assign(p.e, { firstName: 'Noel', lastName: 'Peñaflor', position: 'Rigger', phone: '0917 000 1111', email: 'noel@company.example' })
  Object.assign(p.f, {
    middleName: 'Tan', suffix: 'Jr.', birthdate: '1990-02-28', birthplace: 'Santa Rosa, Laguna', gender: 'Male', civilStatus: 'Married', spouse: 'Ana Peñaflor', children: 2, hired: '2024-03-01', employment: 'Contractual', homeAddress: '4 Rizal Street (rear), Calamba', permanentAddress: '9 Luna Street, Lipa',
    education: [{ level: 'Secondary', school: 'Lipa High School', course: '', year: '2006' }, { level: 'Tertiary', school: 'Lipa College', course: 'BS Civil Engineering', year: '2011' }],
    work: [{ id: 'a', company: 'North Steel', address: 'Pasig City', position: 'Helper', from: '2012', to: '2015', reason: 'Resigned' }], trainings: [{ id: 'b', title: 'Working at Heights', by: 'Safety Center', date: 'May 2023' }],
  })
  return p
}
/** Types into a blank form the way a PDF editor saves it: changed objects added at the end of the file. */
function typeInto(pages: Page[], answers: Record<string, string>) {
  let s = latin(writePdf(pages, 'blank'))
  for (const [name, value] of Object.entries(answers)) {
    const m = [...s.matchAll(/(\d+) 0 obj\n(<<[^\n]*>>)\nendobj/g)].filter((x) => x[2]!.includes(`/T (${name})`)).pop()
    if (!m) throw Error(`no box called ${name}`)
    const tick = m[2]!.includes('/Btn'), hex = [...value].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')
    const next = tick ? m[2]!.replace('/V /Off /AS /Off', '/V /Yes /AS /Yes') : m[2]!.replace(/>>$/, `/V <FEFF${hex}> >>`)
    s += `${m[1]} 0 obj\n${next}\nendobj\n`
  }
  return toBytes(s + '%%EOF\n')
}

beforeEach(() => resetSample())

describe('names and dates', () => {
  it.each([
    ['Maria Clara D. Santos', 'Maria Clara', 'D', 'Santos', ''],
    ['Juan Dela Cruz Jr.', 'Juan', '', 'Dela Cruz', 'Jr.'],
    ['Santos, Ana R.', 'Ana', 'R', 'Santos', ''],
  ])('splits %s', (text, firstName, middleName, lastName, suffix) => {
    const got = splitName(text)
    expect({ ...got, middleName: got.middleName.replace('.', '') }).toEqual({ firstName, middleName, lastName, suffix })
  })
  it('reads the ways people write a date and refuses days that do not exist', () => {
    for (const t of ['02/28/2024', '2024-02-28', 'February 28, 2024']) expect(readDate(t), t).toBe('2024-02-28')
    for (const t of ['02/30/2024', 'soon', '']) expect(readDate(t), t).toBe('')
  })
})

describe('rules', () => {
  const draft = (c: Partial<Draft> = {}): Draft => ({ ...blankDraft(), firstName: 'Ria', lastName: 'Sy', position: 'Clerk', number: 'EMP-9000', ...c })
  it('asks only for a name, a position and a number', () => {
    expect(validate(draft(), getDb())).toEqual({})
    expect(Object.keys(validate(blankDraft(), getDb())).sort()).toEqual(['firstName', 'lastName', 'number', 'position'])
  })
  it('catches a taken number or email, dates in the wrong order and a missing last day', () => {
    const p = find('Navarro')
    expect(validate(draft({ number: p.f.number, email: p.e.email }), getDb())).toMatchObject({ number: expect.any(String), email: expect.any(String) })
    expect(validate(draft({ employment: 'Contractual', hired: '2026-05-01', contractEnd: '2026-04-01', status: 'Left' }), getDb())).toMatchObject({ contractEnd: expect.any(String), leftOn: expect.any(String) })
    expect(validate(draftOf(p), getDb(), p.id)).toEqual({})
  })
  it('drops what no longer applies', () => {
    expect(tidy(draft({ civilStatus: 'Single', spouse: 'X', employment: 'Regular', contractEnd: '2026-12-31', leftOn: '2026-01-01' }))).toMatchObject({ spouse: '', contractEnd: '', leftOn: '' })
  })
  it('asks for Form A only from contractual staff', () => {
    const p = full()
    p.f.papers = {}
    expect(checkFile(p).missing.some((m) => /Personal Data Sheet/.test(m))).toBe(true)
    p.f.employment = 'Regular'
    expect(checkFile(p).missing.some((m) => /Personal Data Sheet/.test(m))).toBe(false)
  })
  it('lists contracts that end within 60 days, with overdue ones first', () => {
    const list = contractsEnding(people(getDb()))
    expect(list.length).toBeGreaterThan(0)
    expect(list.map((p) => p.f.contractEnd)).toEqual(list.map((p) => p.f.contractEnd).sort())
  })
  it('archives the employee when they leave, and brings them back', () => {
    const p = find('Reyes')
    savePerson({ ...draftOf(p), status: 'Left', leftOn: '2026-09-20' }, p)
    expect(find('Reyes').e.archived).toBe(true)
    savePerson({ ...draftOf(find('Reyes')), status: 'Active' }, find('Reyes'))
    expect(find('Reyes')).toMatchObject({ e: { archived: false }, f: { leftOn: '' } })
  })
  it('keeps personal details out of the audit log', () => {
    const p = find('Reyes')
    savePerson({ ...draftOf(p), homeAddress: '77 Hidden Street' }, p)
    expect(JSON.stringify(getDb().audit)).toContain('Home address')
    expect(JSON.stringify(getDb().audit)).not.toContain('77 Hidden Street')
  })
})

describe('the two forms', () => {
  it('reads back the Employee Information Sheet it made', async () => {
    const p = full(), [got] = await readForms(writePdf(eisPages(p, getDb().hrForms), 'x'), 'a.pdf')
    expect(got!.data).toMatchObject({
      firstName: 'Noel', lastName: 'Peñaflor', suffix: 'Jr.', position: 'Rigger', phone: '0917 000 1111', birthdate: '1990-02-28', birthplace: 'Santa Rosa, Laguna', civilStatus: 'Married', spouse: 'Ana Peñaflor', children: 2, hired: '2024-03-01',
      homeAddress: '4 Rizal Street (rear), Calamba', permanentAddress: '9 Luna Street, Lipa', education: [{ level: 'Tertiary', school: 'Lipa College', course: 'BS Civil Engineering', year: '2011' }],
    })
    expect(got!.data.work![0]).toMatchObject({ company: 'North Steel', position: 'Helper', from: '2012', to: '2015' })
    expect(got!.data.trainings![0]).toMatchObject({ title: 'Working at Heights', by: 'Safety Center', date: 'May 2023' })
    expect(got!.notes).toEqual([])
  })
  it('reads back the Personal Data Sheet it made', async () => {
    const p = full(), [got] = await readForms(writePdf(pdsPages(p, getDb().hrForms), 'x'), 'a.pdf')
    expect(got!.data).toMatchObject({ lastName: 'Peñaflor', email: 'noel@company.example', gender: 'Male', employment: 'Contractual', birthdate: '1990-02-28', spouse: 'Ana Peñaflor' })
    expect(got!.data.education).toEqual(p.f.education.map((x) => expect.objectContaining(x)))
    expect(got!.data.work![0]).toMatchObject({ company: 'North Steel', address: 'Pasig City', reason: 'Resigned' })
  })
  it('reads what people typed into the blank forms', async () => {
    const [a] = await readForms(typeInto(eisBlank(getDb().hrForms), { 'eis.name': 'Rosa L. Ibañez', 'eis.position': 'Welder', 'eis.birth': '03/14/1991 Naga City', 'eis.school': 'Naga Tech', 'eis.level.Vocational': 'x' }), 'eis.pdf')
    expect(a!.data).toMatchObject({ firstName: 'Rosa', lastName: 'Ibañez', position: 'Welder', birthdate: '1991-03-14', birthplace: 'Naga City', education: [{ level: 'Vocational', school: 'Naga Tech' }] })
    const [b] = await readForms(typeInto(pdsBlank(getDb().hrForms), { 'pds.name': 'Rosa L. Ibañez', 'pds.gender': 'female' }), 'pds.pdf')
    expect(b!.data).toMatchObject({ lastName: 'Ibañez', gender: 'Female', employment: 'Contractual' })
  })
  it('puts everyone in one file and reads them all back', async () => {
    const list = people(getDb()), got = await readForms(writePdf(list.flatMap((p) => eisPages(p, getDb().hrForms)), 'all'), 'all.pdf')
    expect(got.map((x) => x.data.lastName)).toEqual(list.map((p) => p.e.lastName))
  })
  it('says plainly why a file cannot be read', async () => {
    const pdf = (pages: Page[]) => writePdf(pages, 'x')
    await expect(readForms(toBytes('hello'), 'x')).rejects.toThrow('not a PDF')
    await expect(readForms(pdf([{ w: 595, h: 842, ops: [], fields: [] }]), 'x')).rejects.toThrow('scan')
    await expect(readForms(pdf(reportPages(REPORTS[0]!, [], getDb().hrForms, 'All')), 'x')).rejects.toThrow('not an Employee Information Sheet')
    await expect(readForms(pdf(eisBlank(getDb().hrForms)), 'x')).rejects.toThrow('no name')
  })
  it('makes every report, with each row as wide as its headings', async () => {
    const db = getDb(), list = people(db)
    for (const r of REPORTS) {
      const rows = r.rows(list, db)
      expect(rows.length, r.id).toBeGreaterThan(0)
      for (const row of rows) expect(row, r.id).toHaveLength(r.head.length)
      const { pages } = await readPdf(writePdf(reportPages(r, rows, db.hrForms, 'All departments'), r.name))
      expect(pages[0]!.runs.map((x) => x.s).join(' '), r.id).toContain(r.name)
    }
  })
})

describe('import', () => {
  const csv = (head: string[], rows: string[][]) => [head, ...rows].map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\r\n')
  it('splits quoted cells, line breaks and semicolons', () => {
    expect(parseCsv('a,b\n"x, ""y""","1\n2"\n')).toEqual([['a', 'b'], ['x, "y"', '1\n2']])
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']])
  })
  it('changes nothing when its own export comes back', () => {
    const db = getDb(), sheet = toSheet(people(db), db), got = plan(fromCsv(csv(sheet.head, sheet.rows), 'all.csv', db).rows, db)
    expect(got).toHaveLength(people(db).length)
    expect(got.filter((p) => p.changes.length || !p.targetId).map((p) => [p.draft.lastName, p.changes])).toEqual([])
  })
  it('takes off the quote an export puts before a number that starts with a plus', () => {
    const r = fromCsv("First name,Last name,Contact number\nTeo,Alonzo,'+63 917 000 0000", 'a.csv', getDb())
    expect(r.rows[0]!.data.phone).toBe('+63 917 000 0000')
  })
  it('reports a bad cell and a column it does not know', () => {
    const r = fromCsv('First name,Last name,Birthdate,Shoe size\nTeo,Alonzo,02/30/1990,9', 'a.csv', getDb())
    expect(r.ignored).toEqual(['Shoe size'])
    expect(r.rows[0]!.notes).toEqual(['Birthdate "02/30/1990" is not a date'])
  })
  const one = (data: Partial<Draft>, source = 'a.pdf'): Incoming => ({ source, from: 'eis', data, notes: [] })
  it('updates the person already here and never clears what they have', () => {
    const p = find('Navarro'), [got] = plan([one({ firstName: p.e.firstName.toUpperCase(), lastName: p.e.lastName, middleName: 'S', phone: '0999 111 2222', homeAddress: '' })], getDb())
    expect(got).toMatchObject({ targetId: p.id, draft: { middleName: p.f.middleName, homeAddress: p.f.homeAddress, phone: '0999 111 2222' } })
    expect(got!.changes).toContain('Contact number')
  })
  it('does not mix up two people with one name and different birthdates', () => {
    const p = find('Navarro'), [got] = plan([one({ firstName: p.e.firstName, lastName: p.e.lastName, birthdate: '1970-01-01' })], getDb())
    expect(got!.targetId).toBeUndefined()
  })
  it('joins both forms of one new person, with a row id for each job', () => {
    const job = (company: string) => [{ id: 'in0', company, address: '', position: '', from: '', to: '', reason: '' }]
    const got = plan([one({ firstName: 'Ria', lastName: 'Sy', position: 'Clerk', work: job('One') }), one({ firstName: 'Ria', lastName: 'Sy', gender: 'Female', work: job('Two') }, 'b.pdf')], getDb())
    expect(got).toHaveLength(1)
    expect(got[0]).toMatchObject({ sources: ['a.pdf', 'b.pdf'], draft: { position: 'Clerk', gender: 'Female' } })
    expect(new Set(got[0]!.draft.work.map((w) => w.id)).size).toBe(2)
  })
  it('gives each new person a number and saves them all at once', () => {
    const before = getDb().employees.length, got = plan([one({ firstName: 'Ria', lastName: 'Sy', position: 'Clerk' }), one({ firstName: 'Lou', lastName: 'Go', position: 'Driver' })], getDb())
    expect(new Set(got.map((x) => x.draft.number)).size).toBe(2)
    for (const x of got) expect(problemsOf(x, got, getDb())).toEqual({})
    saveImport(got)
    expect(getDb().employees).toHaveLength(before + 2)
    expect(find('Sy')).toMatchObject({ hasFile: true, e: { position: 'Clerk' } })
  })
})
