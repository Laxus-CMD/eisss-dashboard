import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn, daysBetween, formatDay } from '../lib'
import { href } from '../nav'
import { TODAY } from '../pms/model'
import { isLate, phaseName } from '../pms/health'
import { peso, shortPeso } from '../pms/rules'
import { useSession } from '../pms/store'
import { APPROVAL_PAGES, useWaitingForMe, type ApprovalPage } from '../pms/waiting'
import { FilterContext, useMetrics, type Attention, type DashFilter, type ProjectRow } from './dashboard/metrics'
import { BudgetBar, HealthTag, PhaseStrip, PlanBar, pct } from './project/Signals'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10)
const openProject = (id: string) => `${href('Add/Edit Projects')}?open=${id}`

/** A white card with a quiet heading. No grey frame, no icon: the words carry it. */
function Card({ title, count, link, children, className, id }: { title: string; count?: ReactNode; link?: { to: string; text: string }; children: ReactNode; className?: string; id?: string }) {
  return (
    <section aria-labelledby={`${id}-h`} id={id} className={cn('min-w-0 scroll-mt-8 rounded-box border border-line bg-card', className)}>
      <header className="flex items-baseline gap-2 px-5 pb-2 pt-5">
        <h2 id={`${id}-h`} className="text-base font-semibold tracking-tight">{title}</h2>
        {count !== undefined && <span className="num text-sm text-mute">{count}</span>}
        {link && <a href={link.to} className="ml-auto text-sm text-mute transition-colors hover:text-ink">{link.text}</a>}
      </header>
      {children}
    </section>
  )
}

// ---------- Header and the one-line summary ----------

function Header({ scope, setScope, first }: { scope: 'mine' | 'all'; setScope: (s: 'mine' | 'all') => void; first: string }) {
  const { can } = useSession()
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm text-mute">{formatDay(TODAY, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{hello}, {first}</h1>
      </div>
      <div className="flex items-center gap-4">
        <div role="radiogroup" aria-label="Whose projects" className="flex rounded-box bg-tray p-1">
          {([['mine', 'My projects'], ['all', 'Everyone']] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={scope === k} onClick={() => setScope(k)}
              className={cn('min-h-8 rounded-inset px-3 text-sm font-medium transition-colors', scope === k ? 'bg-card text-ink ring-1 ring-line' : 'text-mute hover:text-ink')}>{label}</button>
          ))}
        </div>
        {can('projects.create') && <a href={`${href('Add/Edit Projects')}?new=1`} className="btn-main"><Plus size={16} aria-hidden />New project</a>}
      </div>
    </header>
  )
}

function Summary({ needs, scope }: { needs: number; scope: 'mine' | 'all' }) {
  const m = useMetrics()
  const slipping = m.rows.filter((r) => r.state !== 'Healthy').length
  const week = addDays(TODAY, 7)
  const billing = m.upcoming.filter((u) => u.date <= week).reduce((s, u) => s + u.amount, 0)
  const B = ({ children, tone, to }: { children: ReactNode; tone?: 'late' | 'soon'; to: string }) => (
    <a href={to} className={cn('font-semibold underline decoration-line decoration-2 underline-offset-4 transition-colors hover:decoration-ink', tone === 'late' ? 'text-late' : tone === 'soon' ? 'text-soon' : 'text-ink')}>{children}</a>
  )
  return (
    <p className="mt-6 max-w-3xl text-xl text-mute">
      {needs ? <><B to="#needs" tone="late">{plural(needs, 'thing needs', 'things need')} you</B> today. </> : 'Nothing needs you today. '}
      {slipping ? <><B to="#projects" tone="soon">{slipping} of {scope === 'mine' ? 'your' : 'the'} {plural(m.rows.length, 'project')}</B> {slipping === 1 ? 'is' : 'are'} slipping</> : <>All {plural(m.rows.length, 'project')} in progress are on track</>}
      {billing > 0 ? <>, and <B to="#next">{shortPeso(billing)}</B> in billing falls due this week.</> : '.'}
    </p>
  )
}

