import { lazy, Suspense, useState } from 'react'
import { cn, storage } from '../lib'
import { go, useRoute } from '../nav'
import { FULL_ACCESS } from '../pms/rules'
import { useSession } from '../pms/store'
import Switch from './Switch'
import MyWork from './dashboard/MyWork'
import Overview from './dashboard/Overview'
import { sections, seesOverview } from './dashboard/figures'

// The design tabs load only when opened, so the everyday dashboard stays as quick as before.
const Workspace = lazy(() => import('./dashboard/designs/Workspace'))
const TaskOverview = lazy(() => import('./dashboard/designs/TaskOverview'))
const Horizon = lazy(() => import('./dashboard/designs/Horizon'))
const Widgets = lazy(() => import('./dashboard/designs/Widgets'))

type View = 'overview' | 'work'
const KEY = 'eisss.dash.view'

/** The dashboard, then three other designs on the same data and a widget board. Each tab has its own address. */
const TABS = [
  { id: '', label: 'Dashboard', projects: false },
  { id: 'workspace', label: 'Workspace', projects: true },
  { id: 'tasks', label: 'Task overview', projects: true },
  { id: 'horizon', label: 'Horizon', projects: true },
  { id: 'widgets', label: 'Widgets', projects: false },
] as const

/** One page, two views: the business for those who run it, the day's work for everyone else. Full access can switch. */
export default function Dashboard() {
  const { user, role, can } = useSession()
  const { params } = useRoute()
  const full = can(FULL_ACCESS)
  const [picked, setPicked] = useState<View>(() => (storage.get(KEY) === 'work' ? 'work' : 'overview'))
  const view: View = full ? picked : seesOverview(role?.name, full) ? 'overview' : 'work'
  const controls = full && <Switch label="View" value={view} onChange={(v) => { setPicked(v); storage.set(KEY, v) }} options={[{ id: 'overview', label: 'Overview' }, { id: 'work', label: 'My work' }]} />
  const tabs = TABS.filter((t) => !t.projects || sections(can).projects)
  const tab = tabs.find((t) => t.id === (params.get('tab') ?? ''))?.id ?? ''
  return (
    <div className="mx-auto max-w-screen-2xl">
      <nav aria-label="Dashboard designs" className="no-print mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <a key={t.id} href={t.id ? `#/?tab=${t.id}` : '#/'} aria-current={t.id === tab ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); go('', { tab: t.id || null }) }}
            className={cn('ctl -mb-px inline-flex shrink-0 items-center border-b-2 px-3 text-sm font-medium transition-colors', t.id === tab ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink')}>{t.label}</a>
        ))}
      </nav>
      {/* Keyed by person, so filters and boards start fresh when the sample user changes. */}
      <Suspense fallback={<p role="status" className="py-16 text-center text-mute">Opening</p>}>
        {tab === 'workspace' ? <Workspace key={user.id} /> : tab === 'tasks' ? <TaskOverview key={user.id} /> : tab === 'horizon' ? <Horizon key={user.id} /> : tab === 'widgets' ? <Widgets key={user.id} />
          : view === 'overview' ? <Overview key={user.id} controls={controls} /> : <MyWork key={user.id} controls={controls} />}
      </Suspense>
    </div>
  )
}
