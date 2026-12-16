// Design 1, Workspace: a calm overview of projects, the task board and the calendar, with one project in focus.
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, CircleAlert, FolderKanban, ListChecks, Plus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn, formatDay } from '../../../lib'
import { href } from '../../../nav'
import { addDays, type Task } from '../../../pms/model'
import { nameOf, useSession } from '../../../pms/store'
import { isOverdue, type ScheduleHealth } from '../../../pms/tasks'
import { Meter } from '../../Meter'
import Picker from '../../Picker'
import { Chip, Status, type Tone } from '../../Pill'
import Switch from '../../Switch'
import { Avatar, Avatars, pct, useGreeting } from './bits'
import { useDesignData, type DashEvent } from './data'

type Range = 'today' | 'week' | 'month'
const RANGES: { id: Range; label: string }[] = [{ id: 'today', label: 'Today' }, { id: 'week', label: 'This week' }, { id: 'month', label: 'This month' }]
const HEALTH: Record<ScheduleHealth, Tone> = { Overdue: 'late', 'At risk': 'soon', 'On track': 'good', Complete: 'good', 'No tasks': 'neutral', 'No due dates': 'neutral' }
const KIND_DOT: Record<DashEvent['kind'], string> = { task: 'bg-ink', phase: 'bg-projects', milestone: 'bg-billing', invoice: 'bg-late' }
const KIND_NAME: Record<DashEvent['kind'], string> = { task: 'Task', phase: 'Phase', milestone: 'Milestone', invoice: 'Invoice' }
const short = (d: string) => (d ? formatDay(d, { month: 'short', day: 'numeric' }) : 'No date')

