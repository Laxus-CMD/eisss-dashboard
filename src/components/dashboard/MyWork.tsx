// A project manager's day: how their projects are doing, what needs them and what falls due next.
import { FolderKanban, HandCoins, HeartPulse, ListChecks, Plus, Wallet } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn, formatDay } from '../../lib'
import { href } from '../../nav'
import { canOpen } from '../../pms/access'
import { today } from '../../pms/clock'
import { shortPeso } from '../../pms/rules'
import { useSession } from '../../pms/store'
import { BudgetBar, HealthTag, PhaseSteps } from '../project/Signals'
import { Card, HUE, Kpi, type Figure } from '../Card'
import { Meter, Parts } from '../Meter'
import Switch from '../Switch'
import { healthParts, pct } from './figures'
import { NeedsList, Upcoming } from './lists'
import { metricsFor, type Metrics } from './metrics'
import { attention, commitments } from './work'

const RISK = { Critical: 0, 'At risk': 1, Healthy: 2 }
const SHOW = 7

function Projects({ m, title, className }: { m: Metrics; title: string; className?: string }) {
  const rows = useMemo(() => [...m.rows].sort((a, b) => RISK[a.state] - RISK[b.state] || b.used - a.used), [m])
  const grid = 'grid grid-cols-[minmax(0,1fr)_104px] items-center gap-5 px-4 md:grid-cols-[minmax(0,1fr)_180px_104px] xl:grid-cols-[minmax(0,1fr)_180px_128px_104px]'
  return (
    <Card title={title} icon={FolderKanban} hue="projects" count={rows.length || undefined} link={{ to: href('Add/Edit Projects'), text: 'All projects' }} className={className}>
      {rows.length === 0 ? <p className="text-mute">No projects in progress.</p> : (
        <>
          <div aria-hidden className={cn(grid, '-mx-2 rounded-inset bg-side py-2 text-xs font-medium text-mute')}>
            <span>Project</span><span className="max-md:hidden">Phases</span><span className="max-xl:hidden">Budget used</span><span>Health</span>
          </div>
          <ul className="-mx-2 -mb-2 divide-y divide-line">
            {rows.slice(0, SHOW).map((r) => (
              <li key={r.p.id}>
                <a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} className={cn(grid, 'py-4 transition-colors hover:bg-paper')}>
                  <span className="min-w-0"><span className="block truncate font-medium">{r.p.name}</span><span className="num block truncate text-xs text-mute">{r.p.woNumber}</span></span>
                  <PhaseSteps phases={r.p.phases} className="max-md:hidden" />
                  <BudgetBar f={r} className="max-xl:hidden" />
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
    { label: 'Need care', icon: HeartPulse, hue: 'projects', value: String(m.health.Critical + m.health['At risk']), note: `of ${m.rows.length} projects`, tone: m.health.Critical ? 'late' : undefined, to: `${href('Add/Edit Projects')}?view=risk`, mark: <Parts parts={healthParts(m.health)} /> },
    { label: 'Phases done', icon: ListChecks, hue: 'projects', value: pct(m.completion.actual), note: gap < 0 ? `${-gap} pts behind` : gap ? `${gap} pts ahead` : 'On plan', to: href('Gantt'), mark: <Meter value={m.completion.actual} plan={m.completion.plan} color={HUE.projects} label={`${pct(m.completion.actual)} done, plan ${pct(m.completion.plan)}`} /> },
    { label: 'Budget used', icon: Wallet, hue: 'projects', value: pct(used), note: `of ${shortPeso(m.budget.total)}`, to: href('Add/Edit Projects'), mark: <Meter value={used} color={used > 1 ? 'rgb(var(--late))' : HUE.projects} label={`${shortPeso(m.budget.spent)} of ${shortPeso(m.budget.total)}`} /> },
  )
  if (bills) figures.push({
    label: 'To collect', icon: HandCoins, hue: 'billing', value: shortPeso(m.receivable), note: late ? `${shortPeso(late)} late` : 'None late', to: href('Project Milestones'),
    mark: <Parts parts={[{ name: 'Not due', value: notDue, text: shortPeso(notDue), color: HUE.billing }, { name: 'Late', value: late, text: shortPeso(late), color: 'rgb(var(--late))' }]} />,
  })
  return (
    <div className="mx-auto max-w-screen-2xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My work</h1>
          <p className="num text-sm text-mute">{formatDay(today(), { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {controls}
          {leads && <Switch label="Whose projects" value={scope} onChange={setScope} options={[{ id: 'mine', label: 'Mine' }, { id: 'all', label: 'Everyone' }]} />}
          {can('projects.create') && <a href={`${href('Add/Edit Projects')}?new=1`} className="btn-main"><Plus size={16} aria-hidden />New project</a>}
        </div>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-12">
        {figures.map((x, i) => <div key={x.label} className={cn({ 1: 'col-span-2 lg:col-span-12', 3: 'lg:col-span-4', 4: 'lg:col-span-3' }[figures.length], figures.length === 3 && i === 0 && 'max-lg:col-span-2')}><Kpi {...x} /></div>)}
        <NeedsList title="Needs you" list={needs} show={projects ? 6 : 8} className={cn('col-span-2 lg:order-2', projects ? 'lg:col-span-4' : 'lg:col-span-12')} />
        {projects && <Projects m={m} title={mine ? 'My projects' : 'Projects in progress'} className="col-span-2 lg:order-1 lg:col-span-8" />}
        {(projects || bills) && <Upcoming items={due} days={14} link={bills ? { to: href('Project Milestones'), text: 'Billing' } : undefined} className="col-span-2 lg:order-3 lg:col-span-12" />}
      </div>
    </div>
  )
}
