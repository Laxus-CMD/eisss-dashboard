// What requisitions, orders and payment requests have in common.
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
