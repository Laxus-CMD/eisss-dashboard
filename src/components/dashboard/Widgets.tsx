// Widgets: a gallery of small live views on the same data. Add the ones you want to your own board, in your order.
import { ArrowLeft, ArrowRight, ChevronRight, Minus, Plus, Search, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { TERRITORIES } from '../../data/salesData'
import { cn, formatDay, storage } from '../../lib'
import { href } from '../../nav'
import { agingReport } from '../../pms/aging'
import { profitTotals, projectProfits } from '../../pms/profit'
import { shortPeso } from '../../pms/rules'
import { today } from '../../pms/clock'
import { addDays } from '../../pms/model'
import { nameOf, useSession } from '../../pms/store'
import { isOverdue } from '../../pms/tasks'
import { byStage, figures, monthly, short } from '../../sales'
import { Meter, Parts, Ring } from '../Meter'
import Picker from '../Picker'
import { COLOR } from '../territories/PhMap'
import { healthParts, sections } from './figures'
import { metricsFor } from './metrics'
import { Avatar } from '../Avatar'
import { commitments } from './work'

const pct = (n: number) => `${Math.round(n * 100)}%`

/** Top-level tasks on projects that are not archived, counted the way the Tasks page counts them. */
function useTasks() {
  const { db } = useSession()
  return useMemo(() => {
    const now = today(), live = new Set(db.projects.filter((p) => !p.archived).map((p) => p.id))
    const top = db.tasks.filter((t) => live.has(t.projectId) && !t.parentId)
    const done = top.filter((t) => t.status === 'Completed').length
    const overdue = top.filter((t) => isOverdue(t, now)).sort((a, b) => a.due.localeCompare(b.due))
    const done30 = db.tasks.filter((t) => live.has(t.projectId) && t.status === 'Completed' && t.completedOn > addDays(now, -30) && t.completedOn <= now).length
    return { top, total: top.length, done, overdue, done30 }
  }, [db])
}

type Group = 'Sales and finance' | 'Projects and tasks'
type Needs = 'sales' | 'projects' | 'billing'
interface Widget { id: string; title: string; about: string; group: Group; needs: Needs; to: string; Body: () => ReactNode }

const LATE = 'rgb(var(--late))', SOON = 'rgb(var(--soon))', INK = 'rgb(var(--ink))'

/** Columns from one base line, the last one dark. */
function Bars({ values, labels }: { values: number[]; labels?: string[] }) {
  const max = Math.max(1, ...values)
  return (
    <span className="mt-3 flex h-20 items-end gap-2" role="img" aria-label={values.map((v, i) => `${labels?.[i] ?? i + 1}: ${short(v)}`).join(', ')}>
      {values.map((v, i) => (
        <span key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className={cn('grow-up w-full max-w-6 rounded-t-mark', i === values.length - 1 ? 'bg-ink' : 'bg-silver/60')} style={{ height: `${Math.max(4, (v / max) * 100)}%` }} />
          {labels && <span className="text-xs text-mute">{labels[i]}</span>}
        </span>
      ))}
    </span>
  )
}

const Big = ({ children, late }: { children: ReactNode; late?: boolean }) => <p className={cn('num text-2xl font-semibold tracking-tight', late && 'text-late')}>{children}</p>
const Small = ({ children }: { children: ReactNode }) => <p className="num mt-1 text-xs text-mute">{children}</p>

function BookedW() {
  const f = figures(null, 'quarter'), months = monthly(null).slice(-5)
  return <><Big>{short(f.booked)}</Big><Small>{f.change === null ? 'This quarter' : `${f.change >= 0 ? '↑' : '↓'} ${Math.abs(f.change)}% vs last quarter`}</Small><Bars values={months.map((m) => m.booked)} labels={months.map((m) => m.label)} /></>
}
function PipelineW() {
  const f = figures(null, 'quarter'), stages = byStage(f.open).filter((s) => s.pipeline > 0), max = Math.max(1, ...stages.map((s) => s.pipeline))
  return <><Big>{short(f.pipeline)}</Big><Small>{f.open.length} open pursuits</Small><ul className="mt-3 grid gap-2">{stages.map((s) => <li key={s.id} className="grid grid-cols-[72px_minmax(0,1fr)_56px] items-center gap-2 text-xs"><span className="truncate text-mute">{s.label}</span><Meter value={s.pipeline / max} color="rgb(var(--sales))" label={`${s.label}: ${short(s.pipeline)}`} /><span className="num text-right">{short(s.pipeline)}</span></li>)}</ul></>
}
function TerritoryW() {
  const rows = TERRITORIES.map((t) => ({ t, f: figures(t.slug, 'quarter') })).sort((a, b) => b.f.booked - a.f.booked)
  return <ul className="grid gap-3">{rows.map(({ t, f }) => <li key={t.slug}><p className="mb-1 flex justify-between text-sm"><span>{t.name}</span><span className="num font-medium">{short(f.booked)}</span></p><Meter value={f.target ? f.booked / f.target : 0} color={COLOR[t.slug]} label={`${t.name}: ${pct(f.target ? f.booked / f.target : 0)} of target`} /></li>)}</ul>
}
function CollectionsW() {
  const { db } = useSession(), r = agingReport(db), t = profitTotals(projectProfits(db, db.projects.filter((p) => !p.archived)))
  const collected = t.billed - r.total
  return <><Big>{shortPeso(Math.max(0, collected))}</Big><Small>collected of {shortPeso(t.billed)} invoiced</Small><span className="mt-4 block"><Meter thick value={t.billed ? collected / t.billed : 0} color="rgb(var(--billing))" label={`${pct(t.billed ? collected / t.billed : 0)} collected`} /></span><Small>{pct(t.billed ? collected / t.billed : 0)} collected · {shortPeso(r.total)} still owed</Small></>
}
function AgingW() {
  const { db } = useSession(), r = agingReport(db)
  return <><Big late={r.overdue > 0}>{shortPeso(r.overdue)}</Big><Small>overdue of {shortPeso(r.total)} owed</Small><span className="mt-4 block"><Parts parts={r.rows.map((b, i) => ({ name: b.label, value: b.amount, text: shortPeso(b.amount), color: ['rgb(var(--silver))', SOON, 'rgb(var(--late) / 0.6)', LATE][i]! }))} /></span><ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">{r.rows.map((b) => <li key={b.id} className="flex justify-between"><span className="text-mute">{b.label}</span><span className="num">{shortPeso(b.amount)}</span></li>)}</ul></>
}
function ProfitW() {
  const { db } = useSession(), m = metricsFor(db, { manager: '', months: 6 }), t = profitTotals(projectProfits(db, m.rows.map((r) => r.p)))
  return <><Big late={t.profit < 0}>{shortPeso(t.profit)}</Big><Small>{t.margin === null ? 'Nothing invoiced yet' : `${pct(t.margin)} margin on ${shortPeso(t.billed)} invoiced`}</Small><span className="mt-4 block"><Meter thick value={Math.abs(t.margin ?? 0)} color={t.profit < 0 ? LATE : INK} label={`${pct(t.margin ?? 0)} margin`} /></span><Small>Planned margin {t.plannedMargin === null ? 'none' : pct(t.plannedMargin)}</Small></>
}
function CompletionW() {
  const d = useTasks(), share = d.total ? d.done / d.total : 0
  return <><Big>{pct(share)}</Big><Small>{d.done} of {d.total} tasks done</Small><span className="mt-4 block"><Meter thick value={share} label={`${pct(share)} of tasks done`} /></span><Small>{d.done30} finished in the last 30 days</Small></>
}
function HealthW() {
  const { db } = useSession(), m = metricsFor(db, { manager: '', months: 6 }), parts = healthParts(m.health)
  return <div className="flex items-center gap-5 [&>div]:size-28"><Ring parts={parts} value={String(m.rows.length)} caption="active" /><ul className="grid flex-1 gap-2 text-sm">{parts.map((p) => <li key={p.name} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: p.color }} /><span className="text-mute">{p.name}</span><span className="num ml-auto font-medium">{p.value}</span></li>)}</ul></div>
}
function OverdueW() {
  const d = useTasks(), { db } = useSession()
  return <><Big late={d.overdue.length > 0}>{d.overdue.length}</Big><Small>tasks past their due date</Small><ul className="mt-3 grid gap-2">{d.overdue.slice(0, 3).map((t) => <li key={t.id} className="flex items-center gap-2 text-sm"><Avatar name={nameOf.emp(db, t.assigneeId)} className="!size-6" /><span className="min-w-0 flex-1 truncate">{t.name}</span><span className="num text-xs text-late">{formatDay(t.due, { month: 'short', day: 'numeric' })}</span></li>)}</ul></>
}
function DeadlinesW() {
  const { db, can } = useSession(), m = metricsFor(db, { manager: '', months: 6 })
  const next = useMemo(() => commitments(db, m, can, { days: 30, tasks: 'all', phases: true }).slice(0, 4), [db, m, can])
  if (!next.length) return <p className="text-sm text-mute">Nothing due in the next 30 days.</p>
  return <ul className="grid gap-3">{next.map((e) => <li key={e.key} className="flex min-w-0 items-start gap-3 text-sm"><span className="num w-12 shrink-0 rounded-inset bg-side py-1 text-center text-xs">{formatDay(e.date, { month: 'short', day: 'numeric' })}</span><span className="min-w-0"><span className="block truncate font-medium">{e.title}</span><span className="block truncate text-xs text-mute">{e.sub}</span></span></li>)}</ul>
}
function BudgetW() {
  const { db } = useSession(), m = metricsFor(db, { manager: '', months: 6 }), used = m.budget.total ? m.budget.spent / m.budget.total : 0, over = m.rows.filter((r) => r.over).length
  return <><Big late={used > 1}>{pct(used)}</Big><Small>{shortPeso(m.budget.spent)} of {shortPeso(m.budget.total)}</Small><span className="mt-4 block"><Meter thick value={used} color={used > 1 ? LATE : INK} label={`${pct(used)} of budget used`} /></span><Small>{over ? `${over} project${over === 1 ? '' : 's'} over budget` : 'No project over budget'}</Small></>
}
function WorkloadW() {
  const d = useTasks(), { db } = useSession()
  const by = new Map<string, number>()
  for (const t of d.top) if (t.status !== 'Completed' && t.assigneeId) by.set(t.assigneeId, (by.get(t.assigneeId) ?? 0) + 1)
  const rows = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), max = Math.max(1, ...rows.map((r) => r[1]))
  return <ul className="grid gap-2">{rows.map(([id, n]) => <li key={id} className="grid grid-cols-[28px_minmax(0,1fr)_24px] items-center gap-2 text-sm"><Avatar name={nameOf.emp(db, id)} className="!size-6" /><span className="min-w-0"><span className="block truncate text-xs">{nameOf.emp(db, id)}</span><Meter value={n / max} label={`${n} open tasks`} /></span><span className="num text-right text-xs">{n}</span></li>)}</ul>
}

