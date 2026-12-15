// What requisitions, orders and payment requests have in common.
import { BadgeCheck, FileText, PackageCheck, PenLine } from 'lucide-react'
import type { Step } from '../../../components/Steps'
import { type Db, type DocStatus, type PaymentRequest, type PurchaseOrder, type PurchaseRequest } from '../../model'
import { docTotal, rfpFigures, type DocKind } from '../../rules'
import { nameOf } from '../../store'

export type AnyDoc = PurchaseRequest | PurchaseOrder | PaymentRequest
export const META: Record<DocKind, { title: string; one: string; list: (d: Db) => AnyDoc[]; key: 'prs' | 'pos' | 'rfps'; type: string; view: string; create: string }> = {
  pr: { title: 'Purchase Requisitions', one: 'purchase requisition', list: (d) => d.prs, key: 'prs', type: 'Purchase request', view: 'procurement.view', create: 'procurement.create' },
  po: { title: 'Purchase Orders', one: 'purchase order', list: (d) => d.pos, key: 'pos', type: 'Purchase order', view: 'procurement.view', create: 'procurement.create' },
  rfp: { title: 'Request for Payment', one: 'payment request', list: (d) => d.rfps, key: 'rfps', type: 'Request for payment', view: 'rfp.view', create: 'rfp.create' },
}
export const amount = (k: DocKind, d: AnyDoc) => (k === 'rfp' ? rfpFigures(d as PaymentRequest).payable : docTotal((d as PurchaseRequest).lines))
export const party = (db: Db, k: DocKind, d: AnyDoc) => (k === 'rfp' ? (d as PaymentRequest).payee : nameOf.vendor(db, (d as PurchaseRequest).vendorId))
export const dated = (k: DocKind, d: AnyDoc) => (k === 'pr' ? (d as PurchaseRequest).requested : k === 'po' ? (d as PurchaseOrder).issued : (d as PaymentRequest).requested)
export const STATUSES: DocStatus[] = ['Draft', 'Pending Endorsement', 'Pending Approval', 'Approved', 'Completed', 'Returned', 'Rejected']

/** Where a document is on its way to approval. A returned one is back at the start; a rejected one stopped at approval. */
export function docSteps(k: DocKind, status: DocStatus): Step[] {
  const stops = [
    { key: 'draft', name: 'Prepared', icon: FileText }, { key: 'endorse', name: k === 'rfp' ? 'Verified' : 'Endorsed', icon: PenLine }, { key: 'approve', name: 'Approved', icon: BadgeCheck },
    ...(k === 'po' ? [{ key: 'complete', name: 'Completed', icon: PackageCheck }] : []),
  ]
  const at = { Draft: 0, Returned: 0, 'Pending Endorsement': 1, 'Pending Approval': 2, Rejected: 2, Approved: 3, Completed: 4 }[status]
  const stopped = status === 'Returned' || status === 'Rejected'
  return stops.map((x, i) => ({ ...x, state: i < at ? 'done' : i > at ? 'todo' : stopped ? 'late' : 'now', ...(i === at ? { note: status.toLowerCase() } : {}) }))
}
