import {
  AlertOctagon, ArrowDown, ArrowUp, BarChart3, CalendarDays, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, Clock, FileText,
  FolderKanban, ListChecks, Plus, Receipt, Search, Target, TrendingDown, TrendingUp, Wallet, type LucideIcon,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { cn, daysBetween, formatDay } from '../lib'
import { href } from '../nav'
import { TODAY } from '../pms/model'
import { peso, shortPeso } from '../pms/rules'
import { useSession } from '../pms/store'
import { APPROVAL_PAGES, useWaitingForMe, type ApprovalPage } from '../pms/waiting'
import { openCommandMenu, SHORTCUT } from './CommandMenu'
import Folder, { MARKS } from './dashboard/Folder'
import { BudgetBurn, RiskMatrix, ScheduleStrip, STATE_FILL, STATE_TEXT, Workload } from './dashboard/Insights'
import { FilterContext, HEALTH_STATES, useFilter, useManagers, useMetrics, type Attention, type DashFilter, type HealthState, type ProjectRow } from './dashboard/metrics'
import Picker from './Picker'

// The chart library is large, so charts load after the rest of the page is on screen.
const Cashflow = lazy(() => import('./DashboardCharts').then((m) => ({ default: m.Cashflow })))
const BudgetUse = lazy(() => import('./DashboardCharts').then((m) => ({ default: m.BudgetUse })))

const pct = (n: number) => `${Math.round(n * 100)}%`
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const Skeleton = ({ className }: { className?: string }) => <div role="status" aria-label="Loading" className={cn('rounded-inset bg-paper motion-safe:animate-pulse', className)} />

/** A section: the grey tray carries the label and actions, the white card inside carries the content. */
function Tray({ title, icon: Icon, action, children, className, body = true, id }: { title: ReactNode; icon?: LucideIcon; action?: ReactNode; children: ReactNode; className?: string; body?: boolean; id?: string }) {
  const auto = useId()
  id ??= auto
  return (
    <section aria-labelledby={id} className={cn('tray', className)}>
      <header className="tray-head">
        {Icon && <Icon size={16} aria-hidden className="shrink-0" />}
        <h2 id={id} className="min-w-0 flex-1 truncate">{title}</h2>
        {action}
      </header>
      {body ? <div className="tray-body">{children}</div> : children}
    </section>
  )
}

const TrayLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={to} className="inline-flex min-h-8 items-center gap-1 rounded-mark px-2 text-xs font-medium text-ink transition-colors hover:bg-card">{children}<ChevronRight size={14} aria-hidden /></a>
)

/** A bar made of parts that add up to the whole, each part a thin gap apart. */
function Segments({ parts, label, className }: { parts: { value: number; className: string; name: string }[]; label: string; className?: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1
  return (
    <div role="img" aria-label={label} className={cn('flex h-2 gap-1', className)}>
      {parts.filter((p) => p.value > 0).map((p) => <span key={p.name} title={`${p.name}: ${p.value}`} className={cn('grow-in h-full rounded-full', p.className)} style={{ width: `${(p.value / total) * 100}%` }} />)}
    </div>
  )
}

// ---------- A. Header ----------

function Header({ filter, setFilter }: { filter: DashFilter; setFilter: (f: DashFilter) => void }) {
  const { can } = useSession()
  const m = useMetrics()
  const managers = useManagers()
  const start = new Date(Date.parse(TODAY)); start.setUTCDate(1); start.setUTCMonth(start.getUTCMonth() - filter.months + 1)
  const range = `${formatDay(start.toISOString().slice(0, 10), { month: 'short', day: 'numeric' })} – ${formatDay(TODAY, { month: 'short', day: 'numeric', year: 'numeric' })}`
  const who = managers.find((x) => x.id === filter.manager)?.name
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb"><ol className="mb-1 flex items-center gap-1 text-xs text-mute"><li>Overview</li><li aria-hidden><ChevronRight size={12} /></li><li aria-current="page" className="text-ink">Dashboard</li></ol></nav>
        <h1 className="text-2xl font-semibold tracking-tight">Project dashboard</h1>
        <p className="num text-sm text-mute">{who ? `${who}'s portfolio` : 'All managers'} · {plural(m.live.length, 'project')} · {m.status['In Progress']} in progress · as of {formatDay(TODAY, { month: 'short', day: 'numeric' })}</p>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <div className="min-w-44 flex-1 sm:w-48 sm:flex-none">
          <Picker aria-label="Projects of" value={filter.manager} onChange={(e) => setFilter({ ...filter, manager: e.target.value })} className="input">
            <option value="">All managers</option>
            {managers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Picker>
        </div>
        <div className="flex min-h-11 items-center gap-1 rounded-box border border-line bg-card pl-3 pr-1 md:min-h-9">
          <CalendarDays size={16} aria-hidden className="text-mute" />
          <span className="num hidden whitespace-nowrap pr-1 text-sm lg:inline">{range}</span>
          <div role="radiogroup" aria-label="Period for money figures" className="flex">
            {([3, 6, 12] as const).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={filter.months === n} onClick={() => setFilter({ ...filter, months: n })}
                className={cn('num min-h-9 rounded-inset px-2 text-xs font-medium transition-colors md:min-h-7', filter.months === n ? 'bg-ink text-white' : 'text-mute hover:text-ink')}>{n}M</button>
            ))}
          </div>
        </div>
        <button type="button" onClick={openCommandMenu} className="btn" aria-label="Search and actions"><Search size={16} aria-hidden /><kbd className="hidden text-xs text-mute md:inline">{SHORTCUT}</kbd></button>
        {can('projects.create') && <a href={`${href('Add/Edit Projects')}?new=1`} className="btn-main"><Plus size={16} aria-hidden />New project</a>}
      </div>
    </header>
  )
}

