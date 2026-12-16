// The four headline cards of My work. Each small chart shows what its number is made of.
import type { ReactNode } from 'react'
import { cn } from '../../lib'
import { href } from '../../nav'
import type { HealthState } from '../../pms/health'
import { plannedMargin, type ProjectProfit, type profitTotals } from '../../pms/profit'
import { shortPeso } from '../../pms/rules'
import { Meter } from '../Meter'
import { pct } from './figures'
import type { Metrics } from './metrics'
import CountUp from '../CountUp'

export const STATE_DOT: Record<HealthState, string> = { Critical: 'bg-late', 'At risk': 'bg-soon-mark', Healthy: 'bg-silver' }
const LATE = 'rgb(var(--late))', INK = 'rgb(var(--ink))'

interface Cell { key: string; name: string }

/** One block per project, worst first. */
function Blocks({ items }: { items: (Cell & { state: HealthState })[] }) {
  const many = items.length > 12
  return (
    <span role="img" aria-label={items.map((x) => `${x.name}: ${x.state}`).join(', ')} className="grid content-end gap-1 sm:h-12 sm:justify-end" style={{ gridTemplateColumns: `repeat(${Math.ceil(items.length / (many ? 3 : 2)) || 1}, max-content)` }}>
      {items.map((x) => <span key={x.key} title={`${x.name}: ${x.state}`} className={cn('rounded-mark', many ? 'size-3' : 'size-4 sm:size-5', STATE_DOT[x.state])} />)}
    </span>
  )
}

/** Columns from one base line. `line` draws a dashed limit at that value. */
function Columns({ items, line }: { items: (Cell & { value: number; text: string; late?: boolean })[]; line?: number }) {
  const max = Math.max(line ?? 0, ...items.map((x) => x.value)) || 1
  return (
    <span role="img" aria-label={items.map((x) => `${x.name}: ${x.text}`).join(', ')} className={cn('relative flex h-9 items-end sm:h-12 border-b border-line', items.length > 12 ? 'gap-px' : 'gap-1')}>
      {items.map((x, i) => (
        <span key={x.key} title={`${x.name}: ${x.text}`} className="flex h-full min-w-0 max-w-5 flex-1 items-end">
          <span className="grow-up w-full rounded-t-mark" style={{ height: x.value > 0 ? `${Math.max(6, (x.value / max) * 100)}%` : 0, background: x.late ? LATE : INK, animationDelay: `${Math.min(i, 12) * 30}ms` }} />
        </span>
      ))}
      {line !== undefined && <span aria-hidden className="absolute inset-x-0 border-t border-dashed border-mute" style={{ bottom: `${(line / max) * 100}%` }} />}
    </span>
  )
}

