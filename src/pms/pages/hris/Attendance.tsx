// Attendance: who is in today, with time in and time out on each row, and the timesheet for each payroll period.
import { ChevronLeft, ChevronRight, Clock, LogIn, LogOut, Pencil } from 'lucide-react'
import { useMemo, useState } from 'react'
import Switch from '../../../components/Switch'
import { cn, formatDay } from '../../../lib'
import { today } from '../../clock'
import { departmentName, listName, people, personName } from '../../hris/rules'
import { axisFor, canTimeOut, clock, dayOf, employed, entryFinder, periodOf, spell, totals, trackedSince, type Day, type Period } from '../../hris/time'
import { timeIn, timeOut } from '../../hris/timeActions'
import type { Person } from '../../hris/types'
import { addDays } from '../../model'
import { toast, useSession } from '../../store'
import { IconBtn, Note, PageHead, SearchBox, Select, Toolbar } from '../../ui'
import { Figures } from '../billing/Figures'
import { Photo } from './parts'
import { Schedule } from './Schedule'
import { TimeCard } from './TimeCard'
import { TimeForm } from './TimeForm'
import { DayBar, DayChip, Hours, useClock } from './timeParts'
import { Timesheet } from './Timesheet'

type View = 'day' | 'sheet'
const VIEWS = [{ id: 'day', label: 'Daily' }, { id: 'sheet', label: 'Timesheet' }] as const
const SHOW = ['Not in', 'In now', 'Late', 'On leave'] as const
const FITS: Record<(typeof SHOW)[number], (d: Day) => boolean> = { 'Not in': (d) => d.kind === 'waiting' || d.kind === 'absent', 'In now': (d) => d.kind === 'in', Late: (d) => d.late > 0, 'On leave': (d) => d.kind === 'leave' }
const PAGE = 50

export function Attendance() {
  const { can } = useSession()
  const [view, setView] = useState<View>('day')
  const [date, setDate] = useState(today())
  const [period, setPeriod] = useState<Period>(() => periodOf(today()))
  const [rules, setRules] = useState(false)
  const at = useClock()
  return (
    <div>
      <PageHead title="Attendance" count={`${formatDay(today(), { weekday: 'long', month: 'long', day: 'numeric' })}, ${clock(at)}`}>
        {can('hris.edit') && <button type="button" className="btn" onClick={() => setRules(true)}><Clock size={15} aria-hidden />Work schedule</button>}
      </PageHead>
      <div className="mb-5"><Switch label="View" value={view} options={VIEWS} onChange={setView} /></div>
      {view === 'day' ? <Daily date={date} setDate={setDate} at={at} onMissing={(d) => { setPeriod(periodOf(d)); setView('sheet') }} /> : <Timesheet period={period} setPeriod={setPeriod} />}
      {rules && <Schedule onClose={() => setRules(false)} />}
    </div>
  )
}

