import { CalendarX2, Flag, Wallet } from 'lucide-react'
import { lazy, Suspense, useEffect } from 'react'
import BudgetBurnRate from './components/BudgetBurnRate'
import DistributionBars from './components/DistributionBars'
import MilestoneTable from './components/MilestoneTable'
import Portfolio from './components/Portfolio'
import ScheduleVarianceCard from './components/ScheduleVariance'
import Sidebar from './components/Sidebar'
import StatCard, { Meter } from './components/StatCard'
import WorkloadList from './components/WorkloadList'
import { asOf, portfolio, riskLevels } from './data/mockData'
import { formatDay } from './lib'
import { href, usePage } from './nav'

// Loaded when opened, because the chart library is large.
const Territories = lazy(() => import('./components/territories/Territories'))

// Priority is a scale, so it is one color from strong to light.
const PRIORITY_FILL: Record<string, string> = { High: 'bg-accent', Medium: 'bg-accent-soft', Low: 'bg-silver' }
const unset = portfolio.total - riskLevels.reduce((n, r) => n + r.count, 0)
const priorities = [
  ...riskLevels.map((r) => ({ ...r, fill: PRIORITY_FILL[r.label]! })),
  ...(unset > 0 ? [{ label: 'Not set', count: unset, fill: 'border border-field' }] : []),
]

function Dashboard() {
  return (
    <div className="stagger grid gap-4">
      <header className="pb-1">
        <h1 className="text-[28px] font-semibold leading-9 tracking-tight">Dashboard</h1>
        <p className="num text-mute">{formatDay(asOf, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Portfolio />
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <ScheduleVarianceCard />
          <StatCard icon={CalendarX2} label="Past planned end" value={String(portfolio.pastPlannedEnd)} note={`of ${portfolio.total} projects`} alert={portfolio.pastPlannedEnd > 0}>
            <Meter accent percent={(portfolio.pastPlannedEnd / portfolio.total) * 100} label={`${portfolio.pastPlannedEnd} of ${portfolio.total} projects`} />
          </StatCard>
          <StatCard icon={Flag} label="High-priority issues" value={String(portfolio.highPriorityIssues)} note={portfolio.highPriorityIssues ? 'Open' : 'None open'} alert={portfolio.highPriorityIssues > 0} />
          <StatCard icon={Wallet} label="Budget used" value={`${portfolio.budgetUtilization}%`} note="POs approved vs planned">
            <Meter percent={portfolio.budgetUtilization} label={`${portfolio.budgetUtilization}% of planned POs approved`} />
          </StatCard>
        </div>
      </div>

      <MilestoneTable />

      <div className="grid gap-4 md:grid-cols-2">
        <DistributionBars title="Priority" items={priorities} />
        <BudgetBurnRate />
      </div>

      <WorkloadList />
    </div>
  )
}

function NotBuilt({ page }: { page: string }) {
  return (
    <div className="animate-rise">
      <h1 className="text-[28px] font-semibold leading-9 tracking-tight">{page}</h1>
      <div className="surface mt-5 grid justify-items-center gap-4 !py-16">
        <p className="text-mute">Not built yet</p>
        <a href={href('Dashboard')} className="ctl inline-flex items-center rounded-full bg-accent px-4 font-semibold text-white transition duration-150 hover:brightness-95 active:scale-[0.97]">Back to Dashboard</a>
      </div>
    </div>
  )
}

export default function App() {
  const page = usePage()
  useEffect(() => {
    document.title = `${page} · EISSS`
    window.scrollTo(0, 0)
  }, [page])
  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar />
      <main key={page} className="min-w-0 max-w-[1320px] flex-1 p-3 sm:p-4 lg:py-6 lg:pl-3 lg:pr-6">
        {page === 'Dashboard' ? <Dashboard /> : page === 'Territories' ? (
          <Suspense fallback={<p role="status" className="py-16 text-center text-mute">Loading territories</p>}>
            <Territories />
          </Suspense>
        ) : <NotBuilt page={page} />}
      </main>
    </div>
  )
}
