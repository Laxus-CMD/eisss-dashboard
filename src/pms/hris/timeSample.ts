// Invented time records for the sample people, from the start of the month to the sample date.
import { addDays, seeded } from '../model'
import type { HrFile, HrTime, TimeEntry } from './types'

export const hrTimeSample = (): HrTime => ({ start: '08:00', end: '17:00', breakMinutes: 60, graceMinutes: 10, overtimeFrom: 30, days: [1, 2, 3, 4, 5], holidays: [{ date: '2026-08-31', name: 'National Heroes Day' }, { date: '2026-11-30', name: 'Bonifacio Day' }, { date: '2026-12-25', name: 'Christmas Day' }, { date: '2026-12-30', name: 'Rizal Day' }] })

const at = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
/** Only files that came with the sample get times. People someone typed in start with none. */
export function timeSample(files: readonly HrFile[], to: string): TimeEntry[] {
  const r = seeded(815), out: TimeEntry[] = []
  for (let date = `${to.slice(0, 7)}-01`; date <= to; date = addDays(date, 1)) {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay()
    if (dow === 0 || dow === 6) continue
    files.forEach((f, i) => {
      // Every pick is made for everyone, so one person's times do not depend on who else is on the list.
      const luck = r.int(1, 100), early = r.int(0, 28), behind = r.int(16, 55), stay = r.int(0, 14), extra = r.int(45, 150)
      if (f.id !== `hrf-${f.employeeId}` || f.hired > date) return
      const base = { id: `tim-${f.employeeId}-${date}`, employeeId: f.employeeId, date, note: '' }
      if (f.status === 'On leave' && date >= addDays(to, -9)) { out.push({ ...base, kind: 'leave', in: '', out: '' }); return }
      if (date === to ? i % 9 === 4 : luck > 97) return
      const start = luck < 9 ? 480 + behind : 482 - early, end = luck > 84 ? 1020 + extra : 1020 + stay
      out.push({ ...base, kind: 'work', in: at(start), out: date === to || (date === addDays(to, -1) && i === 6) ? '' : at(end) })
    })
  }
  return out
}