export const WIDGETS: Widget[] = [
  { id: 'booked', title: 'Booked sales', about: 'Sales booked this quarter, with the last five months.', group: 'Sales and finance', needs: 'sales', to: '#/territories', Body: BookedW },
  { id: 'pipeline', title: 'Pipeline by stage', about: 'Open pursuits and their value at each stage.', group: 'Sales and finance', needs: 'sales', to: '#/territories', Body: PipelineW },
  { id: 'territories', title: 'Territory ranking', about: 'Each territory against its target this quarter.', group: 'Sales and finance', needs: 'sales', to: '#/territories', Body: TerritoryW },
  { id: 'collections', title: 'Collections', about: 'How much of what was invoiced has come in.', group: 'Sales and finance', needs: 'billing', to: href('Project Milestones'), Body: CollectionsW },
  { id: 'aging', title: 'Receivables aging', about: 'Overdue balances by how late they are.', group: 'Sales and finance', needs: 'billing', to: href('Project Milestones'), Body: AgingW },
  { id: 'profit', title: 'Gross profit', about: 'Invoiced less spent on projects in progress, with the margin.', group: 'Sales and finance', needs: 'projects', to: href('Add/Edit Projects'), Body: ProfitW },
  { id: 'completion', title: 'Task completion', about: 'The share of all tasks that are done.', group: 'Projects and tasks', needs: 'projects', to: href('Project Tasks'), Body: CompletionW },
  { id: 'health', title: 'Project health', about: 'Projects in progress by how they are doing.', group: 'Projects and tasks', needs: 'projects', to: `${href('Add/Edit Projects')}?view=risk`, Body: HealthW },
  { id: 'overdue', title: 'Overdue tasks', about: 'Tasks past their due date, oldest first.', group: 'Projects and tasks', needs: 'projects', to: href('Project Tasks'), Body: OverdueW },
  { id: 'deadlines', title: 'Next deadlines', about: 'The next tasks, phases, milestones and invoices due.', group: 'Projects and tasks', needs: 'projects', to: href('Project Tasks'), Body: DeadlinesW },
  { id: 'budget', title: 'Budget used', about: 'Spending against budget on projects in progress.', group: 'Projects and tasks', needs: 'projects', to: href('Add/Edit Projects'), Body: BudgetW },
  { id: 'workload', title: 'Team workload', about: 'Who carries the most open tasks.', group: 'Projects and tasks', needs: 'projects', to: href('Project Tasks'), Body: WorkloadW },
]
const DEFAULT = ['booked', 'completion', 'profit', 'deadlines']
type Show = 'all' | 'board' | 'off'

