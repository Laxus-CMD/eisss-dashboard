// Design 2, Task overview: task figures with their trend, daily activity, status split, a month timeline and the feed.
import { ChartColumn, CircleCheck, CircleX, ChevronLeft, ChevronRight, Clock, FolderKanban, ListChecks, LoaderCircle, Plus, RotateCw, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { cn, daysBetween, formatDay } from '../../../lib'
import { href } from '../../../nav'
import { addDays } from '../../../pms/model'
import { nameOf, useSession } from '../../../pms/store'
import { Meter, Ring } from '../../Meter'
import { Avatar, pct, useGreeting } from './bits'
import { change, useDesignData } from './data'

/** A row of fine ticks, the first `share` of them dark: how much of the whole a figure is. */
function Ticks({ share, late }: { share: number; late?: boolean }) {
  const n = 18, on = Math.round(Math.min(1, Math.max(0, share)) * n)
  return (
    <span aria-hidden className="flex h-7 items-stretch gap-1">
      {Array.from({ length: n }, (_, i) => <span key={i} className={cn('w-px rounded-full', i < on ? (late ? 'bg-late' : 'bg-ink') : 'bg-line')} />)}
    </span>
  )
}

function Figure({ icon: Icon, label, value, share, note, late }: { icon: LucideIcon; label: string; value: number; share: number; note: string; late?: boolean }) {
  return (
    <div className="surface flex flex-col !p-5" data-kpi={label}>
      <p className="flex items-center justify-between text-sm font-medium">{label}<span className="grid size-7 place-items-center rounded-full bg-side text-mute"><Icon size={14} aria-hidden /></span></p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <span className="min-w-0">
          <span data-value className={cn('num block text-3xl font-semibold tracking-tight', late && value > 0 && 'text-late')}>{value}</span>
          <span className="num mt-1 block text-xs text-mute">{note}</span>
        </span>
        <Ticks share={share} late={late} />
      </div>
    </div>
  )
}

export default function TaskOverview() {
  const d = useDesignData()
  const { db } = useSession()
  const { part, first } = useGreeting()
  const c = d.counts
  const done = change(d.done30, d.donePrev)
  const dueWeek = d.top.filter((t) => t.status === 'In Progress' && t.due && t.due >= d.now && t.due <= addDays(d.now, 7)).length
  const oldest = d.overdueTasks[0] ? daysBetween(d.overdueTasks[0].due, d.now) : 0
  const upcoming = d.top.filter((t) => t.status !== 'Completed' && t.due >= d.now).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5)
  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm">{part}, {first}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Here is your task overview</h1>
          <p className="mt-1 text-sm text-mute">Stay on track with your projects and team progress.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="num inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm"><Clock size={14} aria-hidden className="text-mute" />{formatDay(addDays(d.now, -29), { month: 'short', day: 'numeric' })} to {formatDay(d.now, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          <a href={href('Project Tasks')} className="btn-main"><Plus size={16} aria-hidden />Add task</a>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <Figure icon={ListChecks} label="Total tasks" value={c.total} share={1} note={`Across ${d.live.length} projects`} />
        <Figure icon={CircleCheck} label="Completed" value={c.done} share={c.total ? c.done / c.total : 0} note={done === null ? `${d.done30} in 30 days` : `${done >= 0 ? '↑' : '↓'} ${Math.abs(done)}% vs the 30 days before`} />
        <Figure icon={RotateCw} label="In progress" value={c.progress} share={c.total ? c.progress / c.total : 0} note={`${dueWeek} due this week`} />
        <Figure icon={CircleX} label="Overdue" value={c.overdue} share={c.total ? c.overdue / c.total : 0} late note={c.overdue ? `Oldest ${oldest} days late` : 'None late'} />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Activity />
        <section aria-label="Tasks by status" className="surface">
          <h3 className="flex items-center gap-2 font-semibold"><ChartColumn size={16} aria-hidden className="text-mute" />Tasks by status</h3>
          <p className="text-sm text-mute">All tasks across active projects</p>
          <div className="mt-5 flex flex-wrap items-center gap-8">
            <Ring value={String(c.total)} caption="tasks" parts={[
              { name: 'Not started', value: c.todo, text: String(c.todo), color: 'rgb(var(--silver))' },
              { name: 'In progress', value: c.progress - Math.min(c.progress, c.overdue), text: String(c.progress), color: 'rgb(var(--mute))' },
              { name: 'Overdue', value: Math.min(c.progress, c.overdue), text: String(c.overdue), color: 'rgb(var(--late))' },
              { name: 'Completed', value: c.done, text: String(c.done), color: 'rgb(var(--ink))' },
            ]} />
            <ul className="grid min-w-40 flex-1 gap-3 text-sm">
              {([['Not started', c.todo, 'bg-silver'], ['In progress', c.progress, 'bg-mute'], ['Overdue', c.overdue, 'bg-late'], ['Completed', c.done, 'bg-ink']] as const).map(([k, v, dot]) => (
                <li key={k} className="flex items-center gap-3"><span className={cn('size-2 rounded-full', dot)} /><span>{k}</span><span className="num ml-auto font-medium">{v}</span><span className="num w-10 text-right text-mute">{c.total ? pct(v / c.total) : '0%'}</span></li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Timeline />
        <div className="grid content-start gap-5">
          <section aria-label="Upcoming tasks" className="surface">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Upcoming tasks</h3><a href={href('My Tasks')} className="btn !min-h-8 text-sm">View all</a></div>
            <ol className="relative">
              {upcoming.map((t, i) => (
                <li key={t.id} className="grid grid-cols-[52px_16px_minmax(0,1fr)_auto] items-start gap-2 py-2">
                  <span className="num text-xs text-mute">{formatDay(t.due, { month: 'short', day: 'numeric' })}<span className="block">{formatDay(t.due, { weekday: 'short' })}</span></span>
                  <span className="relative flex h-full justify-center"><span className="mt-1 size-2 rounded-full bg-ink" />{i < upcoming.length - 1 && <span className="absolute bottom-0 top-4 w-px bg-line" />}</span>
                  <a href={`${href('Project Tasks')}?project_id=${t.projectId}`} className="min-w-0 hover:underline"><span className="block truncate text-sm font-medium">{t.name}</span><span className="block truncate text-xs text-mute">{nameOf.project(db, t.projectId)}</span></a>
                  <Avatar name={nameOf.emp(db, t.assigneeId)} className="!size-6 !border-0" />
                </li>
              ))}
              {upcoming.length === 0 && <li className="text-sm text-mute">Nothing coming up.</li>}
            </ol>
          </section>
          <section aria-label="Recent activity" className="surface">
            <h3 className="mb-3 font-semibold">Recent activity</h3>
            <ul className="grid gap-3">
              {d.audit.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-start gap-3">
                  <Avatar name={a.who} className="!size-8 !border-0" />
                  <span className="min-w-0 flex-1 text-sm"><span className="font-medium">{a.who}</span> <span className="text-mute">{a.action === 'create' ? 'added' : a.action === 'delete' ? 'deleted' : 'changed'} {a.type.toLowerCase()}</span><span className="block truncate text-xs text-mute">{a.ref}</span></span>
                  <span className="num shrink-0 text-xs text-mute">{ago(a.at, d.now)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}

const ago = (at: string, now: string) => { const n = daysBetween(at.slice(0, 10), now); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 30 ? `${n}d ago` : formatDay(at.slice(0, 10), { month: 'short', day: 'numeric' }) }

/** Tasks completed each day as bars, and tasks falling due as a line. Hover or focus a day to read it. */
function Activity() {
  const d = useDesignData()
  const [hot, setHot] = useState(d.daily.length - 1)
  const W = 600, H = 180, pad = 24
  const max = Math.max(4, ...d.daily.map((x) => Math.max(x.completed, x.due)))
  const step = (W - pad) / d.daily.length
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2)
  const line = d.daily.map((x, i) => `${i ? 'L' : 'M'}${pad + i * step + step / 2},${y(x.due)}`).join(' ')
  const sel = d.daily[hot]!
  return (
    <section aria-label="Task activity" className="surface">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="flex items-center gap-2 font-semibold"><ChartColumn size={16} aria-hidden className="text-mute" />Task activity</h3><p className="text-sm text-mute">Completed and falling due each day, last 30 days</p></div>
        <ul className="flex gap-4 text-xs text-mute"><li className="flex items-center gap-2"><span className="size-2 rounded-full bg-ink" />Completed</li><li className="flex items-center gap-2"><span className="h-px w-4 bg-mute" />Due</li></ul>
      </div>
      <p className="num mt-3 text-sm"><span className="font-medium">{formatDay(sel.day, { month: 'short', day: 'numeric' })}</span><span className="text-mute"> · {sel.completed} completed · {sel.due} due</span></p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-48 w-full" role="img" aria-label={`Tasks completed in the last 30 days: ${d.daily.reduce((s, x) => s + x.completed, 0)}`}>
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={pad} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="rgb(var(--line))" /><text x={0} y={y(max * f) + 4} fontSize="10" fill="rgb(var(--mute))">{Math.round(max * f)}</text></g>)}
        {d.daily.map((x, i) => (
          <g key={x.day} onMouseEnter={() => setHot(i)}>
            <rect x={pad + i * step} y={0} width={step} height={H - pad} fill="transparent" />
            <rect x={pad + i * step + step * 0.2} y={y(x.completed)} width={step * 0.6} height={Math.max(0, H - pad - y(x.completed))} rx={3} fill={i === hot ? 'rgb(var(--ink))' : 'rgb(var(--silver) / 0.5)'} />
            {i % 5 === 0 && <text x={pad + i * step + step / 2} y={H - 6} fontSize="10" textAnchor="middle" fill="rgb(var(--mute))">{formatDay(x.day, { month: 'short', day: 'numeric' })}</text>}
          </g>
        ))}
        <path d={line} fill="none" stroke="rgb(var(--mute))" strokeWidth="1.5" />
        <line x1={pad + hot * step + step / 2} x2={pad + hot * step + step / 2} y1={y(max)} y2={H - pad} stroke="rgb(var(--ink))" strokeDasharray="3 3" />
      </svg>
      <input type="range" min={0} max={d.daily.length - 1} value={hot} onChange={(e) => setHot(Number(e.target.value))} aria-label="Day" className="sr-only" />
    </section>
  )
}

/** Five weeks around the chosen month: each active project's current phase as a bar, with today marked. */
function Timeline() {
  const d = useDesignData()
  const [offset, setOffset] = useState(0)
  const base = new Date(`${d.now.slice(0, 7)}-01T00:00:00Z`)
  base.setUTCMonth(base.getUTCMonth() + offset)
  const start = addDays(base.toISOString().slice(0, 10), -((base.getUTCDay() + 6) % 7))
  const span = 35, end = addDays(start, span)
  const at = (day: string) => Math.min(1, Math.max(0, daysBetween(start, day) / span))
  const rows = d.projects.filter((r) => r.phase).slice(0, 6)
  const today = at(d.now)
  return (
    <section aria-label="Project timeline" className="surface">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="flex items-center gap-2 font-semibold"><FolderKanban size={16} aria-hidden className="text-mute" />Project timeline</h3><p className="text-sm text-mute">Each project's current phase</p></div>
        <span className="flex items-center gap-1">
          <span className="mr-2 text-sm font-medium">{formatDay(base.toISOString().slice(0, 10), { month: 'long', year: 'numeric' })}</span>
          <button type="button" aria-label="Earlier" onClick={() => setOffset(offset - 1)} className="grid size-8 place-items-center rounded-full border border-line hover:bg-side"><ChevronLeft size={15} /></button>
          <button type="button" aria-label="Later" onClick={() => setOffset(offset + 1)} className="grid size-8 place-items-center rounded-full border border-line hover:bg-side"><ChevronRight size={15} /></button>
        </span>
      </div>
      <div className="-mx-2 overflow-x-auto">
        <div className="min-w-[640px] px-2">
          <div className="grid grid-cols-[180px_minmax(0,1fr)] rounded-inset bg-side text-xs text-mute">
            <span className="px-3 py-2">Project</span>
            <span className="grid grid-cols-5">{Array.from({ length: 5 }, (_, w) => <span key={w} className="border-l border-line px-2 py-2">{formatDay(addDays(start, w * 7), { month: 'short', day: 'numeric' })}</span>)}</span>
          </div>
          <div className="relative">
            {today > 0 && today < 1 && (
              <span aria-hidden className="pointer-events-none absolute inset-y-0 z-10 border-l border-dashed border-ink" style={{ left: `calc(180px + (100% - 180px) * ${today})` }}>
                <span className="absolute -top-1 left-0 -translate-x-1/2 rounded-full bg-ink px-2 text-xs text-paper">Today</span>
              </span>
            )}
            {rows.map((r) => {
              const ph = r.phase!
              const a = at(ph.start || d.now), b = at(ph.end || end)
              const visible = b > 0 && a < 1 && b > a
              return (
                <div key={r.p.id} className="grid grid-cols-[180px_minmax(0,1fr)] items-center border-b border-line/60 py-3">
                  <a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} className="min-w-0 pr-3">
                    <span className="block truncate text-sm font-medium">{r.p.name}</span>
                    <span className="num mt-1 flex items-center gap-2 text-xs text-mute">{r.total} tasks<span className="w-12"><Meter value={r.progress} label={`${pct(r.progress)} complete`} /></span>{pct(r.progress)}</span>
                  </a>
                  <span className="relative h-9">
                    {visible ? (
                      <span className={cn('absolute inset-y-0 flex items-center gap-2 overflow-hidden rounded-full px-3 text-xs', isLate(ph.end, d.now) ? 'bg-late-bg text-late' : 'bg-side text-ink')} style={{ left: `${a * 100}%`, width: `${(b - a) * 100}%` }} title={`${ph.name}: ${ph.start} to ${ph.end}`}>
                        <LoaderCircle size={12} aria-hidden className="shrink-0" /><span className="truncate">{ph.name}</span>
                      </span>
                    ) : <span className="absolute inset-y-0 left-2 flex items-center text-xs text-mute">{ph.name} {(ph.end || '') < start ? 'ended before this view' : 'starts later'}</span>}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

const isLate = (end: string, now: string) => !!end && end < now