function Daily({ date, setDate, at, onMissing }: { date: string; setDate: (d: string) => void; at: string; onMissing: (date: string) => void }) {
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [dep, setDep] = useState('')
  const [show, setShow] = useState<(typeof SHOW)[number] | ''>('')
  const [card, setCard] = useState<string | null>(null)
  const [edit, setEdit] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)
  const r = db.hrTime, edits = can('hris.edit'), isToday = date === today()
  const everyone = useMemo(() => people(db), [db])
  const days = useMemo(() => {
    const find = entryFinder(db.attendance), since = trackedSince(db.attendance)
    return everyone.filter((p) => employed(p, date) || find(p.id, date)).map((p) => ({ p, d: dayOf(p, date, find(p.id, date), db.hrTime, since) }))
  }, [everyone, db.attendance, db.hrTime, date])
  const all = days.map((x) => x.d), t = totals(all), count = (...kinds: Day['kind'][]) => all.filter((d) => kinds.includes(d.kind)).length
  const needle = q.trim().toLowerCase()
  const rows = days.filter(({ p, d }) => (!show || FITS[show](d)) && (!dep || p.f.departmentId === dep) && (!needle || `${personName(p)} ${listName(p)} ${p.f.number} ${p.e.position}`.toLowerCase().includes(needle)))
  const axis = axisFor(all, r, isToday ? at : undefined)
  const departments = db.costCenters.filter((c) => days.some(({ p }) => p.f.departmentId === c.id)).map((c) => ({ value: c.id, label: c.name })).sort((a, b) => a.label.localeCompare(b.label))
  // A shift that started yesterday can still end now, so it is not missing yet.
  const missing = db.attendance.filter((x) => x.kind === 'work' && !x.out && x.date < today() && x.date >= addDays(today(), -45) && !canTimeOut(x, today(), at)).sort((a, b) => b.date.localeCompare(a.date))
  const chosen = everyone.find((p) => p.id === card), editing = everyone.find((p) => p.id === edit)
  const holiday = r.holidays.find((h) => h.date === date)?.name, off = holiday ? `${holiday} is a holiday.` : count('rest') ? 'This is a rest day.' : ''

  const punch = (p: Person, d: Day) => {
    const time = d.entry ? timeOut(d.entry) : timeIn(p)
    toast(time ? `${personName(p)} timed ${d.entry ? 'out' : 'in'} at ${clock(time)}` : 'This day already has a record. Edit it to change the times.')
  }
  const action = (p: Person, d: Day) => {
    if (d.entry && canTimeOut(d.entry, today(), at)) return <button type="button" className="btn w-28 justify-center" aria-label={`Time out ${personName(p)}`} onClick={() => punch(p, d)}><LogOut size={15} aria-hidden />Time out</button>
    if (isToday && !d.entry) return <button type="button" className="btn w-28 justify-center" aria-label={`Time in ${personName(p)}`} onClick={() => punch(p, d)}><LogIn size={15} aria-hidden />Time in</button>
    return null
  }
  const grid = cn('lg:grid lg:items-center lg:gap-6', edits ? 'lg:grid-cols-[14rem_minmax(0,1fr)_10.5rem_6.5rem_10rem]' : 'lg:grid-cols-[14rem_minmax(0,1fr)_10.5rem_6.5rem]')
  return (
    <div className="grid gap-5">
      <Figures label={`Attendance on ${formatDay(date)}`} items={[
        { label: 'Present', value: `${t.present} of ${all.length - count('rest', 'holiday', 'none')}`, note: isToday ? `${count('in')} in now` : `${spell(t.worked)} worked in all` },
        { label: 'Late', value: String(t.lates), note: t.lates ? `${spell(t.late)} in all` : 'None' },
        isToday ? { label: 'Not in yet', value: String(count('waiting')), note: `Work starts at ${clock(r.start)}` } : { label: 'Absent', value: String(t.absent), note: t.open ? `${t.open} without a time out` : 'No time outs missing' },
        { label: 'On leave', value: String(t.leave) },
      ]} />
      {missing.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-box bg-soon-bg px-4 py-3 text-sm text-soon"><span className="flex-1">{missing.length === 1 ? '1 earlier day has no time out.' : `${missing.length} earlier days have no time out.`}</span><button type="button" className="rounded-mark font-medium underline underline-offset-4" onClick={() => onMissing(missing[0]!.date)}>Review in Timesheet</button></div>}
      {off && <Note tone="info">{off} Time worked counts as overtime.</Note>}
      <div>
        <Toolbar>
          <div className="flex items-center gap-1 max-sm:w-full">
            <IconBtn label="Day before" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={18} /></IconBtn>
            <input type="date" aria-label="Day" value={date} max={today()} onChange={(e) => { const v = e.target.value; if (/^20\d{2}-\d{2}-\d{2}$/.test(v) && v <= today()) setDate(v) }} className="input num !w-40" />
            {!isToday && <><IconBtn label="Day after" onClick={() => setDate(addDays(date, 1))}><ChevronRight size={18} /></IconBtn><button type="button" className="btn ml-1" onClick={() => setDate(today())}>Today</button></>}
          </div>
          <SearchBox value={q} onChange={setQ} label="Search employees" />
          <Select label="Department" value={dep} onChange={setDep} options={departments} all="All departments" className="w-48 max-sm:w-auto max-sm:flex-1" />
          <Select label="Show" value={show} onChange={setShow} options={SHOW} all="Everyone" className="w-36 max-sm:w-auto max-sm:flex-1" />
        </Toolbar>
        <section aria-label={`Time records for ${formatDay(date)}`} className="surface !p-3">
          <div className={cn(grid, 'hidden rounded-inset bg-side px-4 py-3 text-xs font-medium text-mute')}><span>Employee</span><Hours axis={axis} /><span>Time in and out</span><span>Status</span></div>
          {rows.length === 0 ? <p className="py-12 text-center text-mute">{everyone.length ? 'No employee matches.' : 'No employees yet. Add them on the Employees tab.'}</p> : (
            <ul className="divide-y divide-line">
              {rows.slice(0, shown).map(({ p, d }) => {
                const e = d.entry?.kind === 'work' ? d.entry : undefined
                return (
                  <li key={p.id} className={cn(grid, 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-2 py-3 sm:px-4')}>
                    <button type="button" onClick={() => setCard(p.id)} className="group flex min-w-0 items-center gap-3 rounded-mark text-left"><Photo p={p} /><span className="min-w-0"><span className="block truncate font-medium group-hover:underline">{listName(p)}</span><span className="block truncate text-xs text-mute">{departmentName(db, p.f.departmentId) || p.e.position}</span></span></button>
                    <span className="max-lg:hidden"><DayBar d={d} axis={axis} r={r} at={at} /></span>
                    <span className={cn('num text-sm', !e && 'max-lg:invisible')}>{e && <>{clock(e.in)}{e.out && ` to ${clock(e.out)}`}</>}{d.worked > 0 && <span className="text-xs text-mute max-lg:ml-2 lg:block">{spell(d.worked)}{d.over > 0 && `, ${spell(d.over)} overtime`}</span>}</span>
                    <span className="max-lg:justify-self-end"><DayChip d={d} /></span>
                    {edits && <span className="flex items-center justify-end gap-1 max-lg:col-start-2 max-lg:row-start-1">{action(p, d)}<IconBtn label={`Edit times of ${personName(p)}`} onClick={() => setEdit(p.id)}><Pencil size={15} /></IconBtn></span>}
                  </li>
                )
              })}
            </ul>
          )}
          {rows.length > shown && <p className="pt-3 text-center"><button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>Show more</button></p>}
        </section>
      </div>
      {chosen && <TimeCard p={chosen} period={periodOf(date)} onClose={() => setCard(null)} />}
      {editing && <TimeForm key={`${editing.id}${date}`} p={editing} date={date} onClose={() => setEdit(null)} />}
    </div>
  )
}
