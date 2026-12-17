// Saving time records. A time in or out from the button is kept on the record alone. Corrections, leave and removals are also
// written to the audit log with both times, since those change what someone is paid for.
import { today } from '../clock'
import { commit, getDb, now, uid } from '../store'
import { personName } from './rules'
import { canTimeOut, datesIn, employed, isTime, type TimeDraft, weekday } from './time'
import type { HrTime, Person, TimeEntry } from './types'

const says = (t: TimeEntry | undefined) => (!t ? null : t.kind === 'leave' ? { leave: 'Yes' } : { in: t.in, out: t.out || 'None' })
const find = (id: string, date: string) => getDb().attendance.find((t) => t.employeeId === id && t.date === date)

/** Records a time in for today. Returns the time, or nothing when the day already has a record. */
export function timeIn(p: Person): string {
  const date = today(), at = now().slice(11, 16)
  if (find(p.id, date)) return ''
  commit(null, (d) => { d.attendance.push({ id: uid('tim'), employeeId: p.id, date, kind: 'work', in: at, out: '', note: '' }) })
  return at
}
export function timeOut(t: TimeEntry): string {
  const at = now().slice(11, 16), live = getDb().attendance.find((x) => x.id === t.id)
  if (!live || !canTimeOut(live, today(), at)) return ''
  commit(null, (d) => { d.attendance.find((x) => x.id === t.id)!.out = at })
  return at
}

/** Saves a correction. Leave with a last day fills every working day up to it that has no record yet. Returns how many days changed. */
export function saveTime(p: Person, date: string, draft: TimeDraft): number {
  const before = find(p.id, date), { hrTime } = getDb()
  const entry: TimeEntry = { id: before?.id ?? uid('tim'), employeeId: p.id, date, kind: draft.kind, in: draft.kind === 'work' ? draft.in : '', out: draft.kind === 'work' && isTime(draft.out) ? draft.out : '', note: draft.note.trim() }
  const more = draft.kind === 'leave' && draft.until > date ? datesIn({ from: date, to: draft.until }).slice(1).filter((x) => hrTime.days.includes(weekday(x)) && !hrTime.holidays.some((h) => h.date === x) && employed(p, x) && !find(p.id, x)) : []
  if (!more.length && before && JSON.stringify({ ...before, id: '' }) === JSON.stringify({ ...entry, id: '' })) return 0
  commit({ action: before ? 'update' : 'create', type: 'Time record', refId: entry.id, ref: `${personName(p)}, ${date}${more.length ? ` to ${more[more.length - 1]}` : ''}`, old: says(before), new: says(entry) }, (d) => {
    d.attendance = [...d.attendance.filter((t) => t.id !== entry.id), entry, ...more.map((x): TimeEntry => ({ ...entry, id: uid('tim'), date: x }))]
  })
  return more.length + 1
}
export function clearTime(p: Person, t: TimeEntry) {
  commit({ action: 'delete', type: 'Time record', refId: t.id, ref: `${personName(p)}, ${t.date}`, old: says(t), new: null }, (d) => { d.attendance = d.attendance.filter((x) => x.id !== t.id) })
}
export function saveSchedule(next: HrTime) {
  const { holidays, ...was } = getDb().hrTime, { holidays: list, ...will } = next
  commit({ action: 'update', type: 'Work schedule', refId: 'hrTime', ref: 'Work schedule', old: { ...was, days: was.days.join(' '), holidays: holidays.length }, new: { ...will, days: will.days.join(' '), holidays: list.length } }, (d) => { d.hrTime = next })
}
