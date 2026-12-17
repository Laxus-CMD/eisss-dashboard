// Who may open each page. Kept small and free of page code, so the menu, the search and the app shell can use it
// without loading the PMS pages.
import { NAV } from '../nav'

const MASTER = NAV.flatMap((s) => s.entries).find((e) => e.label === 'Cost Centers')?.views ?? []

/**
 * A page opens for a role holding any one of its permissions. Full access opens everything.
 * Pages not listed (Dashboard, My Tasks, Territories, Preferences) open for everyone.
 * Approvers and reviewers can open the lists they act on even without the view permission.
 */
export const PAGE_ACCESS: Record<string, readonly string[]> = {
  'For Approval - Cost Entries': ['approve.expense', 'review.financial'],
  'For Approval - Purchase Requisitions': ['procurement.endorse', 'procurement.approve'],
  'For Approval - Purchase Orders': ['procurement.endorse', 'procurement.approve'],
  'For Approval - Request for Payment': ['review.financial', 'approve.expense'],
  'Sales Reports': ['reports.view'],
  'Add/Edit Projects': ['projects.view'],
  'Project Tasks': ['projects.view'],
  Kanban: ['projects.view'],
  Gantt: ['projects.view'],
  'Cost Entries': ['manage.expenses', 'approve.expense', 'review.financial'],
  'Material Requests': ['material_requests.view'],
  'Project Material Usages': ['material_requests.view'],
  'Variance Reports': ['reports.view'],
  'Project Comparison Reports': ['reports.view'],
  'Purchase Requisitions': ['procurement.view', 'procurement.endorse', 'procurement.approve'],
  'Purchase Orders': ['procurement.view', 'procurement.endorse', 'procurement.approve'],
  'Request for Payment': ['rfp.view', 'review.financial', 'approve.expense'],
  'Cash Advances': ['liquidation.view', 'review.financial', 'approve.expense'],
  'Project Milestones': ['milestones.view'],
  'Add/Edit Users': ['users.view'],
  'Roles & Permissions': ['manage.role', 'users.view'],
  HRIS: ['hris.view'],
  'Employee Records': ['hris.view'],
  Attendance: ['hris.view'],
  'HR Forms and Reports': ['hris.view'],
  'Audit Logs': ['audit_logs.view'],
  ...Object.fromEntries(MASTER.map((p) => [p, ['pre_data_setup.view']])),
}

/** Whether a role with these permissions may open the page. */
export const canOpen = (page: string, can: (perm: string) => boolean) => !PAGE_ACCESS[page] || PAGE_ACCESS[page]!.some(can)

/** The menu as this role sees it: pages it cannot open are gone, and a group or section with nothing left is gone too. */
export function visibleNav(can: (perm: string) => boolean): typeof NAV {
  const ok = (p: string) => canOpen(p, can)
  return NAV.map((s) => ({
    ...s,
    entries: s.entries.flatMap((e) => {
      if (e.items) { const items = e.items.filter(ok); return items.length ? [{ ...e, items }] : [] }
      if (e.views) { const views = e.views.filter(ok); return views.length ? [{ ...e, views }] : [] }
      return ok(e.label) ? [e] : []
    }),
  })).filter((s) => s.entries.length)
}
