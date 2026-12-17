// Time in and time out: what a day on the clock adds up to against the work schedule, and the payroll periods it is totalled in.
import { daysBetween, formatDay } from '../../lib'
import { today } from '../clock'
import { addDays } from '../model'
import type { HrTime, Person, TimeEntry } from './types'

const DAY = 1440
/** Longer than this between time in and time out is a mistake, not a shift. */
export const MAX_SHIFT = 16 * 60
/** A break is taken off only when someone stayed longer than this. */
const BREAK_AFTER = 5 * 60
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
export const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
/** "17:05" as "5:05 PM". */
export const clock = (t: string) => (t ? `${Number(t.slice(0, 2)) % 12 || 12}:${t.slice(3, 5)} ${Number(t.slice(0, 2)) < 12 ? 'AM' : 'PM'}` : '')
export const spell = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`)
/** Minutes from time in to time out. A time out that is earlier on the clock is on the next day. */
export const span = (from: string, to: string) => (minutes(to) - minutes(from) + DAY) % DAY
export const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay()
export const regularDay = (r: HrTime) => Math.max(0, minutes(r.end) - minutes(r.start) - r.breakMinutes)

/** Whether someone worked here on that day. */
export function employed({ f }: Pick<Person, 'f'>, date: string) {
  const from = f.hired || f.createdAt
  return (!from || from <= date) && (f.status !== 'Left' || !f.leftOn || f.leftOn >= date)
}

export type DayKind = 'in' | 'present' | 'open' | 'leave' | 'absent' | 'waiting' | 'rest' | 'holiday' | 'none'
export interface Day { date: string; kind: DayKind; entry?: TimeEntry; worked: number; late: number; under: number; over: number; holiday: string }

/** The first day anyone has a time record. Nobody is absent before the company started using this. */
export const trackedSince = (list: readonly TimeEntry[]) => list.reduce((a, t) => (!a || t.date < a ? t.date : a), '')

export function dayOf(p: Pick<Person, 'f'>, date: string, entry: TimeEntry | undefined, r: HrTime, since: string): Day {
  const holiday = r.holidays.find((h) => h.date === date)?.name ?? '', workday = !holiday && r.days.includes(weekday(date))
  const day: Day = { date, kind: 'none', entry, worked: 0, late: 0, under: 0, over: 0, holiday }
  if (entry?.kind === 'leave') return { ...day, kind: 'leave' }
  if (entry) {
    const start = minutes(r.start), end = minutes(r.end), from = minutes(entry.in)
    // Someone who comes in after the usual hours is on a night shift, so the day schedule does not judge them.
    const onSchedule = workday && from < end
    if (onSchedule && from > start + r.graceMinutes) day.late = from - start
    if (!entry.out) return { ...day, kind: date === today() ? 'in' : 'open' }
    const stayed = span(entry.in, entry.out), to = from + stayed
    day.worked = stayed > BREAK_AFTER ? Math.max(BREAK_AFTER, stayed - r.breakMinutes) : stayed
    if (onSchedule) day.under = Math.max(0, end - Math.max(to, start))
    const extra = !workday ? day.worked : onSchedule ? to - end : day.worked - regularDay(r)
    day.over = extra >= Math.max(1, r.overtimeFrom) ? extra : 0
    return { ...day, kind: 'present' }
  }
  if (!employed(p, date)) return day
  if (holiday) return { ...day, kind: 'holiday' }
  if (!workday) return { ...day, kind: 'rest' }
  if (date === today()) return { ...day, kind: p.f.status === 'On leave' ? 'leave' : 'waiting' }
  return { ...day, kind: date < today() && since && date >= since ? 'absent' : 'none' }
}

export interface Totals { present: number; worked: number; lates: number; late: number; under: number; over: number; absent: number; leave: number; open: number }
export const totals = (days: readonly Day[]): Totals => days.reduce<Totals>((t, d) => ({
  present: t.present + Number(d.kind === 'present' || d.kind === 'in' || d.kind === 'open'), worked: t.worked + d.worked, lates: t.lates + Number(d.late > 0), late: t.late + d.late, under: t.under + d.under, over: t.over + d.over,
  absent: t.absent + Number(d.kind === 'absent'), leave: t.leave + Number(d.kind === 'leave'), open: t.open + Number(d.kind === 'open'),
}), { present: 0, worked: 0, lates: 0, late: 0, under: 0, over: 0, absent: 0, leave: 0, open: 0 })

/** Finds an entry by person and day without going through the whole list each time. */
export function entryFinder(list: readonly TimeEntry[]) {
  const map = new Map(list.map((t) => [`${t.employeeId} ${t.date}`, t]))
  return (employeeId: string, date: string) => map.get(`${employeeId} ${date}`)
}
export const datesIn = ({ from, to }: Pick<Period, 'from' | 'to'>) => Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, i) => addDays(from, i))

// ---------- Payroll periods ----------

/** Half a month, the 1st to the 15th or the 16th to the end, or a whole month. */
export interface Period { id: string; from: string; to: string; name: string }
const monthEnd = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).toISOString().slice(0, 10)
const half = (ym: string, second: boolean): Period => {
  const from = `${ym}-${second ? '16' : '01'}`, to = second ? monthEnd(ym) : `${ym}-15`
  return { id: `${ym}-${second ? 2 : 1}`, from, to, name: `${formatDay(from)} to ${Number(to.slice(8))}, ${ym.slice(0, 4)}` }
}
const monthsBack = (iso: string, n: number) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 - n, 1)).toISOString().slice(0, 7)
export const periodOf = (iso: string) => half(iso.slice(0, 7), Number(iso.slice(8)) > 15)
export function periods(on = today()) {
  const halves = [0, 1, 2, 3].flatMap((n) => [half(monthsBack(on, n), true), half(monthsBack(on, n), false)]).filter((p) => p.from <= on)
  const months = [0, 1, 2, 3].map((n): Period => { const ym = monthsBack(on, n); return { id: ym, from: `${ym}-01`, to: monthEnd(ym), name: formatDay(`${ym}-01`, { month: 'long', year: 'numeric' }) } })
  return { halves, months }
}

// ---------- Corrections ----------

export interface TimeDraft { kind: TimeEntry['kind']; in: string; out: string; note: string; until: string }
export type TimeErrors = Partial<Record<keyof TimeDraft, string>>
export function checkTime(d: TimeDraft, date: string): TimeErrors {
  const e: TimeErrors = {}
  if (d.kind === 'leave') {
    if (d.until && d.until < date) e.until = 'This is before the first day.'
    else if (d.until && daysBetween(date, d.until) > 366) e.until = 'Leave can be at most one year at a time.'
    return e
  }
  if (date > today()) e.in = 'This day has not come yet.'
  else if (!isTime(d.in)) e.in = 'Enter the time in.'
  if (d.out && !isTime(d.out)) e.out = 'Enter a valid time.'
  else if (d.out && d.out === d.in) e.out = 'This is the same as the time in.'
  else if (d.out && isTime(d.in) && span(d.in, d.out) > MAX_SHIFT) e.out = `That is ${spell(span(d.in, d.out))}. Check both times.`
  return e
}
/** Whether a time out now would still belong to this time in, even past midnight. */
export function canTimeOut(t: TimeEntry, on: string, at: string) {
  if (t.kind !== 'work' || t.out) return false
  const passed = daysBetween(t.date, on) * DAY + minutes(at) - minutes(t.in)
  return passed > 0 && passed <= MAX_SHIFT
}

export type ScheduleErrors = Partial<Record<'start' | 'end' | 'breakMinutes' | 'days' | 'holidays', string>>
export function checkSchedule(d: HrTime): ScheduleErrors {
  const e: ScheduleErrors = {}
  if (!isTime(d.start)) e.start = 'Enter the start time.'
  if (!isTime(d.end)) e.end = 'Enter the end time.'
  else if (isTime(d.start) && minutes(d.end) <= minutes(d.start)) e.end = 'This must be after the start.'
  else if (isTime(d.start) && d.breakMinutes >= minutes(d.end) - minutes(d.start)) e.breakMinutes = 'The break is longer than the day.'
  if (!d.days.length) e.days = 'Choose at least one working day.'
  if (d.holidays.some((h) => !h.date || !h.name.trim())) e.holidays = 'Each holiday needs a date and a name.'
  else if (new Set(d.holidays.map((h) => h.date)).size < d.holidays.length) e.holidays = 'Two holidays have the same date.'
  return e
}

/** The hours a set of day bars runs across, in minutes. Wide enough for the schedule and for everyone's times. */
export interface Axis { from: number; to: number }
export function axisFor(days: readonly Day[], r: HrTime, at?: string): Axis {
  const marks = days.flatMap(({ entry: e, kind }) => (e?.kind === 'work' ? [minutes(e.in), minutes(e.in) + (e.out ? span(e.in, e.out) : kind === 'in' && at ? Math.max(0, minutes(at) - minutes(e.in)) : 0)] : []))
  return { from: Math.floor((Math.min(minutes(r.start), ...marks) - 30) / 60) * 60, to: Math.ceil((Math.max(minutes(r.end), ...marks) + 30) / 60) * 60 }
}
