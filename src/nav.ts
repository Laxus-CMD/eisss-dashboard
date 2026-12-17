import {
  Boxes, CheckCheck, FileBarChart, FolderKanban, LayoutDashboard, ListChecks, Map, Receipt, ScrollText, ShoppingCart, SlidersHorizontal, TrendingUp, Users, Wallet, Database, ClipboardList, Flag, IdCard,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useSyncExternalStore } from 'react'

/**
 * A page id is the page's original label. It makes the address, so links keep working when a name changes.
 * `items` open under the entry in the menu. `views` are sibling pages shown as tabs at the top of the page.
 */
export type NavEntry = { icon: LucideIcon; label: string; items?: string[]; views?: string[] }
export type NavSection = { title?: string; collapsible?: boolean; entries: NavEntry[] }

/** Grouped by the job people come to do. Two levels at most. */
export const NAV: NavSection[] = [
  {
    entries: [
      { icon: LayoutDashboard, label: 'Dashboard' },
      { icon: ListChecks, label: 'My Tasks' },
      { icon: CheckCheck, label: 'Approvals', items: ['For Approval - Cost Entries', 'For Approval - Purchase Requisitions', 'For Approval - Purchase Orders', 'For Approval - Request for Payment'] },
    ],
  },
  {
    title: 'Sales',
    entries: [
      { icon: Map, label: 'Territories' },
      { icon: TrendingUp, label: 'Sales Reports' },
    ],
  },
  {
    title: 'Projects',
    entries: [
      { icon: FolderKanban, label: 'Add/Edit Projects' },
      { icon: ClipboardList, label: 'Project Tasks', views: ['Project Tasks', 'Kanban', 'Gantt'] },
      { icon: Receipt, label: 'Cost Entries' },
      { icon: Boxes, label: 'Material Requests', views: ['Material Requests', 'Project Material Usages'] },
      { icon: FileBarChart, label: 'Variance Reports', views: ['Variance Reports', 'Project Comparison Reports'] },
    ],
  },
  {
    title: 'Finance',
    entries: [
      { icon: ShoppingCart, label: 'Purchase Requisitions', views: ['Purchase Requisitions', 'Purchase Orders'] },
      { icon: Wallet, label: 'Request for Payment' },
      { icon: Wallet, label: 'Cash Advances' },
      { icon: Flag, label: 'Project Milestones' },
    ],
  },
  {
    title: 'People',
    entries: [
      { icon: IdCard, label: 'HRIS', views: ['HRIS', 'Employee Records', 'Attendance', 'HR Forms and Reports'] },
    ],
  },
  {
    title: 'Admin',
    collapsible: true,
    entries: [
      { icon: Users, label: 'Add/Edit Users', views: ['Add/Edit Users', 'Roles & Permissions'] },
      { icon: Database, label: 'Cost Centers', views: ['Cost Centers', 'Work Order Categories', 'Work Order Accounts', 'Chart of Accounts', 'Customers', 'Vendors', 'Employees', 'Items'] },
      { icon: ScrollText, label: 'Audit Logs' },
      { icon: SlidersHorizontal, label: 'Preferences' },
    ],
  },
]

/** What people see. Anything not listed shows its id. */
const NAMES: Record<string, string> = {
  'For Approval - Cost Entries': 'Cost Entries',
  'For Approval - Purchase Requisitions': 'Purchase Requisitions',
  'For Approval - Purchase Orders': 'Purchase Orders',
  'For Approval - Request for Payment': 'Requests for Payment',
  'Add/Edit Projects': 'Projects',
  'Project Tasks': 'Tasks',
  Kanban: 'Board',
  Gantt: 'Timeline',
  'Material Requests': 'Materials',
  'Project Material Usages': 'Usage',
  'Variance Reports': 'Project Reports',
  'Project Comparison Reports': 'Comparison',
  'Purchase Requisitions': 'Purchasing',
  'Purchase Orders': 'Orders',
  'Request for Payment': 'Requests for Payment',
  'Project Milestones': 'Milestones and Billing',
  'Add/Edit Users': 'Users and Roles',
  'Roles & Permissions': 'Roles',
  'Cost Centers': 'Master Data',
  'Audit Logs': 'Audit Log',
}
/** Names for the tabs, where the menu name would repeat the group. */
const TAB_NAMES: Record<string, string> = { 'Project Tasks': 'List', 'Material Requests': 'Requests', 'Variance Reports': 'Variance', 'Purchase Requisitions': 'Requisitions', 'Add/Edit Users': 'Users', HRIS: 'Overview', 'Employee Records': 'Employees', 'HR Forms and Reports': 'Forms and Reports', 'Cost Centers': 'Cost Centers' }
export const nameOf = (id: string) => NAMES[id] ?? id
export const tabName = (id: string) => TAB_NAMES[id] ?? nameOf(id)

/** The menu entry a page belongs to, and its section. */
export function placeOf(id: string) {
  for (const s of NAV) for (const e of s.entries) if (e.label === id || e.items?.includes(id) || e.views?.includes(id)) return { section: s, entry: e }
  return undefined
}

const slug = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
export const href = (label: string) => (label === 'Dashboard' ? '#/' : `#/${slug(label)}`)

/** Every page a link can open. */
export const PAGES = NAV.flatMap((s) => s.entries.flatMap((e) => [...new Set(e.items ?? e.views ?? [e.label])].map((label) => ({ label, icon: e.icon, section: s.title }))))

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
