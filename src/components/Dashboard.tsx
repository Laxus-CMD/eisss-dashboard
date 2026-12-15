import { useState } from 'react'
import { storage } from '../lib'
import { FULL_ACCESS } from '../pms/rules'
import { useSession } from '../pms/store'
import { Switch } from './dashboard/marks'
import MyWork from './dashboard/MyWork'
import Overview from './dashboard/Overview'
import { seesOverview } from './dashboard/figures'

type View = 'overview' | 'work'
const KEY = 'eisss.dash.view'

/** One page, two views: the business for those who run it, the day's work for everyone else. Full access can switch. */
export default function Dashboard() {
  const { user, role, can } = useSession()
  const full = can(FULL_ACCESS)
  const [picked, setPicked] = useState<View>(() => (storage.get(KEY) === 'work' ? 'work' : 'overview'))
  const view: View = full ? picked : seesOverview(role?.name, full) ? 'overview' : 'work'
  const controls = full && <Switch label="View" value={view} onChange={(v) => { setPicked(v); storage.set(KEY, v) }} options={[{ id: 'overview', label: 'Overview' }, { id: 'work', label: 'My work' }]} />
  // Keyed by person, so filters start fresh when the sample user changes.
  return view === 'overview' ? <Overview key={user.id} controls={controls} /> : <MyWork key={user.id} controls={controls} />
}
