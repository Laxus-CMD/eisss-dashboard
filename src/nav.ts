import {
  BarChart3, Bell, FileBarChart, FolderKanban, GanttChartSquare, KanbanSquare, LayoutDashboard, ListChecks, Map, ScrollText, Settings, ShoppingCart, TrendingUp, Users, Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useSyncExternalStore } from 'react'

export type NavEntry = { icon: LucideIcon; label: string; items?: string[] }

export const NAV: { title: string; entries: NavEntry[] }[] = [
  {
    title: 'Workspace',
    entries: [
      { icon: LayoutDashboard, label: 'Dashboard' },
      { icon: Map, label: 'Territories' },
      { icon: ListChecks, label: 'My Tasks' },
      { icon: Bell, label: 'Notifications', items: ['For Approval - Cost Entries'] },
    ],
  },
  {
    title: 'Execution',
    entries: [
      { icon: FolderKanban, label: 'Projects', items: ['Add/Edit Projects', 'Project Tasks', 'Cost Entries'] },
      { icon: ShoppingCart, label: 'Procurement', items: ['Purchase Requisitions', 'Purchase Orders'] },
      { icon: Wallet, label: 'Finance', items: ['Request for Payment', 'Cash Advances', 'Project Milestones'] },
      { icon: KanbanSquare, label: 'Kanban' },
      { icon: GanttChartSquare, label: 'Gantt' },
    ],
  },
  {
    title: 'Reports',
    entries: [
      { icon: FileBarChart, label: 'Project Comparison Reports' },
      { icon: BarChart3, label: 'Variance Reports' },
      { icon: TrendingUp, label: 'Sales Reports' },
    ],
  },
  {
    title: 'Settings',
    entries: [
      { icon: Users, label: 'Manage User', items: ['Add/Edit Users', 'Roles & Permissions'] },
      { icon: Settings, label: 'Pre Data Setup', items: ['Cost Centers', 'Work Order Categories', 'Work Order Accounts', 'Chart of Accounts', 'Customers', 'Vendors', 'Employees', 'Items'] },
      { icon: ScrollText, label: 'Audit Logs' },
    ],
  },
]

const slug = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
export const href = (label: string) => (label === 'Dashboard' ? '#/' : `#/${slug(label)}`)

/** Every page a link can open: entries without children, and the children. */
export const PAGES = NAV.flatMap((s) => s.entries.flatMap((e) => (e.items ?? [e.label]).map((label) => ({ label, icon: e.icon }))))

const subscribe = (fn: () => void) => {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}
/** The page in the address bar. Anything unknown is the Dashboard. */
export function usePage() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const first = hash.split('?')[0]!.split('/')[1]
  return PAGES.find((p) => href(p.label) === `#/${first}`)?.label ?? 'Dashboard'
}

/** The whole address. #/territories/tl2?period=month gives the path ['territories', 'tl2'] and its choices. */
export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return useMemo(() => {
    const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?')
    return { path: path.split('/').filter(Boolean), params: new URLSearchParams(query), search: query ? `?${query}` : '' }
  }, [hash])
}

/** Opens an address. `replace` changes the choices on this page without adding a step to the Back button. */
export function go(path: string, params: Record<string, string | null | undefined> = {}, replace = false) {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString()
  const hash = `#/${path}${q ? `?${q}` : ''}`
  if (replace) window.location.replace(hash)
  else window.location.hash = hash
}