// ---------- B. KPIs ----------

function Kpi({ icon, label, value, unit, foot, to, tone }: { icon: LucideIcon; label: string; value: string; unit?: string; foot: ReactNode; to: string; tone?: 'late' }) {
  return (
    <Tray title={label} icon={icon} body={false}>
      <a href={to} className="tray-body group block transition-colors hover:bg-paper active:translate-y-px">
        <p className="flex items-baseline gap-1"><span className={cn('num text-2xl font-semibold tracking-tight', tone === 'late' && 'text-late')}>{value}</span>{unit && <span className="text-sm text-mute">{unit}</span>}</p>
        <p className="num mt-2 flex flex-wrap items-center gap-x-1 text-xs text-mute">{foot}</p>
      </a>
    </Tray>
  )
}

function Kpis() {
  const m = useMetrics()
  const gap = Math.round((m.completion.actual - m.completion.plan) * 100)
  const Trend = gap < 0 ? TrendingDown : TrendingUp
  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 xl:grid-cols-4">
      <Kpi icon={FolderKanban} label="Total projects" value={String(m.live.length)} to={href('Add/Edit Projects')}
        foot={<><b className="font-medium text-ink">{m.status['In Progress']}</b> in progress · {m.status.Planned} planned · {m.status.Completed} done</>} />
      <Kpi icon={Target} label="Completion rate" value={pct(m.completion.actual)} to={href('Gantt')}
        foot={<><span className={cn('inline-flex items-center gap-1 font-medium', gap < 0 ? 'text-late' : 'text-good')}><Trend size={14} aria-hidden />{gap > 0 ? '+' : ''}{gap} pts</span> vs plan of {pct(m.completion.plan)}</>} />
      <Kpi icon={Wallet} label="Budget utilization" value={pct(m.budget.total ? m.budget.spent / m.budget.total : 0)} to={href('Variance Reports')}
        foot={<>{shortPeso(m.budget.spent)} of {shortPeso(m.budget.total)} · {shortPeso(m.budget.pending)} pending</>} />
      <Kpi icon={AlertOctagon} label="Critical projects" value={String(m.health.Critical)} tone={m.health.Critical ? 'late' : undefined} to={href('Variance Reports')}
        foot={<><b className="font-medium text-soon">{m.health['At risk']}</b> at risk · {m.health.Healthy} healthy</>} />
    </div>
  )
}

// ---------- C. Workspaces ----------

