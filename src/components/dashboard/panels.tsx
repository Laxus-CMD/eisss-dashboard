// Portfolio panels that used to fill the Dashboard. They now sit on the pages that own the subject:
// Project Reports, Comparison and Milestones and Billing.
import { lazy, Suspense, type ReactNode } from 'react'
import { cn } from '../../lib'
import { href } from '../../nav'
import { peso, shortPeso } from '../../pms/rules'
import { BudgetBurn, Frame, RiskMatrix, ScheduleStrip, Workload } from './Insights'
import { FilterContext, useMetrics, type DashFilter } from './metrics'

const BudgetUse = lazy(() => import('../DashboardCharts').then((m) => ({ default: m.BudgetUse })))
const SpendByMonth = lazy(() => import('../DashboardCharts').then((m) => ({ default: m.SpendByMonth })))
const Loading = ({ className }: { className?: string }) => <div role="status" aria-label="Loading" className={cn('rounded-box bg-paper motion-safe:animate-pulse', className)} />
const pct = (n: number) => `${Math.round(n * 100)}%`
const YEAR: DashFilter = { manager: '', months: 12 }
const Everyone = ({ children }: { children: ReactNode }) => <FilterContext.Provider value={YEAR}>{children}</FilterContext.Provider>

/** A half ring: how much of the planned work is done, with a tick where the plan says it should be. */
function Gauge({ value, plan }: { value: number; plan: number }) {
  const r = 52, len = Math.PI * r, a = Math.PI * (1 - plan)
  const at = (k: number) => [60 + k * Math.cos(a), 62 - k * Math.sin(a)] as const
  const [px, py] = at(r - 7), [qx, qy] = at(r + 7)
  return (
    <svg viewBox="0 0 120 70" className="h-24 w-auto shrink-0" role="img" aria-label={`${pct(value)} done, plan ${pct(plan)}`}>
      <path d="M8 62a52 52 0 0 1 104 0" fill="none" stroke="rgb(var(--line))" strokeWidth="8" strokeLinecap="round" />
      <path d="M8 62a52 52 0 0 1 104 0" fill="none" stroke="rgb(var(--ink))" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${len * value} ${len}`} />
      <line x1={px} y1={py} x2={qx} y2={qy} stroke="rgb(var(--late))" strokeWidth="2.5" strokeLinecap="round" />
      <text x="60" y="58" textAnchor="middle" className="num fill-ink text-xl font-semibold">{pct(value)}</text>
    </svg>
  )
}

function SchedulePerf() {
  const m = useMetrics()
  const list: [string, number, string][] = [['On plan', m.onPlan, 'bg-good-mark'], ['Behind plan', m.rows.length - m.onPlan, 'bg-soon-mark'], ['Phase past due', m.overdue, 'bg-late']]
  return (
    <Frame title="Schedule performance" link={{ to: href('Gantt'), label: 'Timeline' }}>
      <div className="flex items-center gap-6">
        <div className="text-center"><Gauge value={m.completion.actual} plan={m.completion.plan} /><p className="num mt-1 text-xs text-mute">phases done, plan {pct(m.completion.plan)}</p></div>
        <ul className="min-w-0 flex-1 divide-y divide-line">
          {list.map(([k, v, c]) => <li key={k} className="flex items-center gap-2 py-2"><span aria-hidden className={cn('size-2 rounded-full', c)} /><span className="truncate text-mute">{k}</span><span className="num ml-auto font-semibold">{v}</span></li>)}
        </ul>
      </div>
    </Frame>
  )
}

function BudgetHealth() {
  const m = useMetrics()
  const rows = [
    { k: 'Under budget', v: m.budgetStates['Under Budget'], c: 'bg-silver' },
    { k: 'On track', v: m.budgetStates['On Track'], c: 'bg-good-mark' },
    { k: 'Over budget', v: m.budgetStates['Over Budget'], c: 'bg-late' },
  ]
  return (
    <Frame title="Budget health" note={`${m.rows.length} projects in progress`}>
      <div className="flex h-3 gap-px" role="img" aria-label={rows.map((r) => `${r.v} ${r.k.toLowerCase()}`).join(', ')}>
        {rows.filter((r) => r.v).map((r) => <span key={r.k} className={cn('h-full first:rounded-l-full last:rounded-r-full', r.c)} style={{ flexGrow: r.v }} />)}
      </div>
      <ul className="mt-2 divide-y divide-line">
        {rows.map((r) => <li key={r.k} className="flex items-center gap-2 py-2"><span aria-hidden className={cn('size-2 rounded-full', r.c)} /><span className="text-mute">{r.k}</span><span className="num ml-auto font-semibold">{r.v}</span></li>)}
      </ul>
    </Frame>
  )
}

/** Schedule, risk and spending for every project in progress. On Project Reports. */
export function PortfolioPanels() {
  return (
    <Everyone>
      <h2 className="mb-3 mt-8 text-base font-semibold">All projects in progress</h2>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <SchedulePerf /><BudgetHealth /><RiskMatrix />
        <ScheduleStrip /><BudgetBurn />
        <Suspense fallback={<Loading className="h-80" />}><SpendByMonth /></Suspense>
        <Suspense fallback={<Loading className="h-96 lg:col-span-2 xl:col-span-3" />}><div className="lg:col-span-2 xl:col-span-3"><BudgetUse /></div></Suspense>
      </div>
    </Everyone>
  )
}

/** Who carries what. On Comparison. */
export function WorkloadPanels() {
  return (
    <Everyone>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2"><Workload kind="managers" /><Workload kind="leads" /></div>
    </Everyone>
  )
}

function Aging() {
  const m = useMetrics()
  const max = Math.max(1, ...m.aging.map((a) => a.amount))
  return (
    <Frame title="Receivables by age" note="Days past the due date" className="mb-4">
      <div className="grid grid-cols-5 gap-2" role="img" aria-label={m.aging.map((a) => `${a.name}: ${shortPeso(a.amount)}`).join(', ')}>
        {m.aging.map((a, i) => (
          <div key={a.name} title={`${a.name}: ${peso(a.amount)}, ${a.count} ${a.count === 1 ? 'invoice' : 'invoices'}`}>
            <p className="num mb-1 text-center text-sm font-semibold">{a.amount ? shortPeso(a.amount) : '—'}</p>
            <div className="flex h-24 items-end border-b border-line"><div className={cn('mx-auto w-full max-w-12 rounded-t-mark', i === 0 ? 'bg-silver' : 'bg-late')} style={{ height: `${Math.max(a.amount ? 4 : 0, (a.amount / max) * 100)}%` }} /></div>
            <p className="mt-1 text-center text-xs text-mute">{a.name}</p>
          </div>
        ))}
      </div>
    </Frame>
  )
}

/** Unpaid invoices by how late they are. On Milestones and Billing. */
export const Receivables = () => <Everyone><Aging /></Everyone>