export default function Workspace() {
  const d = useDesignData()
  const { db, can } = useSession()
  const { first } = useGreeting()
  const [range, setRange] = useState<Range>('week')
  const end = range === 'today' ? d.now : addDays(d.now, range === 'week' ? 7 : 30)
  const inRange = (t: Task) => (t.status === 'Completed' ? t.completedOn >= addDays(d.now, range === 'today' ? 0 : range === 'week' ? -7 : -30) : !!t.due && (t.due <= end))
  const board = (['Not Started', 'In Progress', 'Completed'] as const).map((st) => {
    const list = d.top.filter((t) => t.status === st && inRange(t)).sort((a, b) => (st === 'Completed' ? b.completedOn.localeCompare(a.completedOn) : a.due.localeCompare(b.due)))
    return { st, list }
  })
  const stats = [
    { icon: FolderKanban, label: 'Active projects', value: d.active.length, note: `${d.live.length} in all` },
    { icon: ListChecks, label: 'Open tasks', value: d.counts.total - d.counts.done },
    { icon: CircleAlert, label: 'Overdue tasks', value: d.counts.overdue, late: d.counts.overdue > 0 },
    { icon: Users, label: 'Team members', value: d.team.length },
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Welcome back, {first}</h1>
            <p className="mt-1 text-sm text-mute">Here is a quick look at your workspace today.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Switch label="Range" value={range} onChange={setRange} options={RANGES} />
            {can('projects.create') && <a href={`${href('Add/Edit Projects')}?new=1`} className="btn-main"><Plus size={16} aria-hidden />New project</a>}
          </div>
        </header>

        <dl className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label}>
              <dd className={cn('num flex items-center gap-2 text-3xl font-semibold tracking-tight', s.late && 'text-late')}><s.icon size={16} aria-hidden className="text-mute" />{s.value}</dd>
              <dt className="mt-1 text-sm text-mute">{s.label}</dt>
            </div>
          ))}
        </dl>

        <section aria-label="Projects" className="surface mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-base font-semibold">Projects</h3><p className="text-sm text-mute">Active projects, nearest deadline first</p></div>
            <a href={href('Add/Edit Projects')} className="btn">All projects</a>
          </div>
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead><tr className="text-left text-xs text-mute">
                {['Project', 'Status', 'Progress', 'Priority', 'Deadline', ''].map((h) => <th key={h} scope="col" className="px-2 pb-2 font-medium">{h}</th>)}
              </tr></thead>
              <tbody>
                {d.projects.slice(0, 6).map((r) => (
                  <tr key={r.p.id} className="border-t border-line">
                    <td className="px-2 py-3"><span className="block font-medium">{r.p.name}</span><span className="text-xs text-mute">{r.manager}</span></td>
                    <td className="px-2 py-3"><Chip tone={HEALTH[r.health]}>{r.health}</Chip></td>
                    <td className="w-48 px-2 py-3"><span className="flex items-center gap-3"><Meter value={r.progress} label={`${pct(r.progress)} of phases complete`} /><span className="num w-10 text-right text-xs text-mute">{pct(r.progress)}</span></span></td>
                    <td className="px-2 py-3"><Status s={r.priority} /></td>
                    <td className="whitespace-nowrap px-2 py-3"><span className="num inline-flex items-center gap-2 text-mute"><CalendarDays size={14} aria-hidden />{short(r.due)}</span></td>
                    <td className="px-2 py-3 text-right"><a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-mute hover:bg-side hover:text-ink">View<ChevronRight size={14} aria-hidden /></a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-label="Task board" className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-base font-semibold">Task board</h3><p className="text-sm text-mute">{range === 'today' ? 'Due by today' : range === 'week' ? 'Due in the next 7 days, or done in the last 7' : 'Due in the next 30 days, or done in the last 30'}. Late work is included.</p></div>
            <a href={href('Project Tasks')} className="btn"><Plus size={15} aria-hidden />Add task</a>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {board.map(({ st, list }) => (
              <div key={st} className="rounded-box bg-side/60 p-3">
                <p className="mb-3 flex items-center gap-2 px-1 text-sm font-medium">{st}<span className="num rounded-full bg-card px-2 text-xs text-mute">{list.length}</span></p>
                <ul className="grid gap-3">
                  {list.slice(0, 3).map((t) => <TaskCard key={t.id} t={t} project={nameOf.project(db, t.projectId)} who={nameOf.emp(db, t.assigneeId)} />)}
                  {list.length > 3 && <li><a href={href('Project Tasks')} className="block rounded-box px-1 py-1 text-sm text-mute hover:text-ink">{list.length - 3} more</a></li>}
                  {list.length === 0 && <li className="px-1 py-2 text-sm text-mute">Nothing here.</li>}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>

      <aside className="grid content-start gap-6">
        <Calendar events={d.events} now={d.now} />
        <Spotlight />
      </aside>
    </div>
  )
}

function TaskCard({ t, project, who }: { t: Task; project: string; who: string }) {
  const late = isOverdue(t)
  return (
    <li className="surface !p-4">
      <a href={`${href('Project Tasks')}?project_id=${t.projectId}`} className="block font-medium hover:underline">{t.name}</a>
      <p className="mt-1 truncate text-xs text-mute">{project}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Status s={t.priority} />
        <span className="flex items-center gap-2">
          <span className={cn('num inline-flex items-center gap-1 text-xs', late ? 'font-medium text-late' : 'text-mute')}><CalendarDays size={12} aria-hidden />{t.status === 'Completed' ? short(t.completedOn) : short(t.due)}</span>
          <Avatar name={who} className="!size-6 !border-0" />
        </span>
      </div>
    </li>
  )
}

/** A month of dated work. A day with something on it gets a mark; picking it lists what is due. */
function Calendar({ events, now }: { events: DashEvent[]; now: string }) {
  const [month, setMonth] = useState(now.slice(0, 7))
  const [picked, setPicked] = useState(now)
  const byDay = useMemo(() => { const m = new Map<string, DashEvent[]>(); for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]); return m }, [events])
  const first = new Date(`${month}-01T00:00:00Z`)
  const lead = (first.getUTCDay() + 6) % 7
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => (i < lead || i >= lead + length ? '' : `${month}-${String(i - lead + 1).padStart(2, '0')}`))
  const move = (n: number) => { const m = new Date(first); m.setUTCMonth(m.getUTCMonth() + n); setMonth(m.toISOString().slice(0, 7)) }
  const list = byDay.get(picked) ?? []
  return (
    <section aria-label="Calendar" className="surface">
      <div className="mb-4 flex items-center justify-between">
        <div><h3 className="text-base font-semibold">Calendar</h3><p className="text-sm text-mute">Task, phase and billing dates</p></div>
      </div>
      <div className="rounded-box bg-side/60 p-3">
        <div className="mb-3 flex items-center justify-between px-1">
          <p className="font-medium">{formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}</p>
          <span className="flex gap-1">
            <button type="button" aria-label="Previous month" onClick={() => move(-1)} className="grid size-8 place-items-center rounded-full hover:bg-card"><ChevronLeft size={16} /></button>
            <button type="button" aria-label="Next month" onClick={() => move(1)} className="grid size-8 place-items-center rounded-full hover:bg-card"><ChevronRight size={16} /></button>
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-mute">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <span key={w} className="py-1">{w}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((c, i) => {
            if (!c) return <span key={i} />
            const items = byDay.get(c) ?? []
            const late = items.some((e) => e.days < 0 || c < now)
            return (
              <button key={c} type="button" onClick={() => setPicked(c)} aria-pressed={picked === c} aria-label={`${formatDay(c, { month: 'long', day: 'numeric' })}: ${items.length} due`}
                className={cn('flex aspect-square flex-col items-start justify-between rounded-inset p-1 text-left text-xs transition-colors', c === now ? 'bg-ink text-paper' : picked === c ? 'bg-card ring-1 ring-ink' : 'bg-card/60 hover:bg-card')}>
                <span className="num">{Number(c.slice(8))}</span>
                {items.length > 0 && <span className="flex gap-1">{[...new Set(items.map((e) => e.kind))].slice(0, 3).map((k) => <span key={k} className={cn('size-1 rounded-full', c === now ? 'bg-paper' : late && k === 'task' ? 'bg-late' : KIND_DOT[k])} />)}</span>}
              </button>
            )
          })}
        </div>
      </div>
      <div className="mt-4">
        <p className="mb-2 text-sm font-medium">{formatDay(picked, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
        {list.length === 0 ? <p className="text-sm text-mute">Nothing due.</p> : (
          <ul className="grid gap-2">
            {list.slice(0, 5).map((e) => (
              <li key={e.id}><a href={e.to} className="flex items-start gap-3 rounded-box p-2 hover:bg-side">
                <span className={cn('mt-1 size-2 shrink-0 rounded-full', KIND_DOT[e.kind])} />
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{e.title}</span><span className="block truncate text-xs text-mute">{KIND_NAME[e.kind]} · {e.sub}</span></span>
              </a></li>
            ))}
            {list.length > 5 && <li className="px-2 text-xs text-mute">{list.length - 5} more</li>}
          </ul>
        )}
      </div>
    </section>
  )
}