function Workspaces() {
  const { db } = useSession()
  const m = useMetrics()
  const openDocs = (s: string) => !['Completed', 'Rejected', 'Draft'].includes(s)
  const items = [
    { hue: 'f1' as const, mark: MARKS.projects, title: 'Project portfolio', meta: `${m.status['In Progress']} active · ${m.status.Planned} planned`, to: href('Add/Edit Projects') },
    { hue: 'f2' as const, mark: MARKS.documents, title: 'Documents', meta: `${db.prs.filter((d) => openDocs(d.status)).length} requisitions · ${db.pos.filter((d) => openDocs(d.status)).length} orders · ${db.rfps.filter((d) => openDocs(d.status)).length} payments open`, to: href('Purchase Requisitions') },
    { hue: 'f3' as const, mark: MARKS.finance, title: 'Finance and billing', meta: `${shortPeso(m.receivable)} to collect · ${m.upcoming.length} due soon`, to: href('Project Milestones') },
    { hue: 'f4' as const, mark: MARKS.resources, title: 'Materials and resources', meta: `${db.materials.filter((r) => r.status === 'Pending').length} requests pending`, to: href('Material Requests') },
  ]
  return (
    <Tray title="Workspaces" icon={FileText} id="ws-h">
      <ul className="-m-2 flex snap-x snap-mandatory gap-2 overflow-x-auto p-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
        {items.map((w) => (
          <li key={w.title} className="w-56 shrink-0 snap-start lg:w-auto">
            <a href={w.to} className="group flex flex-col items-center rounded-inset px-3 pb-4 pt-6 text-center transition-colors hover:bg-paper active:translate-y-px">
              <Folder hue={w.hue} mark={w.mark} />
              <span className="mt-4 text-sm font-medium">{w.title}</span>
              <span className="num mt-1 text-xs text-mute">{w.meta}</span>
            </a>
          </li>
        ))}
      </ul>
    </Tray>
  )
}

// ---------- D. Portfolio intelligence ----------

function StatusMix() {
  const m = useMetrics()
  const parts = [
    { name: 'In progress', value: m.status['In Progress'], className: 'bg-ink' },
    { name: 'Planned', value: m.status.Planned, className: 'bg-silver' },
    { name: 'Completed', value: m.status.Completed, className: 'bg-f2' },
  ]
  const total = m.live.length || 1
  return (
    <Tray title="Project status" icon={BarChart3} action={<TrayLink to={href('Add/Edit Projects')}>Projects</TrayLink>}>
      <p className="flex items-baseline gap-2"><span className="num text-2xl font-semibold tracking-tight">{m.status['In Progress']}</span><span className="text-sm text-mute">in progress of {m.live.length}</span></p>
      <Segments parts={parts} label={parts.map((p) => `${p.value} ${p.name.toLowerCase()}`).join(', ')} className="mt-4" />
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {parts.map((p) => (
          <li key={p.name}>
            <span className="flex items-center gap-2 text-xs text-mute"><span aria-hidden className={cn('size-2 rounded-full', p.className)} />{p.name}</span>
            <span className="num text-sm font-semibold">{p.value} <span className="font-normal text-mute">{pct(p.value / total)}</span></span>
          </li>
        ))}
      </ul>
    </Tray>
  )
}

