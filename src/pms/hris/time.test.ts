// Time in and time out: what a day adds up to, payroll periods, corrections and the printed record.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setToday, today } from '../clock'
import { addDays } from '../model'
import { commit, getDb, resetSample } from '../store'
import { removePerson } from './actions'
import { dtrPage } from './forms/dtr'
import { readPdf } from './pdf/read'
import { writePdf } from './pdf/write'
import { people } from './rules'
import { canTimeOut, checkSchedule, checkTime, clock, datesIn, dayOf, employed, periodOf, periods, spell, totals } from './time'
import { clearTime, saveTime, timeIn, timeOut } from './timeActions'
import { hrTimeSample, timeSample } from './timeSample'
import type { HrTime, TimeEntry } from './types'

const rules: HrTime = { ...hrTimeSample(), holidays: [{ date: '2026-09-18', name: 'Founding Day' }] }
const MON = '2026-09-21', SAT = '2026-09-19', HOLIDAY = '2026-09-18'
const anyone = () => people(getDb()).find((p) => p.e.lastName === 'Aquino')!
const work = (from: string, to: string, date = MON): TimeEntry => ({ id: 't', employeeId: 'x', date, kind: 'work', in: from, out: to, note: '' })
const day = (from: string, to: string, date = MON) => dayOf(anyone(), date, work(from, to, date), rules, '2026-09-01')
const draft = { kind: 'work' as const, in: '08:00', out: '17:00', note: '', until: '' }

beforeEach(() => resetSample())
afterEach(() => setToday())

describe('a day on the clock', () => {
  it.each([
    ['a usual day', '08:00', '17:00', { worked: 480, late: 0, under: 0, over: 0 }],
    ['inside the grace period', '08:10', '17:00', { late: 0 }],
    ['past the grace period, so the whole delay counts', '08:11', '17:00', { late: 11 }],
    ['leaving early', '08:00', '15:30', { worked: 390, under: 90 }],
    ['a half day with no break taken off', '08:00', '12:00', { worked: 240, under: 300 }],
    ['staying a little after the end', '08:00', '17:29', { over: 0 }],
    ['overtime', '08:00', '19:00', { worked: 600, over: 120 }],
    ['coming early is not overtime', '06:00', '17:00', { worked: 600, over: 0 }],
    ['working past midnight', '08:00', '00:30', { over: 450 }],
    ['a night shift', '22:00', '07:00', { worked: 480, late: 0, under: 0, over: 0 }],
  ])('%s', (_name, from, to, want) => { expect(day(from, to)).toMatchObject({ kind: 'present', ...want }) })
  it('never takes more off for the break than the time past five hours', () => {
    expect(day('08:00', '13:00').worked).toBe(300)
    expect(day('08:00', '13:20').worked).toBe(300)
  })
  it('counts all work on rest days and holidays as overtime', () => {
    expect(day('09:00', '12:00', SAT)).toMatchObject({ late: 0, under: 0, over: 180 })
    expect(day('09:00', '12:00', HOLIDAY)).toMatchObject({ late: 0, over: 180, holiday: 'Founding Day' })
  })
  it('names a day without times', () => {
    const p = anyone(), kind = (date: string, since = '2026-09-01') => dayOf(p, date, undefined, rules, since).kind
    expect([kind(MON), kind(SAT), kind(HOLIDAY), kind(today()), kind(addDays(today(), 1))]).toEqual(['absent', 'rest', 'holiday', 'waiting', 'none'])
    expect(kind(MON, '2026-09-22')).toBe('none')
    expect(kind(addDays(p.f.hired, -1), '2000-01-01')).toBe('none')
    expect(dayOf(p, MON, work('08:00', ''), rules, '').kind).toBe('open')
    expect(dayOf(p, today(), work('08:00', '', today()), rules, '').kind).toBe('in')
  })
  it('leaves out people who have left', () => {
    const p = structuredClone(anyone())
    Object.assign(p.f, { status: 'Left', leftOn: '2026-09-10' })
    expect([employed(p, '2026-09-10'), employed(p, '2026-09-11')]).toEqual([true, false])
  })
  it('writes times and lengths for people', () => {
    expect([clock('00:05'), clock('12:00'), clock('17:30'), spell(45), spell(60), spell(485)]).toEqual(['12:05 AM', '12:00 PM', '5:30 PM', '45m', '1h', '8h 5m'])
  })
})

describe('payroll periods', () => {
  it('splits a month at the 15th', () => {
    expect(periodOf('2026-09-15')).toMatchObject({ from: '2026-09-01', to: '2026-09-15' })
    expect(periodOf('2028-02-16')).toMatchObject({ from: '2028-02-16', to: '2028-02-29' })
    expect(datesIn(periodOf('2026-09-16'))).toHaveLength(15)
  })
  it('offers only periods that have started, across a new year', () => {
    const { halves, months } = periods('2027-01-10')
    expect(halves[0]!.from).toBe('2027-01-01')
    expect(halves[1]!.from).toBe('2026-12-16')
    expect(months.map((m) => m.id)).toEqual(['2027-01', '2026-12', '2026-11', '2026-10'])
  })
})

