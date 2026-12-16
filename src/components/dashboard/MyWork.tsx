// A project manager's day: how their projects are doing, what needs them and what falls due next.
import { Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn, formatDay } from '../../lib'
import { href } from '../../nav'
import { canOpen } from '../../pms/access'
import { today } from '../../pms/clock'
import { currentStage } from '../../pms/health'
import { profitTotals, projectProfits } from '../../pms/profit'
import { PERIODS, type Period } from '../../sales'
import { useSession } from '../../pms/store'
import { Card } from '../Card'
import { Meter } from '../Meter'
import Switch from '../Switch'
import { pct } from './figures'
import KpiCards, { STATE_DOT } from './KpiCards'
import { NeedsList, RecentActivity, Upcoming } from './lists'
import SalesCard from './SalesCard'
import { metricsFor, type Metrics } from './metrics'
import { attention, commitments, recentActivity } from './work'

const RISK = { Critical: 0, 'At risk': 1, Healthy: 2 }
const SHOW = 8

function Projects({ m, title, className }: { m: Metrics; title: string; className?: string }) {
  const rows = useMemo(() => [...m.rows].sort((a, b) => RISK[a.state] - RISK[b.state] || b.used - a.used), [m])
  const grid = 'grid grid-cols-[minmax(0,1fr)_80px] gap-x-5 px-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_80px] md:items-center xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_128px_80px]'
  return (
    <Card title={title} count={rows.length || undefined} link={{ to: href('Add/Edit Projects'), text: 'All projects' }} className={className}>
      {rows.length === 0 ? <p className="text-mute">No projects in progress.</p> : (
        <>
          <div aria-hidden className={cn(grid, '-mx-2 rounded-inset bg-side py-2 text-xs font-medium text-mute')}>
            <span>Project<span className="md:hidden"> and current stage</span></span><span className="max-md:hidden">Current stage</span><span className="max-xl:hidden">Budget used</span><span>Health</span>
          </div>
          <ul className="-mx-2 -mb-2 divide-y divide-line">
            {rows.slice(0, SHOW).map((r) => {
              const stage = currentStage(r.p)
              return (
                <li key={r.p.id}>
                  <a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} className={cn(grid, 'py-3 transition-colors hover:bg-paper')}>
                    <span className="min-w-0"><span className="block font-medium md:truncate">{r.p.name}</span><span className="num block truncate text-xs text-mute">{r.p.woNumber}</span></span>
                    <span data-stage className="min-w-0 max-md:col-start-1 max-md:row-start-2 max-md:mt-2">
                      <span className="sr-only">Current stage: </span>
                      <span className="block">{stage.name}</span>
                      {stage.note && <span className={cn('num block text-xs', stage.late ? 'font-medium text-late' : 'text-mute')}>{stage.note}</span>}
                    </span>
                    <span className="flex items-center gap-3 max-xl:hidden">
                      <Meter value={r.used} color={r.over ? 'rgb(var(--late))' : undefined} label={`${pct(r.used)} of the budget spent`} />
                      <span className={cn('num w-10 shrink-0 text-right text-sm', r.over && 'font-medium text-late')}>{pct(r.used)}</span>
                    </span>
                    <span className="flex items-center gap-2 self-start whitespace-nowrap text-sm max-md:row-start-1 max-md:col-start-2 md:self-center"><span aria-hidden className={cn('size-2 shrink-0 rounded-full', STATE_DOT[r.state])} />{r.state}</span>
                  </a>
                </li>
              )
            })}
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
  const activity = useMemo(() => recentActivity(db, can), [db, can])
  // Profit for the same projects as the cards beside it: in progress, and only this manager's when Mine is on.
  const profit = useMemo(() => { const rows = projectProfits(db, m.rows.map((r) => r.p)); return { rows, t: profitTotals(rows) } }, [db, m])
  const [period, setPeriod] = useState<Period>('quarter')
  const upcoming = projects || bills
  return (
    <div className="mx-auto max-w-screen-2xl">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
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
      <div className="stagger grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-5 lg:grid-cols-12">
        <div className="empty:hidden lg:col-span-12"><KpiCards m={m} projects={projects} bills={bills} profit={projects ? profit : undefined} /></div>
        {projects && <Projects m={m} title={mine ? 'My projects' : 'Projects in progress'} className="lg:col-span-8" />}
        <NeedsList quiet title="Needs you" list={needs} show={projects ? 7 : 8} className={projects ? 'lg:col-span-4' : 'lg:col-span-12'} />
        {upcoming && <Upcoming quiet items={due} days={14} link={bills ? { to: href('Project Milestones'), text: 'Billing' } : undefined} className="lg:col-span-4" />}
        <RecentActivity items={activity} className={upcoming ? 'lg:col-span-4' : 'lg:col-span-6'} />
        <SalesCard period={period} action={<Switch label="Sales period" value={period} onChange={setPeriod} options={PERIODS} />} className={upcoming ? 'lg:col-span-4' : 'lg:col-span-6'} />
      </div>
    </div>
  )
}
