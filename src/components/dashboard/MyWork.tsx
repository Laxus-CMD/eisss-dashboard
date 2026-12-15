// A project manager's day: how their projects are doing, what needs them and what falls due next.
import { Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn, formatDay } from '../../lib'
import { href } from '../../nav'
import { canOpen } from '../../pms/access'
import { today } from '../../pms/clock'
import { shortPeso } from '../../pms/rules'
import { useSession } from '../../pms/store'
import { BudgetBar, HealthTag, PhaseStrip, PlanBar } from '../project/Signals'
import { NeedsList, Upcoming } from './lists'
import { Bar, Card, FigureStrip, healthParts, Parts, pct, Switch, type Figure } from './marks'
import { metricsFor, type Metrics } from './metrics'
import { attention, commitments } from './work'

const RISK = { Critical: 0, 'At risk': 1, Healthy: 2 }
const SHOW = 8

function Projects({ m, title, className }: { m: Metrics; title: string; className?: string }) {
  const rows = useMemo(() => [...m.rows].sort((a, b) => RISK[a.state] - RISK[b.state] || b.used - a.used), [m])
  const grid = 'grid grid-cols-[minmax(0,1fr)_80px] items-center gap-4 px-5 md:grid-cols-[minmax(0,1fr)_128px_112px_80px] xl:grid-cols-[minmax(0,1fr)_96px_136px_120px_80px]'
  return (
    <Card title={title} link={{ to: href('Add/Edit Projects'), text: 'All projects' }} className={className}>
      {rows.length === 0 ? <p className="px-5 pb-6 pt-2 text-mute">No projects in progress.</p> : (
        <>
          <div aria-hidden className={cn(grid, 'border-b border-line py-2 text-xs text-mute')}>
            <span>Project</span><span className="max-xl:hidden">Phases</span><span className="max-md:hidden">Done vs plan</span><span className="max-md:hidden">Budget used</span><span>Health</span>
          </div>
          <ul className="divide-y divide-line">
            {rows.slice(0, SHOW).map((r) => (
              <li key={r.p.id}>
                <a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} className={cn(grid, 'min-h-12 py-2 transition-colors hover:bg-paper')}>
                  <span className="truncate text-sm font-medium" title={`${r.p.woNumber} · ${r.phase}`}>{r.p.name}</span>
                  <PhaseStrip phases={r.p.phases} className="max-xl:hidden" />
                  <PlanBar f={r} className="max-md:hidden" />
                  <BudgetBar f={r} className="max-md:hidden" />
                  <HealthTag p={r.p} f={r} />
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

export default function MyWork({ controls }: { controls?: ReactNode }) {
  const { db, user, can, employee } = useSession()
  const leads = !!employee?.isProjectManager
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const mine = leads && scope === 'mine' ? employee : undefined
  const m = metricsFor(db, { manager: mine?.id ?? '', months: 6 })
  const projects = canOpen('Add/Edit Projects', can), bills = canOpen('Project Milestones', can)
  const needs = useMemo(() => attention(db, m, user.id, can), [db, m, user.id, can])
  const due = useMemo(() => commitments(db, m, can, { days: 14, tasks: 'all', phases: true }), [db, m, can])

  const gap = Math.round((m.completion.actual - m.completion.plan) * 100)
  const used = m.budget.total ? m.budget.spent / m.budget.total : 0
  const notDue = m.aging[0]!.amount, late = m.receivable - notDue
  const figures: Figure[] = []
  if (projects) figures.push(
    { label: 'Need care', value: String(m.health.Critical + m.health['At risk']), note: `of ${m.rows.length} projects`, tone: m.health.Critical ? 'late' : undefined, to: `${href('Add/Edit Projects')}?view=risk`, mark: <Parts parts={healthParts(m.health)} /> },
    { label: 'Phases done', value: pct(m.completion.actual), note: gap < 0 ? `${-gap} pts behind` : gap ? `${gap} pts ahead` : 'On plan', to: href('Gantt'), mark: <Bar value={m.completion.actual} plan={m.completion.plan} label={`${pct(m.completion.actual)} done, plan ${pct(m.completion.plan)}`} /> },
    { label: 'Budget used', value: pct(used), note: `of ${shortPeso(m.budget.total)}`, to: href('Add/Edit Projects'), mark: <Bar value={used} tone={used > 1 ? 'late' : 'ink'} label={`${shortPeso(m.budget.spent)} of ${shortPeso(m.budget.total)}`} /> },
  )
  if (bills) figures.push({
    label: 'To collect', value: shortPeso(m.receivable), note: late ? `${shortPeso(late)} late` : 'None late', to: href('Project Milestones'),
    mark: <Parts parts={[{ name: 'Late', value: late, text: shortPeso(late), fill: 'bg-late' }, { name: 'Not due', value: notDue, text: shortPeso(notDue), fill: 'bg-silver' }]} />,
  })
  return (
    <div className="mx-auto max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My work</h1>
          <p className="num text-sm text-mute">{formatDay(today(), { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          {leads && <Switch label="Whose projects" value={scope} onChange={setScope} options={[{ id: 'mine', label: 'Mine' }, { id: 'all', label: 'Everyone' }]} />}
          {can('projects.create') && <a href={`${href('Add/Edit Projects')}?new=1`} className="btn-main"><Plus size={16} aria-hidden />New project</a>}
        </div>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12">
        {figures.length > 0 && <div className="lg:col-span-12"><FigureStrip label="My figures" items={figures} /></div>}
        <NeedsList title="Needs you" list={needs} show={8} className={cn('lg:order-2', projects ? 'lg:col-span-4' : 'lg:col-span-12')} />
        {projects && <Projects m={m} title={mine ? 'My projects' : 'Projects in progress'} className="lg:order-1 lg:col-span-8" />}
        {(projects || bills) && <Upcoming items={due} days={14} link={bills ? { to: href('Project Milestones'), text: 'Billing' } : undefined} className="lg:order-3 lg:col-span-12" />}
      </div>
    </div>
  )
}