/** Four figures in one quiet band, divided by hairlines instead of boxes. */
function Figures() {
  const m = useMetrics()
  const gap = Math.round((m.completion.actual - m.completion.plan) * 100)
  const old = m.aging[m.aging.length - 1]!
  const items: { label: string; value: string; note: ReactNode; to: string }[] = [
    { label: 'In progress', value: String(m.rows.length), note: `${m.status.Planned} planned · ${m.status.Completed} done`, to: href('Add/Edit Projects') },
    { label: 'Phases done', value: pct(m.completion.actual), note: <span className={gap < 0 ? 'text-late' : 'text-good'}>{gap > 0 ? '+' : ''}{gap} pts vs plan</span>, to: href('Gantt') },
    { label: 'Budget used', value: pct(m.budget.total ? m.budget.spent / m.budget.total : 0), note: `${shortPeso(m.budget.spent)} of ${shortPeso(m.budget.total)}`, to: href('Variance Reports') },
    { label: 'To collect', value: shortPeso(m.receivable), note: old.amount ? <span className="text-late">{shortPeso(old.amount)} over 90 days</span> : 'Nothing over 90 days', to: href('Project Milestones') },
  ]
  return (
    <ul className="mt-6 grid grid-cols-2 overflow-hidden rounded-box border border-line bg-card lg:grid-cols-4">
      {items.map((x, i) => (
        <li key={x.label} className={cn('border-line', i % 2 === 1 && 'border-l', i >= 2 && 'max-lg:border-t', i === 2 && 'lg:border-l')}>
          <a href={x.to} className="block h-full px-5 py-4 transition-colors hover:bg-paper">
            <span className="block text-sm text-mute">{x.label}</span>
            <span className="num mt-1 block text-2xl font-semibold tracking-tight">{x.value}</span>
            <span className="num mt-1 block text-xs text-mute">{x.note}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

// ---------- Needs you ----------

const KIND_WORD: Record<Attention['kind'] | 'approval', string> = { risk: 'Project', invoice: 'Invoice', budget: 'Budget', phase: 'Schedule', task: 'Task', approval: 'Approval' }
const SEVERITY_DOT: Record<Attention['severity'], string> = { critical: 'bg-late', high: 'bg-soon-mark', normal: 'bg-silver' }
const SHOW = 6

function NeedsYou({ queue }: { queue: (Attention & { approval?: boolean })[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? queue : queue.slice(0, SHOW)
  return (
    <Card id="needs" title="Needs you" count={queue.length || undefined}>
      {queue.length === 0 ? <p className="px-5 pb-8 pt-4 text-mute">You're clear. Approvals, late work and overdue invoices show here.</p> : (
        <ul className="px-2 pb-2">
          {shown.map((a) => (
            <li key={a.key}>
              <a href={a.to} className="group flex items-center gap-4 rounded-inset px-3 py-3 transition-colors hover:bg-paper">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', SEVERITY_DOT[a.severity])} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.title}</span>
                  <span className="block truncate text-sm text-mute">{a.severity === 'critical' && <span className="text-late">Critical · </span>}{a.detail}</span>
                </span>
                <span className="shrink-0 text-xs text-mute max-sm:hidden">{KIND_WORD[a.approval ? 'approval' : a.kind]}</span>
                <ChevronRight size={16} aria-hidden className="shrink-0 text-silver transition-colors group-hover:text-ink" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {queue.length > SHOW && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="flex min-h-11 w-full items-center justify-center gap-1 border-t border-line text-sm text-mute transition-colors hover:text-ink">
          {all ? 'Show fewer' : `Show ${queue.length - SHOW} more`}<ChevronDown size={14} aria-hidden className={cn('transition-transform', all && 'rotate-180')} />
        </button>
      )}
    </Card>
  )
}

// ---------- My projects ----------

const RISK = { Critical: 0, 'At risk': 1, Healthy: 2 }

function MyProjects({ scope }: { scope: 'mine' | 'all' }) {
  const m = useMetrics()
  const rows = useMemo(() => [...m.rows].sort((a, b) => RISK[a.state] - RISK[b.state] || b.used - a.used), [m.rows])
  return (
    <Card id="projects" title={scope === 'mine' ? 'My projects' : 'Projects in progress'} count={rows.length} link={{ to: href('Add/Edit Projects'), text: 'All projects' }}>
      {rows.length === 0 ? <p className="px-5 pb-8 pt-4 text-mute">No projects in progress.</p> : (
        <>
          <div aria-hidden className="grid grid-cols-[minmax(0,1fr)_96px] gap-4 px-5 pb-2 pt-2 text-xs text-mute md:grid-cols-[minmax(0,1fr)_128px_112px_88px] xl:grid-cols-[minmax(0,1fr)_88px_128px_112px_88px]">
            <span>Project</span><span className="max-xl:hidden">Phases</span><span className="max-md:hidden">Done vs plan</span><span className="max-md:hidden">Budget used</span><span>Health</span>
          </div>
          <ul className="border-t border-line">
            {rows.map((r) => <ProjectLine key={r.p.id} r={r} />)}
          </ul>
        </>
      )}
    </Card>
  )
}

function ProjectLine({ r }: { r: ProjectRow }) {
  return (
    <li className="border-b border-line last:border-0">
      <a href={openProject(r.p.id)} className="grid grid-cols-[minmax(0,1fr)_96px] items-center gap-4 px-5 py-3 transition-colors hover:bg-paper md:grid-cols-[minmax(0,1fr)_128px_112px_88px] xl:grid-cols-[minmax(0,1fr)_88px_128px_112px_88px]">
        <span className="min-w-0">
          <span className="block truncate font-medium">{r.p.name}</span>
          <span className="num block truncate text-xs text-mute">{r.p.woNumber} · {r.phase}{r.latePhases > 0 && <span className="text-late"> · {plural(r.latePhases, 'phase')} late</span>}</span>
        </span>
        <PhaseStrip phases={r.p.phases} className="max-xl:hidden" />
        <PlanBar f={r} className="max-md:hidden" />
        <BudgetBar f={r} className="max-md:hidden" />
        <HealthTag p={r.p} f={r} />
      </a>
    </li>
  )
}

// ---------- Next 14 days ----------

type Due = { key: string; date: string; kind: string; title: string; sub: string; amount?: number; to: string; late?: boolean }

function Next14() {
  const { db } = useSession()
  const m = useMetrics()
  const until = addDays(TODAY, 14)
  const items = useMemo(() => {
    const ids = new Set(m.live.map((p) => p.id))
    const name = (id: string) => db.projects.find((p) => p.id === id)?.name ?? ''
    const list: Due[] = [
      ...m.upcoming.filter((u) => u.date <= until).map((u) => ({ key: u.key, date: u.date, kind: u.kind === 'Milestone' ? 'Billing milestone' : 'Invoice due', title: u.title, sub: u.sub.split(' · ').pop() ?? '', amount: u.amount, to: href('Project Milestones') })),
      ...db.tasks.filter((t) => ids.has(t.projectId) && t.status !== 'Completed' && t.due >= TODAY && t.due <= until)
        .map((t) => ({ key: `t${t.id}`, date: t.due, kind: 'Task', title: t.name, sub: name(t.projectId), to: href('Project Tasks') })),
      ...m.live.filter((p) => p.status === 'In Progress').flatMap((p) => p.phases.filter((ph) => !isLate(ph) && !ph.actualEnd && ph.plannedEnd >= TODAY && ph.plannedEnd <= until)
        .map((ph) => ({ key: `p${p.id}${ph.phaseId}`, date: ph.plannedEnd, kind: 'Phase', title: `${phaseName(ph)} ends`, sub: p.name, to: href('Gantt') }))),
    ]
    const days = [...new Set(list.map((x) => x.date))].sort()
    return days.map((d) => ({ date: d, items: list.filter((x) => x.date === d) }))
  }, [db, m.live, m.upcoming, until])
  const total = items.reduce((s, d) => s + d.items.length, 0)
  const label = (d: string) => { const n = daysBetween(TODAY, d); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : formatDay(d, { weekday: 'short', month: 'short', day: 'numeric' }) }
  return (
    <Card id="next" title="Next 14 days" count={total || undefined} link={{ to: href('Project Milestones'), text: 'Billing' }}>
      {total === 0 ? <p className="px-5 pb-8 pt-4 text-mute">Nothing falls due in the next two weeks.</p> : (
        <ol className="px-5 pb-4">
          {items.map((d) => (
            <li key={d.date} className="border-t border-line py-3 first:border-0">
              <p className={cn('mb-1 text-xs font-medium', daysBetween(TODAY, d.date) <= 2 ? 'text-ink' : 'text-mute')}>{label(d.date)}</p>
              <ul>
                {d.items.map((x) => (
                  <li key={x.key}>
                    <a href={x.to} className="-mx-2 flex items-start gap-3 rounded-inset px-2 py-2 transition-colors hover:bg-paper">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{x.title}</span>
                        <span className="block truncate text-xs text-mute">{x.kind} · {x.sub}</span>
                      </span>
                      {x.amount !== undefined && <span className="num shrink-0 text-sm" title={peso(x.amount)}>{shortPeso(x.amount)}</span>}
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

// ---------- Page ----------

function Page({ scope, setScope }: { scope: 'mine' | 'all'; setScope: (s: 'mine' | 'all') => void }) {
  const { employee } = useSession()
  const m = useMetrics()
  const waiting = useWaitingForMe()
  // Approvals this person can act on are theirs alone, so they sit just under anything critical.
  const approvals = (Object.keys(APPROVAL_PAGES) as ApprovalPage[]).filter((p) => waiting[p]).map((p) => ({
    key: `a${p}`, kind: 'task' as const, approval: true, severity: 'high' as const, rank: 89, title: `${plural(waiting[p], APPROVAL_PAGES[p].one, APPROVAL_PAGES[p].many)} to approve`, detail: 'Waiting for your decision', to: href(p),
  }))
  const queue = [...m.queue, ...approvals].sort((a, b) => b.rank - a.rank)
  return (
    <div className="mx-auto max-w-screen-xl">
      <Header scope={scope} setScope={setScope} first={employee?.firstName ?? 'there'} />
      <Summary needs={queue.length} scope={scope} />
      <Figures />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <NeedsYou queue={queue} />
          <MyProjects scope={scope} />
        </div>
        <div className="lg:sticky lg:top-8"><Next14 /></div>
      </div>
    </div>
  )
}

/**
 * A project manager's day: what needs them, how their projects are doing, and what falls due next.
 * Portfolio analytics live in Project Reports.
 */
export default function Dashboard() {
  const { employee } = useSession()
  const [scope, setScope] = useState<'mine' | 'all'>(employee?.isProjectManager ? 'mine' : 'all')
  const filter: DashFilter = { manager: scope === 'mine' && employee ? employee.id : '', months: 6 }
  return (
    <FilterContext.Provider value={filter}>
      <Page scope={scope} setScope={setScope} />
    </FilterContext.Provider>
  )
}