function Frame({ w, children, actions }: { w: Widget; children: ReactNode; actions?: ReactNode }) {
  return (
    <section aria-label={w.title} className="surface flex min-w-0 flex-col !p-5">
      <header className="mb-3 flex items-center justify-between gap-2">
        <a href={w.to} className="flex items-center gap-1 text-sm font-medium hover:underline">{w.title}<ChevronRight size={14} aria-hidden className="text-mute" /></a>
        {actions}
      </header>
      {children}
    </section>
  )
}

export default function Widgets() {
  const { user, can } = useSession()
  const see = sections(can)
  const KEY = `eisss.widgets.${user.id}`
  const allowed = WIDGETS.filter((w) => see[w.needs])
  const [board, setBoardRaw] = useState<string[]>(() => { try { const v = JSON.parse(storage.get(KEY) ?? 'null'); return Array.isArray(v) ? v : DEFAULT } catch { return DEFAULT } })
  const setBoard = (next: string[]) => { setBoardRaw(next); storage.set(KEY, JSON.stringify(next)) }
  const [show, setShow] = useState<Show>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'group' | 'name'>('group')
  const mine = board.map((id) => allowed.find((w) => w.id === id)).filter((w): w is Widget => !!w)
  const has = (id: string) => board.includes(id)
  const toggle = (id: string) => setBoard(has(id) ? board.filter((x) => x !== id) : [...board, id])
  const move = (id: string, by: number) => { const i = board.indexOf(id), j = i + by; if (j < 0 || j >= board.length) return; const n = [...board]; [n[i], n[j]] = [n[j]!, n[i]!]; setBoard(n) }
  const list = useMemo(() => allowed
    .filter((w) => (show === 'all' ? true : show === 'board' ? has(w.id) : !has(w.id)))
    .filter((w) => !q.trim() || `${w.title} ${w.about}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === 'name' ? a.title.localeCompare(b.title) : 0)), [allowed, show, q, sort, board]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = sort === 'name' ? [{ name: 'All widgets', items: list }] : (['Sales and finance', 'Projects and tasks'] as Group[]).map((g) => ({ name: g, items: list.filter((w) => w.group === g) })).filter((g) => g.items.length)
  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-semibold tracking-tight">Widgets</h1><p className="mt-1 text-sm text-mute">Pick the views you want on your board. Every widget reads live data.</p></div>
        {board.length > 0 && <button type="button" className="btn" onClick={() => setBoard(DEFAULT)}>Reset board</button>}
      </header>

      <section aria-label="My board" className="mt-6">
        <h3 className="mb-3 flex items-center gap-2 text-base font-medium">My board <span className="num text-sm font-normal text-mute">{mine.length}</span></h3>
        {mine.length === 0 ? <p className="rounded-box border border-dashed border-line p-6 text-center text-sm text-mute">Your board is empty. Add widgets from the gallery below.</p> : (
          <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {mine.map((w, i) => (
              <Frame key={w.id} w={w} actions={(
                <span className="flex items-center">
                  <button type="button" aria-label={`Move ${w.title} earlier`} disabled={i === 0} onClick={() => move(w.id, -1)} className="grid size-7 place-items-center rounded-full text-mute hover:bg-side hover:text-ink disabled:opacity-30"><ArrowLeft size={13} /></button>
                  <button type="button" aria-label={`Move ${w.title} later`} disabled={i === mine.length - 1} onClick={() => move(w.id, 1)} className="grid size-7 place-items-center rounded-full text-mute hover:bg-side hover:text-ink disabled:opacity-30"><ArrowRight size={13} /></button>
                  <button type="button" aria-label={`Remove ${w.title} from my board`} onClick={() => toggle(w.id)} className="grid size-7 place-items-center rounded-full text-mute hover:bg-side hover:text-late"><X size={13} /></button>
                </span>
              )}><w.Body /></Frame>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Widget gallery" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Show" className="inline-flex rounded-full bg-side p-1">
            {([['all', 'All widgets'], ['board', 'On my board'], ['off', 'Not added']] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className={cn('min-h-8 rounded-full px-4 text-sm', show === id ? 'bg-card font-medium shadow-rest' : 'text-mute hover:text-ink')}>{label}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative">
              <span className="sr-only">Search widgets</span>
              <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search widgets" className="input w-56 pl-9" />
            </label>
            <Picker aria-label="Sort widgets" value={sort} onChange={(e) => setSort(e.target.value as 'group' | 'name')} className="input w-40">
              <option value="group">By group</option>
              <option value="name">By name</option>
            </Picker>
          </div>
        </div>
        {groups.length === 0 && <p className="mt-6 text-sm text-mute">No widget matches.</p>}
        {groups.map((g) => (
          <div key={g.name} className="mt-6">
            <h3 className="mb-3 text-base font-semibold">{g.name}</h3>
            <ul className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {g.items.map((w) => (
                <li key={w.id} className="flex min-w-0 flex-col rounded-box bg-side/60 p-4">
                  <div className="relative">
                    <button type="button" onClick={() => toggle(w.id)} aria-pressed={has(w.id)} aria-label={has(w.id) ? `Remove ${w.title} from my board` : `Add ${w.title} to my board`}
                      className={cn('absolute -left-1 -top-1 z-10 grid size-6 place-items-center rounded-full shadow-rest', has(w.id) ? 'bg-mute text-paper' : 'bg-good text-paper')}>
                      {has(w.id) ? <Minus size={13} /> : <Plus size={13} />}
                    </button>
                    <div aria-hidden className="pointer-events-none mx-auto h-56 overflow-hidden rounded-box border border-line bg-card p-4 shadow-rest">
                      <p className="mb-3 text-sm font-medium">{w.title}</p>
                      <w.Body />
                    </div>
                  </div>
                  <p className="mt-4 font-medium">{w.title}</p>
                  <p className="mt-1 text-sm text-mute">{w.about}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}
