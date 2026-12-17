// One person's days in a payroll period, with the totals and the Daily Time Record to print.
import { Download } from 'lucide-react'
import { useState } from 'react'
import { cn, formatDay } from '../../../lib'
import { today } from '../../clock'
import { downloadPdf } from '../../hris/files'
import { dtrPage } from '../../hris/forms/dtr'
import { personName } from '../../hris/rules'
import { axisFor, clock, datesIn, dayOf, entryFinder, spell, totals, trackedSince, type Period } from '../../hris/time'
import type { Person } from '../../hris/types'
import { useSession } from '../../store'
import { Sheet } from '../../ui'
import { TimeForm } from './TimeForm'
import { DayBar, DayChip, Hours, useClock } from './timeParts'

const row = 'grid w-full grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-2 py-3 text-left sm:grid-cols-[4rem_minmax(0,1fr)_10.5rem_6.5rem]'

export function TimeCard({ p, period, onClose }: { p: Person; period: Period; onClose: () => void }) {
  const { db, can } = useSession()
  const [edit, setEdit] = useState<string | null>(null)
  const at = useClock()
  const find = entryFinder(db.attendance), since = trackedSince(db.attendance), days = datesIn(period).map((date) => dayOf(p, date, find(p.id, date), db.hrTime, since))
  const t = totals(days), axis = axisFor(days, db.hrTime, at), edits = can('hris.edit')
  const figures: [string, string][] = [['Days present', String(t.present)], ['Hours', spell(t.worked)], ['Late', spell(t.late)], ['Undertime', spell(t.under)], ['Overtime', spell(t.over)], ['Absent', String(t.absent)]]
  return (
    <Sheet open wide title={personName(p)} sub={period.name} onClose={onClose}
      footer={<button type="button" className="btn-main" onClick={() => downloadPdf([dtrPage(p, days, period, db)], `Daily Time Record ${p.f.number} ${p.e.lastName} ${period.id}`)}><Download size={15} aria-hidden />Daily Time Record</button>}>
      <dl className="mb-8 grid grid-cols-3 gap-x-6 gap-y-5 md:grid-cols-6">
        {figures.map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="num mt-1 text-lg font-medium tracking-tight">{v}</dd></div>)}
      </dl>
      <div className={cn(row, 'border-b border-line text-xs text-mute')}><span>Day</span><Hours axis={axis} /></div>
      <ul className="divide-y divide-line">
        {days.map((d) => {
          const e = d.entry?.kind === 'work' ? d.entry : undefined, more = [d.over > 0 && `${spell(d.over)} overtime`, d.under > 0 && `${spell(d.under)} undertime`, d.entry?.note].filter(Boolean).join(', ')
          const body = <>
            <span className={cn('num text-sm', !d.entry && d.kind !== 'absent' && 'text-mute')}>{formatDay(d.date, { weekday: 'short', day: 'numeric' })}</span>
            <DayBar d={d} axis={axis} r={db.hrTime} at={at} />
            <span className={cn('num text-sm max-sm:order-last max-sm:col-span-2 max-sm:col-start-2', !e && !more && 'max-sm:hidden')}>{e && <>{clock(e.in)}{e.out && ` to ${clock(e.out)}`}</>}{more && <span className="block break-words text-xs text-mute">{more}</span>}</span>
            <span className="justify-self-start max-sm:justify-self-end"><DayChip d={d} /></span>
          </>
          return <li key={d.date}>{edits ? <button type="button" aria-label={`Edit ${formatDay(d.date)}`} onClick={() => setEdit(d.date)} className={cn(row, 'rounded-box transition-colors hover:bg-paper')}>{body}</button> : <div className={row}>{body}</div>}</li>
        })}
      </ul>
      {period.to >= today() && <p className="mt-4 text-sm text-mute">This period is still running. Hours count once a day has both times.</p>}
      {edit && <TimeForm key={edit} p={p} date={edit} onClose={() => setEdit(null)} />}
    </Sheet>
  )
}