/** Progress around a ring, with a tick where the plan says it should be by today. */
function Dial({ value, plan }: { value: number; plan: number }) {
  const r = 20, round = 2 * Math.PI * r, label = `${pct(value)} of phases complete, plan ${pct(plan)} by today`
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={label} className="ring-in size-20 -rotate-90 sm:size-28">
      <title>{label}</title>
      <circle cx="24" cy="24" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="5" />
      {value > 0 && <circle cx="24" cy="24" r={r} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${value * round} ${round}`} />}
      <line x1="40" x2="48" y1="24" y2="24" stroke={LATE} strokeWidth="2" strokeLinecap="round" transform={`rotate(${plan * 360} 24 24)`} />
    </svg>
  )
}

/** A share drawn under the figure. `late` turns it rust. */
interface Bar { value: number; late?: boolean; label: string }
interface Figure { label: string; value: string; note: string; to: string; /** The note is an exception someone must act on. */ alert?: boolean; chart: ReactNode; bar?: Bar }

export type Profit = { rows: ProjectProfit[]; t: ReturnType<typeof profitTotals> }

/** Gross profit so far and the margin the contracts plan for. Both read the same projects as the cards beside them. */
export function profitFigures({ rows, t }: Profit, bills: boolean): Figure[] {
  const margin = t.margin === null ? 'Nothing invoiced yet' : `${pct(t.margin)} margin on ${shortPeso(t.billed)} invoiced`
  return [
    {
      label: 'Gross profit', value: shortPeso(t.profit), note: margin, alert: t.profit < 0, to: bills ? href('Project Milestones') : href('Add/Edit Projects'),
      bar: t.margin === null ? undefined : { value: Math.abs(t.margin), late: t.margin < 0, label: `${pct(t.margin)} margin` },
      chart: <Columns items={[{ key: 'billed', name: 'Invoiced', value: t.billed, text: shortPeso(t.billed) }, { key: 'cost', name: 'Spent', value: t.cost, text: shortPeso(t.cost), late: t.cost > t.billed }]} />,
    },
    {
      label: 'Planned margin', value: t.plannedMargin === null ? 'None' : pct(t.plannedMargin), note: t.value ? `${shortPeso(t.planned)} on ${shortPeso(t.value)} of contracts` : 'No contract value yet', alert: t.planned < 0, to: href('Add/Edit Projects'),
      bar: t.plannedMargin === null ? undefined : { value: Math.abs(t.plannedMargin), late: t.plannedMargin < 0, label: `${pct(t.plannedMargin)} planned margin` },
      chart: <Columns items={rows.filter((r) => r.value).map((r) => ({ r, m: plannedMargin(r)! })).sort((a, b) => b.m - a.m).map(({ r, m }) => ({ key: r.p.id, name: r.p.name, value: Math.abs(m), text: `${pct(m)} planned margin`, late: m < 0 }))} />,
    },
  ]
}

/** The cards this person may see, from the same records as the pages they open. */
function figuresFor(m: Metrics, projects: boolean, bills: boolean): Figure[] {
  const gap = Math.round(m.completion.actual * 100) - Math.round(m.completion.plan * 100), points = Math.abs(gap) === 1 ? 'point' : 'points'
  const { total, spent } = m.budget, over = spent > total
  const late = m.receivable - m.aging[0]!.amount
  const rank = { Critical: 0, 'At risk': 1, Healthy: 2 }
  const list: Figure[] = []
  if (projects) list.push(
    {
      label: 'Projects needing attention', value: `${m.health.Critical + m.health['At risk']} of ${m.rows.length}`, note: m.health.Critical ? `${m.health.Critical} critical` : 'None critical', to: `${href('Add/Edit Projects')}?view=risk`,
      chart: <Blocks items={[...m.rows].sort((a, b) => rank[a.state] - rank[b.state]).map((r) => ({ key: r.p.id, name: r.p.name, state: r.state }))} />,
    },
    {
      label: 'Phases complete', value: pct(m.completion.actual), note: gap ? `${Math.abs(gap)} percentage ${points} ${gap < 0 ? 'behind' : 'ahead of'} plan` : 'On plan', to: href('Gantt'),
      chart: <Dial value={m.completion.actual} plan={m.completion.plan} />,
    },
    {
      label: 'Budget used', value: pct(total ? spent / total : 0), note: over ? `${shortPeso(spent - total)} over ${shortPeso(total)}` : `Of ${shortPeso(total)}`, alert: over, to: href('Add/Edit Projects'),
      bar: { value: total ? spent / total : 0, late: over, label: `${pct(total ? spent / total : 0)} of the budget spent` },
      chart: <Columns line={1} items={[...m.rows].sort((a, b) => b.used - a.used).map((r) => ({ key: r.p.id, name: r.p.name, value: r.used, text: `${pct(r.used)} used`, late: r.over }))} />,
    },
  )
  if (bills) list.push({
    label: 'To collect', value: shortPeso(m.receivable), note: late > 0 ? `${shortPeso(late)} overdue` : 'None overdue', alert: late > 0, to: href('Project Milestones'),
    chart: <Columns items={m.aging.map((a, i) => ({ key: a.name, name: i ? `${a.name} days late` : a.name, value: a.amount, text: shortPeso(a.amount), late: i > 0 }))} />,
  })
  return list
}

/** Up to four cards in a row, two by two on a phone. The label is the link, and the whole card opens it. */
export default function KpiCards({ m, projects, bills, profit }: { m: Metrics; projects: boolean; bills: boolean; profit?: Profit }) {
  const list = [...figuresFor(m, projects, bills), ...(profit ? profitFigures(profit, bills) : [])]
  if (!list.length) return null
  return (
    <ul aria-label="Summary" className={cn('stagger grid gap-3 sm:gap-5', list.length > 1 && 'grid-cols-2', { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-6 lg:[&>*]:col-span-2 lg:[&>:nth-child(n+4)]:col-span-3', 6: 'lg:grid-cols-3' }[list.length])}>
      {list.map((x, i) => (
        <li key={x.label} className={cn('surface lift relative flex flex-col !p-4 hover:border-silver sm:!p-5', list.length % 2 === 1 && i === list.length - 1 && 'max-lg:col-span-2')}>
          <a href={x.to} className="text-sm text-mute underline decoration-silver underline-offset-4 transition-colors after:absolute after:inset-0 hover:text-ink hover:decoration-ink">{x.label}</a>
          <span className="mt-auto flex items-end justify-between gap-3 pt-2 max-sm:flex-col max-sm:items-stretch sm:pt-3">
            <span data-figure={x.label} className="num whitespace-nowrap text-2xl font-medium tracking-tight"><CountUp text={x.value} /></span>
            {/* Above the link, so the chart's own tooltips work. */}
            <span className="relative flex min-w-0 max-w-28 flex-1 flex-col sm:items-end [&>[role=img]]:max-w-full sm:[&>span]:w-full">{x.chart}</span>
          </span>
          {x.bar && <span className="relative mt-4 block"><Meter value={x.bar.value} color={x.bar.late ? LATE : INK} label={x.bar.label} /></span>}
          <span className={cn('num mt-3 text-xs max-sm:min-h-8', x.alert ? 'font-medium text-late' : 'text-mute')}>{x.note}</span>
        </li>
      ))}
    </ul>
  )
}
