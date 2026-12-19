import { lazy, Suspense, useState } from 'react'
import { cn, storage } from '../lib'
import { go, useRoute } from '../nav'
import { FULL_ACCESS } from '../pms/rules'
import { useSession } from '../pms/store'
import Skeleton from './Skeleton'
import Switch from './Switch'
import MyWork from './dashboard/MyWork'
import Overview from './dashboard/Overview'
import { seesOverview } from './dashboard/figures'

// Widgets loads only when opened, so the everyday dashboard stays as quick as before.
const Widgets = lazy(() => import('./dashboard/Widgets'))

type View = 'overview' | 'work'
const KEY = 'eisss.dash.view'

/** The dashboard and a widget board each person fills. Each tab has its own address. */
const TABS = [{ id: '', label: 'Dashboard' }, { id: 'widgets', label: 'Widgets' }] as const

/** One page, two views: the business for those who run it, the day's work for everyone else. Full access can switch. */
export default function Dashboard() {
  const { user, role, can } = useSession()
  const { params } = useRoute()
  const full = can(FULL_ACCESS)
  const [picked, setPicked] = useState<View>(() => (storage.get(KEY) === 'work' ? 'work' : 'overview'))
  const view: View = full ? picked : seesOverview(role?.name, full) ? 'overview' : 'work'
  const controls = full && <Switch label="View" value={view} onChange={(v) => { setPicked(v); storage.set(KEY, v) }} options={[{ id: 'overview', label: 'Overview' }, { id: 'work', label: 'My work' }]} />
  const tab = TABS.find((t) => t.id === (params.get('tab') ?? ''))?.id ?? ''
  return (
    <div className="mx-auto max-w-screen-2xl">
      <nav aria-label="Dashboard tabs" className="no-print mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
        {TABS.map((t) => (
          <a key={t.id} href={t.id ? `#/?tab=${t.id}` : '#/'} aria-current={t.id === tab ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); go('', { tab: t.id || null }) }}
            className={cn('ctl -mb-px inline-flex shrink-0 items-center border-b-2 px-3 text-sm font-medium transition-colors', t.id === tab ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink')}>{t.label}</a>
        ))}
      </nav>
      {/* Keyed by person, so filters and boards start fresh when the sample user changes. */}
      <Suspense fallback={<Skeleton label="Opening" />}>
        {tab === 'widgets' ? <Widgets key={user.id} />
          : view === 'overview' ? <Overview key={user.id} controls={controls} /> : <MyWork key={user.id} controls={controls} />}
      </Suspense>
    </div>
  )
}