/** A half ring: how much of the planned work is done, with a tick where the plan says it should be. */
function Gauge({ value, plan }: { value: number; plan: number }) {
  const r = 52, len = Math.PI * r
  const at = (f: number) => { const a = Math.PI * (1 - f); return [60 + r * Math.cos(a), 62 - r * Math.sin(a)] as const }
  const [px, py] = at(plan), [qx, qy] = [60 + (r + 9) * Math.cos(Math.PI * (1 - plan)), 62 - (r + 9) * Math.sin(Math.PI * (1 - plan))]
  return (
    <svg viewBox="0 0 120 70" className="h-24 w-auto shrink-0" role="img" aria-label={`${pct(value)} done, plan ${pct(plan)}`}>
      <path d="M8 62a52 52 0 0 1 104 0" fill="none" stroke="rgb(var(--paper))" strokeWidth="10" strokeLinecap="round" />
      <path d="M8 62a52 52 0 0 1 104 0" fill="none" stroke="rgb(var(--ink))" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${len * value} ${len}`} className="transition-[stroke-dasharray] duration-500" />
      <line x1={px} y1={py} x2={qx} y2={qy} stroke="rgb(var(--late))" strokeWidth="2.5" strokeLinecap="round" />
      <text x="60" y="56" textAnchor="middle" className="num fill-ink text-xl font-semibold">{pct(value)}</text>
    </svg>
  )
}

function SchedulePerf() {
  const m = useMetrics()
  const behind = m.rows.length - m.onPlan
  const list: [string, number, string][] = [['On plan', m.onPlan, 'bg-good-mark'], ['Behind plan', behind, 'bg-soon-mark'], ['Phase past due', m.overdue, 'bg-late']]
  return (
    <Tray title="Schedule performance" icon={Clock} action={<TrayLink to={href('Gantt')}>Timeline</TrayLink>}>
      <div className="flex items-center gap-4">
        <div className="text-center"><Gauge value={m.completion.actual} plan={m.completion.plan} /><p className="text-xs text-mute">phases done · <span className="text-late">plan {pct(m.completion.plan)}</span></p></div>
        <ul className="min-w-0 flex-1 divide-y divide-line">
          {list.map(([k, v, c]) => (
            <li key={k} className="flex items-center gap-2 py-2"><span aria-hidden className={cn('h-4 w-1 rounded-full', c)} /><span className="num w-8 text-sm font-semibold">{v}</span><span className="truncate text-xs text-mute">{k}</span></li>
          ))}
        </ul>
      </div>
    </Tray>
  )
}

function BudgetHealth() {
  const m = useMetrics()
  const rows = [
    { k: 'Under budget', v: m.budgetStates['Under Budget'], c: 'bg-side text-ink' },
    { k: 'On track', v: m.budgetStates['On Track'], c: 'bg-good-bg text-good' },
    { k: 'Over budget', v: m.budgetStates['Over Budget'], c: 'bg-late-bg text-late' },
  ]
  return (
    <Tray title="Budget health" icon={Wallet} action={<TrayLink to={href('Variance Reports')}>Variance</TrayLink>}>
      <ul className="grid gap-1">
        {rows.map((r) => (
          <li key={r.k} className={cn('flex items-center justify-between rounded-inset px-3 py-2', r.c)}>
            <span className="num text-xl font-semibold">{r.v}</span><span className="text-xs font-medium">{r.k}</span>
          </li>
        ))}
      </ul>
      <p className="num mt-3 text-xs text-mute">{shortPeso(m.budget.spent)} spent of {shortPeso(m.budget.total)} across {plural(m.rows.length, 'project')} in progress</p>
    </Tray>
  )
}

// ---------- E. Money and the attention queue ----------

function Money() {
  const m = useMetrics()
  const { months } = useFilter()
  const spent = m.cash.reduce((s, d) => s + d.spend, 0), collected = m.cash.reduce((s, d) => s + d.collected, 0)
  return (
    <Tray title="Spending and collections" icon={CircleDollarSign} action={<><TrayLink to={href('Cost Entries')}>Cost entries</TrayLink><TrayLink to={href('Project Milestones')}>Payments</TrayLink></>}>
      <div className="mb-4 flex flex-wrap items-end gap-x-8 gap-y-2">
        <p><span className="block text-xs text-mute">Spent, last {months} months</span><span className="num text-xl font-semibold">{peso(spent)}</span></p>
        <p><span className="block text-xs text-mute">Collected</span><span className="num text-xl font-semibold">{peso(collected)}</span></p>
        <p><span className="block text-xs text-mute">Net</span><span className={cn('num text-xl font-semibold', collected - spent < 0 ? 'text-late' : 'text-good')}>{collected - spent > 0 ? '+' : ''}{shortPeso(collected - spent)}</span></p>
        <p className="ml-auto flex gap-4 text-xs text-mute">
          <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-silver" />Spent</span>
          <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-ink" />Collected</span>
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-64" />}><Cashflow /></Suspense>
    </Tray>
  )
}

const KIND_ICON: Record<Attention['kind'], LucideIcon> = { risk: AlertOctagon, invoice: Receipt, budget: Wallet, phase: Clock, task: ListChecks }
const SEVERITY: Record<Attention['severity'], string> = { critical: 'bg-late-bg text-late', high: 'bg-soon-bg text-soon', normal: 'bg-paper text-mute' }

function AttentionQueue() {
  const m = useMetrics()
  const waiting = useWaitingForMe()
  const [all, setAll] = useState(false)
  // Approvals this person can act on are theirs alone, so they sit just under anything critical.
  const approvals: Attention[] = (Object.keys(APPROVAL_PAGES) as ApprovalPage[]).filter((p) => waiting[p]).map((p) => ({
    key: `a${p}`, kind: 'task', severity: 'high', rank: 89, title: `${plural(waiting[p], APPROVAL_PAGES[p].one, APPROVAL_PAGES[p].many)} to approve`, detail: 'Waiting for your decision', to: href(p),
  }))
  const queue = [...m.queue, ...approvals].sort((a, b) => b.rank - a.rank)
  const shown = all ? queue : queue.slice(0, 5)
  return (
    <Tray title={<>Requires attention <span className="num ml-1 rounded-full bg-card px-2 text-xs text-ink">{queue.length}</span></>} icon={CheckCheck} body={false}>
      <div className="tray-body flex flex-col !p-2">
        {queue.length === 0 ? <p className="px-3 py-12 text-center text-sm text-mute">Nothing needs attention. Late work, overruns and overdue invoices show here.</p> : (
          <ul className={cn('divide-y divide-line', all && 'max-h-[28rem] overflow-y-auto')}>
            {shown.map((a, i) => {
              const Icon = a.key.startsWith('a') ? CheckCheck : KIND_ICON[a.kind]
              return (
                <li key={a.key} className="flex items-center gap-3 px-2 py-3">
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-inset', SEVERITY[a.severity])}><Icon size={16} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{a.title}</span>
                    <span className="block truncate text-xs text-mute">{a.severity === 'critical' && <b className="font-medium text-late">Critical · </b>}{a.detail}</span>
                  </span>
                  <a href={a.to} className={cn('inline-flex min-h-8 shrink-0 items-center rounded-inset px-3 text-xs font-medium transition-colors active:translate-y-px', i < 2 && a.severity !== 'normal' ? 'bg-ink text-white hover:brightness-110' : 'border border-line hover:border-ink')}>
                    {a.key.startsWith('a') ? 'Review' : 'Open'}
                  </a>
                </li>
              )
            })}
          </ul>
        )}
        {queue.length > 5 && (
          <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-auto flex min-h-10 items-center justify-center gap-1 border-t border-line text-xs font-medium text-mute transition-colors hover:text-ink">
            {all ? 'Show the top 5' : `Show all ${queue.length}`}<ChevronDown size={14} aria-hidden className={cn('transition-transform', all && 'rotate-180')} />
          </button>
        )}
      </div>
    </Tray>
  )
}

// ---------- F. Projects and the calendar ----------

type SortKey = 'name' | 'manager' | 'progress' | 'budget' | 'schedule' | 'health'
const SORTS: Record<SortKey, (r: ProjectRow) => string | number> = {
  name: (r) => r.p.name, manager: (r) => r.manager, progress: (r) => r.actual, budget: (r) => r.used, schedule: (r) => r.actual - r.plan, health: (r) => HEALTH_STATES.indexOf(r.state),
}
const PAGE = 8

function Schedule({ r }: { r: ProjectRow }) {
  const d = Math.round((r.actual - r.plan) * 100)
  return d >= 0 ? <span className="text-good">On plan</span> : <span className={d <= -20 ? 'text-late' : 'text-soon'}>{d} pts</span>
}

function Projects() {
  const m = useMetrics()
  const [q, setQ] = useState('')
  const [health, setHealth] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'health', down: true })
  const [page, setPage] = useState(0)
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const list = m.rows.filter((r) => (!health || r.state === health) && (!t || `${r.p.name} ${r.p.woNumber} ${r.manager} ${r.phase}`.toLowerCase().includes(t)))
    const f = SORTS[sort.key]
    return list.sort((a, b) => { const x = f(a), y = f(b); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return sort.down ? -c : c })
  }, [m.rows, q, health, sort])
  useEffect(() => setPage(0), [q, health, m.rows])
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const view = rows.slice(page * PAGE, page * PAGE + PAGE)
  const open = (r: ProjectRow) => `${href('Add/Edit Projects')}?open=${r.p.id}`
  const Th = ({ k, children, right, className }: { k: SortKey; children: ReactNode; right?: boolean; className?: string }) => (
    <th scope="col" aria-sort={sort.key === k ? (sort.down ? 'descending' : 'ascending') : undefined} className={cn('th', right && 'text-right', className)}>
      <button type="button" onClick={() => setSort(sort.key === k ? { key: k, down: !sort.down } : { key: k, down: false })} className={cn('inline-flex items-center gap-1 rounded-mark hover:text-ink', sort.key === k && 'text-ink')}>
        {children}{sort.key === k && (sort.down ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />)}
      </button>
    </th>
  )
  return (
    <Tray title={<>Active projects <span className="num ml-1 text-xs">{m.rows.length}</span></>} icon={FolderKanban} action={<TrayLink to={href('Add/Edit Projects')}>All projects</TrayLink>} body={false}>
      <div className="tray-body flex flex-col !p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-48 flex-1 sm:max-w-xs">
            <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input type="search" aria-label="Search projects" placeholder="Search projects, managers, phases" value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" />
          </div>
          <Picker aria-label="Health" value={health} onChange={(e) => setHealth(e.target.value)} className="input w-40">
            <option value="">All health</option>
            {HEALTH_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Picker>
        </div>
        {/* Wide screens: a table. Phones: one summary per project. */}
        <div className="hidden md:block">
          <table className="w-full table-fixed border-collapse">
            <caption className="sr-only">Projects in progress</caption>
            <colgroup><col /><col className="w-36 max-2xl:hidden" /><col className="w-28" /><col className="w-20" /><col className="w-20" /><col className="w-24" /><col className="w-8" /></colgroup>
            <thead className="border-b border-line">
              <tr>
                <Th k="name">Project · manager</Th><th scope="col" className="th max-2xl:hidden">Phase</th>
                <Th k="progress">Progress</Th><Th k="budget" right>Budget</Th><Th k="schedule">Schedule</Th><Th k="health">Status</Th><th className="th"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {view.map((r) => (
                <tr key={r.p.id} className="group cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-paper" onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) location.hash = open(r).slice(1) }}>
                  <td className="td"><a href={open(r)} className="block truncate font-medium hover:underline">{r.p.name}</a><span className="num block truncate text-xs text-mute">{r.p.woNumber} · {r.manager}</span></td>
                  <td className="td truncate text-mute max-2xl:hidden">{r.phase}</td>
                  <td className="td" title={`${pct(r.actual)} done, plan ${pct(r.plan)} by today`}>
                    <span className="relative block h-1 rounded-full bg-paper"><span className="grow-in absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: pct(r.actual) }} /><span aria-hidden className="absolute -top-1 h-3 w-px bg-late" style={{ left: pct(r.plan) }} /></span>
                    <span className="num mt-1 block truncate text-xs text-mute">{pct(r.actual)}<span className="2xl:hidden"> · {r.phase}</span></span>
                  </td>
                  <td className={cn('td num text-right', r.over ? 'font-medium text-late' : r.budgetState === 'On Track' ? 'text-good' : '')}>{pct(r.used)}</td>
                  <td className="td num text-sm"><Schedule r={r} /></td>
                  <td className="td"><span className={cn('inline-flex items-center gap-2 text-sm', STATE_TEXT[r.state])}><span aria-hidden className={cn('size-2 rounded-full', STATE_FILL[r.state])} />{r.state}</span></td>
                  <td className="td text-mute"><ChevronRight size={16} aria-hidden className="transition-transform group-hover:translate-x-1" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="divide-y divide-line md:hidden">
          {view.map((r) => (
            <li key={r.p.id}>
              <a href={open(r)} className="flex items-center gap-3 px-4 py-3 active:bg-paper">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', STATE_FILL[r.state])} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.p.name}</span>
                  <span className="num block truncate text-xs text-mute">{r.manager} · {pct(r.actual)} done · <Schedule r={r} /></span>
                </span>
                <span className={cn('num shrink-0 text-right text-sm', r.over && 'font-medium text-late')}>{pct(r.used)}<span className="block text-xs text-mute">budget</span></span>
              </a>
            </li>
          ))}
        </ul>
        {rows.length === 0 && <p className="px-4 py-12 text-center text-sm text-mute">No project matches. Clear the search or the health filter.</p>}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-2 text-xs text-mute">
          <span className="num">{rows.length ? `Showing ${page * PAGE + 1}–${Math.min(rows.length, page * PAGE + PAGE)} of ${rows.length}` : 'No results'}</span>
          <span className="flex gap-1">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn !min-h-8 px-3 text-xs">Previous</button>
            <button type="button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="btn !min-h-8 px-3 text-xs">Next</button>
          </span>
        </div>
      </div>
    </Tray>
  )
}

const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10)

/** Next obligations by date: a week strip to pick a day, and the list for that day or the next 45. */
function Upcoming() {
  const m = useMetrics()
  const [week, setWeek] = useState(0)
  const [day, setDay] = useState('')
  const days = Array.from({ length: 7 }, (_, i) => addDays(TODAY, week * 7 + i))
  const on = new Set(m.upcoming.map((u) => u.date))
  const list = day ? m.upcoming.filter((u) => u.date === day) : m.upcoming
  return (
    <Tray title="Milestones and billing" icon={CalendarDays} action={<TrayLink to={href('Project Milestones')}>All</TrayLink>} body={false}>
      <div className="tray-body !p-3">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Earlier week" disabled={week === 0} onClick={() => { setWeek(week - 1); setDay('') }} className="grid size-8 shrink-0 place-items-center rounded-inset text-mute hover:bg-paper hover:text-ink disabled:opacity-30"><ChevronLeft size={16} aria-hidden /></button>
          <div role="group" aria-label="Pick a day" className="grid flex-1 grid-cols-7 gap-1">
            {days.map((d) => (
              <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(day === d ? '' : d)}
                className={cn('relative flex flex-col items-center rounded-inset py-1 transition-colors', day === d ? 'bg-ink text-white' : d === TODAY ? 'bg-paper' : 'hover:bg-paper')}>
                <span className={cn('text-xs', day === d ? 'text-white' : 'text-mute')}>{formatDay(d, { weekday: 'narrow' })}</span>
                <span className="num text-sm font-medium">{Number(d.slice(8))}</span>
                <span aria-hidden className={cn('size-1 rounded-full', on.has(d) ? (day === d ? 'bg-white' : 'bg-ink') : 'bg-transparent')} />
              </button>
            ))}
          </div>
          <button type="button" aria-label="Later week" disabled={week >= 5} onClick={() => { setWeek(week + 1); setDay('') }} className="grid size-8 shrink-0 place-items-center rounded-inset text-mute hover:bg-paper hover:text-ink disabled:opacity-30"><ChevronRight size={16} aria-hidden /></button>
        </div>
        <p className="num mt-3 px-1 text-xs text-mute">{day ? formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' }) : `Next 45 days · ${plural(m.upcoming.length, 'item')} · ${shortPeso(m.upcoming.reduce((s, u) => s + u.amount, 0))}`}</p>
        {list.length ? (
          <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-1">
            {list.slice(0, 5).map((u) => {
              const left = daysBetween(TODAY, u.date)
              return (
                <li key={u.key}>
                  <a href={href('Project Milestones')} className="flex items-center gap-3 rounded-inset border border-line p-2 transition-colors hover:border-ink">
                    <span className="grid w-10 shrink-0 place-items-center rounded-mark bg-paper py-1 leading-none"><span className="text-xs uppercase text-mute">{formatDay(u.date, { month: 'short' })}</span><span className="num text-base font-semibold">{Number(u.date.slice(8))}</span></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.title}</span><span className="block truncate text-xs text-mute">{u.kind} · {u.sub}</span></span>
                    <span className="shrink-0 text-right"><span className="num block text-sm font-medium">{shortPeso(u.amount)}</span><span className={cn('num block text-xs', left <= 7 ? 'font-medium text-soon' : 'text-mute')}>{left === 0 ? 'Today' : `in ${left}d`}</span></span>
                  </a>
                </li>
              )
            })}
          </ul>
        ) : null}
        {list.length > 5 && <a href={href('Project Milestones')} className="mt-2 block px-1 text-xs font-medium text-mute hover:text-ink">{list.length - 5} more in Milestones and Billing</a>}
        {list.length === 0 && <p className="py-8 text-center text-sm text-mute">Nothing due {day ? 'on this day' : 'in the next 45 days'}.</p>}
      </div>
    </Tray>
  )
}

/** Unpaid invoices: one row of five cells, darker the older the money. */
function Receivables() {
  const m = useMetrics()
  const max = Math.max(1, ...m.aging.map((a) => a.amount))
  return (
    <Tray title="Receivables" icon={Receipt} action={<TrayLink to={href('Project Milestones')}>Billing</TrayLink>}>
      <p className="flex items-baseline gap-2"><span className="num text-2xl font-semibold tracking-tight">{shortPeso(m.receivable)}</span><span className="text-sm text-mute">unpaid</span></p>
      <div className="mt-4 grid grid-cols-5 gap-1" role="img" aria-label={m.aging.map((a) => `${a.name} days: ${shortPeso(a.amount)}`).join(', ')}>
        {m.aging.map((a, i) => (
          <div key={a.name} title={`${a.name}: ${peso(a.amount)}, ${plural(a.count, 'invoice')}`}>
            <div className="flex h-16 items-end rounded-inset bg-paper">
              <div className={cn('grow-in w-full rounded-inset', i === 0 ? 'bg-silver' : 'bg-late')} style={{ height: `${Math.max(a.amount ? 8 : 0, (a.amount / max) * 100)}%`, opacity: i === 0 ? 1 : 0.35 + i * 0.16 }} />
            </div>
            <p className="mt-1 text-center text-xs text-mute">{a.name}</p>
            <p className="num text-center text-xs font-medium">{a.amount ? shortPeso(a.amount) : '—'}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-mute">Days past the due date</p>
    </Tray>
  )
}

// ---------- G. Analytics ----------

type Tab = 'risk' | 'budget' | 'people'
const TABS: { id: Tab; label: string }[] = [{ id: 'risk', label: 'Risk and schedule' }, { id: 'budget', label: 'Budget' }, { id: 'people', label: 'Workload' }]

function Analytics() {
  const [tab, setTab] = useState<Tab>('risk')
  const [open, setOpen] = useState(() => localStorage.getItem('eisss.dash.analytics') !== 'closed')
  useEffect(() => localStorage.setItem('eisss.dash.analytics', open ? 'open' : 'closed'), [open])
  return (
    <section aria-labelledby="an-h" className="tray">
      <header className="tray-head flex-wrap">
        <BarChart3 size={16} aria-hidden />
        <h2 id="an-h" className="mr-2">Analytics</h2>
        {open && (
          <div role="tablist" aria-label="Analytics" className="flex gap-1">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="an-panel" onClick={() => setTab(t.id)}
                className={cn('min-h-8 rounded-inset px-3 text-xs font-medium transition-colors', tab === t.id ? 'bg-card text-ink' : 'text-mute hover:text-ink')}>{t.label}</button>
            ))}
          </div>
        )}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-mark px-2 text-xs font-medium text-ink hover:bg-card">
          {open ? 'Collapse' : 'Expand'}<ChevronDown size={14} aria-hidden className={cn('transition-transform duration-300', open && 'rotate-180')} />
        </button>
      </header>
      <div className={cn('grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className="min-h-0 overflow-hidden">
          <div id="an-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="grid gap-1 lg:grid-cols-2 xl:grid-cols-3">
            {tab === 'risk' && <><RiskMatrix /><ScheduleStrip /><BudgetBurn /></>}
            {tab === 'budget' && <Suspense fallback={<Skeleton className="h-96 lg:col-span-2" />}><BudgetUse /><BudgetBurn /></Suspense>}
            {tab === 'people' && <><Workload kind="managers" /><Workload kind="leads" /></>}
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------- Page ----------

/** One screen: headline figures, the way into each workspace, the state of the portfolio, then what needs doing. */
export default function Dashboard() {
  const [filter, setFilter] = useState<DashFilter>({ manager: '', months: 6 })
  return (
    <FilterContext.Provider value={filter}>
      <div className="mx-auto max-w-screen-2xl">
        <Header filter={filter} setFilter={setFilter} />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          <Kpis />
          <Workspaces />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 xl:grid-cols-3">
            <StatusMix />
            <SchedulePerf />
            <div className="md:col-span-2 xl:col-span-1"><BudgetHealth /></div>
          </div>
          {/* Mobile puts the queue first: what needs doing comes before the chart. */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-12">
            <div className="max-lg:order-2 lg:col-span-8 [&>section]:h-full"><Money /></div>
            <div className="max-lg:order-1 lg:col-span-4 [&>section]:h-full"><AttentionQueue /></div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-12">
            <div className="lg:col-span-8"><Projects /></div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:col-span-4 lg:grid-cols-1"><Upcoming /><Receivables /></div>
          </div>
          <Analytics />
        </div>
      </div>
    </FilterContext.Provider>
  )
}
