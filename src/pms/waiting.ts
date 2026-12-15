import { useMemo } from 'react'
import { canMove, MOVES, type DocKind } from './rules'
import { useSession } from './store'

/** The approval pages, each with what it holds. */
export const APPROVAL_PAGES = {
  'For Approval - Cost Entries': { one: 'cost entry', many: 'cost entries' },
  'For Approval - Purchase Requisitions': { one: 'purchase requisition', many: 'purchase requisitions' },
  'For Approval - Purchase Orders': { one: 'purchase order', many: 'purchase orders' },
  'For Approval - Request for Payment': { one: 'request for payment', many: 'requests for payment' },
} as const
export type ApprovalPage = keyof typeof APPROVAL_PAGES

/**
 * Items the person viewing can act on now: their role holds the permission and segregation of duties allows it.
 * The sidebar badges and the dashboard both use this, so they always agree.
 */
export function useWaitingForMe(): Record<ApprovalPage, number> & { total: number } {
  const { db, user, can } = useSession()
  return useMemo(() => {
    const docs = (kind: DocKind, list: { status: string; history: { action: string; by: string }[] }[]) =>
      list.filter((d) => ['endorse', 'verify', 'approve'].some((a) => a in MOVES[kind] && canMove(kind, a, d as never, user.id, can, db.settings.sod).ok)).length
    const c = {
      'For Approval - Cost Entries': can('approve.expense') ? db.entries.filter((e) => e.status === 'Pending' && !(db.settings.sod && e.submittedBy === user.id)).length : 0,
      'For Approval - Purchase Requisitions': docs('pr', db.prs),
      'For Approval - Purchase Orders': docs('po', db.pos),
      'For Approval - Request for Payment': docs('rfp', db.rfps),
    }
    return { ...c, total: Object.values(c).reduce((a, b) => a + b, 0) }
  }, [db, user, can])
}
