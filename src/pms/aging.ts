// Receivables aging: how long each unpaid invoice balance has been past its due date, grouped into buckets, each with a
// collection priority and the step that lowers the risk. Same rules as the finance team's aging workbook.
import { daysBetween } from '../lib'
import { today } from './clock'
import type { Db, Invoice } from './model'
import { paidOn, sum } from './rules'

export type Priority = 'Normal' | 'Medium' | 'High' | 'Urgent'

/** The four overdue buckets. Upper limits are days past due; the last has none. */
export const BUCKETS = [
  { id: 'b1', label: '1–30 days', range: '1 to 30 days past due', upTo: 30, priority: 'Normal', action: 'Send a payment reminder.' },
  { id: 'b2', label: '31–60 days', range: '31 to 60 days past due', upTo: 60, priority: 'Medium', action: 'Call the customer and confirm the payment date.' },
  { id: 'b3', label: '61–90 days', range: '61 to 90 days past due', upTo: 90, priority: 'High', action: 'Escalate the follow-up and agree on a payment plan.' },
  { id: 'b4', label: '91+ days', range: '91 or more days past due', upTo: Infinity, priority: 'Urgent', action: 'Put recovery first and review the credit risk.' },
] as const satisfies readonly { id: string; label: string; range: string; upTo: number; priority: Priority; action: string }[]

export type BucketId = (typeof BUCKETS)[number]['id'] | 'notDue' | 'check'

export interface AgedInvoice { invoice: Invoice; projectId: string; milestone: string; balance: number; days: number; bucket: BucketId }

const balanceOf = (i: Invoice) => Math.max(i.amount - paidOn(i), 0)

/** The bucket for an open balance. Due today or later is not overdue; a missing due date needs checking. */
export function bucketOf(due: string, now = today()): { bucket: BucketId; days: number } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return { bucket: 'check', days: 0 }
  const days = Math.max(daysBetween(due, now), 0)
  if (days === 0) return { bucket: 'notDue', days }
  return { bucket: BUCKETS.find((b) => days <= b.upTo)!.id, days }
}

/** Every sent invoice with money still owed, oldest first. Drafts, cancelled and fully paid invoices are left out. */
export function agedInvoices(db: Db, now = today()): AgedInvoice[] {
  const live = new Set(db.projects.filter((p) => !p.archived).map((p) => p.id))
  return db.milestones.filter((m) => live.has(m.projectId)).flatMap((m) => m.invoices
    .filter((i) => i.stored !== 'Draft' && i.stored !== 'Cancelled' && balanceOf(i) > 0)
    .map((i) => ({ invoice: i, projectId: m.projectId, milestone: m.name, balance: balanceOf(i), ...bucketOf(i.due, now) })))
    .sort((a, b) => b.days - a.days || b.balance - a.balance)
}

/** The figures for the aging report: headline totals, one row per bucket and a check that they add up. */
export function agingReport(db: Db, now = today()) {
  const list = agedInvoices(db, now)
  const of = (id: BucketId) => list.filter((a) => a.bucket === id)
  const overdue = sum(BUCKETS.flatMap((b) => of(b.id)), (a) => a.balance)
  const rows = BUCKETS.map((b) => {
    const items = of(b.id)
    const amount = sum(items, (a) => a.balance)
    return { ...b, items, amount, count: items.length, share: overdue ? amount / overdue : 0 }
  })
  const notDue = of('notDue')
  const check = of('check')
  const total = sum(list, (a) => a.balance)
  const notDueAmount = sum(notDue, (a) => a.balance)
  return {
    asOf: now,
    total,
    overdue,
    worst: rows[rows.length - 1]!.amount,
    rows,
    notDue: { items: notDue, amount: notDueAmount, count: notDue.length },
    check,
    count: list.length,
    // The buckets and Not yet due must make up the total, with nothing left waiting on a due date.
    reconciles: Math.abs(total - (overdue + notDueAmount)) < 0.005 && check.length === 0,
  }
}

export type AgingReport = ReturnType<typeof agingReport>

/** Overdue balance by customer, largest first: who to call, and how much rides on each call. */
export function overdueByCustomer(db: Db, report: AgingReport) {
  const byProject = new Map(db.projects.map((p) => [p.id, p.customerId]))
  const map = new Map<string, { customerId: string; amount: number; count: number; worst: number }>()
  for (const r of report.rows) for (const a of r.items) {
    const id = byProject.get(a.projectId) ?? ''
    const e = map.get(id) ?? { customerId: id, amount: 0, count: 0, worst: 0 }
    e.amount += a.balance
    e.count++
    e.worst = Math.max(e.worst, a.days)
    map.set(id, e)
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount)
}

/** The bucket a number of days past due falls in, for labels. */
export const bucketById = (id: BucketId) => BUCKETS.find((b) => b.id === id)