/** One project up close: progress, task counts, deadline and the people on it. */
function Spotlight() {
  const d = useDesignData()
  const [id, setId] = useState(d.projects[0]?.p.id ?? '')
  const r = d.projects.find((x) => x.p.id === id) ?? d.projects[0]
  if (!r) return null
  return (
    <section aria-label="Project in focus" className="surface">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold">Project in focus</h3>
        <Picker aria-label="Project in focus" value={r.p.id} onChange={(e) => setId(e.target.value)} className="input !min-h-8 w-44 text-sm">
          {d.projects.map((x) => <option key={x.p.id} value={x.p.id}>{x.p.name}</option>)}
        </Picker>
      </div>
      <div className="rounded-box bg-side/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="font-semibold">{r.p.name}</p><p className="mt-1 truncate text-xs text-mute">{r.customer} · {r.p.woNumber}</p></div>
          <Chip tone={HEALTH[r.health]}>{r.health}</Chip>
        </div>
        <p className="mt-4 flex justify-between text-sm"><span className="text-mute">Progress</span><span className="num font-medium">{pct(r.progress)}</span></p>
        <span className="mt-2 block"><Meter thick value={r.progress} label={`${pct(r.progress)} of phases complete`} /></span>
        <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
          {[['Tasks', r.total], ['Done', r.done], ['Overdue', r.overdue]].map(([k, v]) => (
            <div key={k}><dd className={cn('num text-xl font-semibold', k === 'Overdue' && Number(v) > 0 && 'text-late')}>{v}</dd><dt className="text-xs text-mute">{k}</dt></div>
          ))}
        </dl>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="flex items-center gap-2"><span className="num inline-flex items-center gap-1 text-sm text-mute"><CalendarDays size={14} aria-hidden />{short(r.due)}</span><Status s={r.priority} /></span>
          <Avatars names={r.team} />
        </div>
      </div>
      <a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} className="btn mt-4 w-full justify-center">View details<ArrowRight size={15} aria-hidden /></a>
    </section>
  )
}