describe('recording time', () => {
  const free = () => people(getDb()).find((p) => p.f.status === 'Active' && !getDb().attendance.some((t) => t.employeeId === p.id && t.date === today()))!
  const of = (id: string, date = today()) => getDb().attendance.filter((t) => t.employeeId === id && t.date === date)
  it('times someone in once a day', () => {
    const p = free(), at = timeIn(p)
    expect(of(p.id)).toMatchObject([{ in: at, out: '', kind: 'work' }])
    expect(timeIn(p)).toBe('')
    expect(of(p.id)).toHaveLength(1)
  })
  it('allows a time out after midnight but not a day later', () => {
    const t = work('22:00', '', '2026-09-22')
    expect(canTimeOut(t, '2026-09-23', '06:00')).toBe(true)
    expect(canTimeOut(t, '2026-09-23', '15:00')).toBe(false)
    expect(canTimeOut(t, '2026-09-22', '21:00')).toBe(false)
    expect(canTimeOut({ ...t, out: '23:00' }, '2026-09-22', '23:30')).toBe(false)
    expect(timeOut({ ...t, id: 'gone' })).toBe('')
  })
  it('catches times that cannot be right', () => {
    expect(checkTime(draft, MON)).toEqual({})
    expect(checkTime({ ...draft, out: '' }, MON)).toEqual({})
    expect(checkTime({ ...draft, out: '07:00' }, MON).out).toContain('23h')
    expect(checkTime({ ...draft, out: '08:00' }, MON).out).toBeTruthy()
    expect(checkTime({ ...draft, in: '' }, MON).in).toBeTruthy()
    expect(checkTime(draft, addDays(today(), 1)).in).toBeTruthy()
    expect(checkTime({ ...draft, kind: 'leave', until: '2026-09-20' }, MON).until).toBeTruthy()
  })
  it('keeps the old and new times of a correction in the audit log, and says nothing when nothing changed', () => {
    const p = anyone()
    saveTime(p, MON, draft)
    saveTime(p, MON, { ...draft, out: '18:30' })
    expect(getDb().audit[0]).toMatchObject({ action: 'update', type: 'Time record', old: { out: '17:00' }, new: { out: '18:30' } })
    const n = getDb().audit.length
    expect(saveTime(p, MON, { ...draft, out: '18:30' })).toBe(0)
    expect(getDb().audit).toHaveLength(n)
    clearTime(p, of(p.id, MON)[0]!)
    expect(of(p.id, MON)).toHaveLength(0)
  })
  it('fills leave over working days only and keeps days that have a record', () => {
    const p = anyone()
    commit(null, (d) => { d.hrTime.holidays = [{ date: '2026-10-07', name: 'Holiday' }]; d.attendance.push(work('08:00', '17:00', '2026-10-06')); d.attendance[d.attendance.length - 1]!.employeeId = p.id })
    // Friday to the next Friday: a weekend, a worked Tuesday and a holiday are skipped.
    expect(saveTime(p, '2026-10-02', { ...draft, kind: 'leave', until: '2026-10-09' })).toBe(5 - 1)
    expect(of(p.id, '2026-10-06')[0]!.kind).toBe('work')
    expect(of(p.id, '2026-10-02')[0]).toMatchObject({ kind: 'leave', in: '', out: '' })
  })
  it('removes time records with the employee', () => {
    const p = anyone()
    removePerson(p)
    expect(getDb().attendance.some((t) => t.employeeId === p.id)).toBe(false)
  })
})

it('gives sample times only to sample people', () => {
  const files = getDb().hrFiles
  expect(timeSample(files.map((f) => ({ ...f, id: 'typed-in' })), today())).toEqual([])
  expect(getDb().attendance.length).toBeGreaterThan(200)
})

it('refuses a schedule that cannot work', () => {
  expect(checkSchedule(rules)).toEqual({})
  expect(checkSchedule({ ...rules, end: '07:00', days: [], holidays: [{ date: '', name: 'X' }] })).toMatchObject({ end: expect.any(String), days: expect.any(String), holidays: expect.any(String) })
  expect(checkSchedule({ ...rules, breakMinutes: 600 }).breakMinutes).toBeTruthy()
})

it('prints a whole month on one Daily Time Record', async () => {
  const db = getDb(), p = anyone(), month = periods().months.find((m) => m.id === '2026-08')!, days = datesIn(month).map((d) => dayOf(p, d, d === '2026-08-03' ? work('08:00', '19:00', d) : undefined, db.hrTime, '2026-08-01'))
  const page = dtrPage(p, days, month, db), { pages } = await readPdf(writePdf([page], 'x')), text = pages[0]!.runs.map((r) => r.s).join(' ')
  for (const s of ['Daily Time Record', 'Nestor R. Aquino', 'August 2026', 'Aug 31', 'National Heroes Day', '7:00 PM', 'Absent']) expect(text).toContain(s)
  expect(totals(days)).toMatchObject({ present: 1, worked: 600, over: 120, absent: 19 })
  // Nothing runs into the signature lines at the foot of the page.
  expect(pages[0]!.runs.filter((r) => r.y < 70).map((r) => r.s.trim())).toEqual(['Employee', 'Verified by'])
})
