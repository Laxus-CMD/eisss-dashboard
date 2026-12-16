// What needs someone and what falls due, gathered across modules. Pure functions, so they can be tested and later served by an API.
import { canOpen } from '../../pms/access'
import { daysBetween } from '../../lib'
import { href } from '../../nav'
import { today } from '../../pms/clock'
import { isLate, phaseName } from '../../pms/health'
import { addDays, type Db } from '../../pms/model'
import { canMove, invoiceStatus, MOVES, paidOn, rfpFigures, type DocKind } from '../../pms/rules'
import { byId, nameOf } from '../../pms/store'
import { daysInStage, inTerritory, isSlow } from '../../sales'
import type { Attention, Metrics } from './metrics'

type Can = (perm: string) => boolean
const at = (page: string, id: string) => `${href(page)}?open=${id}`
const LEVEL = { critical: 0, high: 1, normal: 2 }
const worstFirst = (a: Attention, b: Attention) => LEVEL[a.severity] - LEVEL[b.severity] || b.rank - a.rank
/** A requisition or order pending this long is held up. */
export const HELD_DAYS = 7

const DOCS: { kind: DocKind; page: string; word: string; list: (db: Db) => (Db['prs'] | Db['pos'] | Db['rfps'])[number][] }[] = [
  { kind: 'pr', page: 'Purchase Requisitions', word: 'Requisition', list: (db) => db.prs },
  { kind: 'po', page: 'Purchase Orders', word: 'Order', list: (db) => db.pos },
  { kind: 'rfp', page: 'Request for Payment', word: 'Payment request', list: (db) => db.rfps },
]

/**
 * One ranked list of what needs this person: their approvals, held up purchases, and the project, billing and task problems
 * from the metrics. Only what they can open. `sales` adds slow pursuits.
 */
export function attention(db: Db, m: Metrics, userId: string, can: Can, sales = false): Attention[] {
  const out: Attention[] = m.queue.filter((a) => canOpen(a.page, can))
  for (const d of DOCS) {
    if (!canOpen(d.page, can)) continue
    for (const doc of d.list(db)) {
      const mine = ['endorse', 'verify', 'approve'].some((a) => a in MOVES[d.kind] && canMove(d.kind, a, doc, userId, can, db.settings.sod).ok)
      const held = doc.status.startsWith('Pending') ? daysBetween(doc.history[doc.history.length - 1]?.at ?? today(), today()) : 0
      if (mine) out.push({ key: `a${doc.id}`, kind: 'approval', severity: 'high', rank: 89 + Math.min(0.9, held / 100), title: doc.number, detail: `${d.word} to approve`, page: d.page, to: at(d.page, doc.id) })
      else if (d.kind !== 'rfp' && held > HELD_DAYS) out.push({ key: `h${doc.id}`, kind: 'held', severity: 'high', rank: 70 + Math.min(9, held / 5), title: doc.number, detail: `${d.word} held ${held} days`, page: d.page, to: at(d.page, doc.id) })
    }
  }
  // Cost entries arrive in numbers, so they share one line.
  const costs = can('approve.expense') ? db.entries.filter((e) => e.status === 'Pending' && !(db.settings.sod && e.submittedBy === userId)).length : 0
  const page = 'For Approval - Cost Entries'
  if (costs && canOpen(page, can)) out.push({ key: 'costs', kind: 'approval', severity: 'high', rank: 89.95, title: `${costs} cost ${costs === 1 ? 'entry' : 'entries'}`, detail: 'To approve', page, to: href(page) })
  if (sales) for (const p of inTerritory(null).filter(isSlow)) {
    const days = daysInStage(p)
    out.push({ key: `s${p.id}`, kind: 'sales', severity: days > 90 ? 'high' : 'normal', rank: 45 + Math.min(20, days / 6), title: p.name, detail: `Pursuit slow, ${days} days`, page: 'Territories', to: `#/territories/${p.territory}/${p.id}` })
  }
  return out.sort(worstFirst)
}

/**
 * The top of the list, worst first, with room for every kind of problem: a long run of one kind (old invoices, say)
 * gives way after `each` rows, so it cannot hide the rest.
 */
export function topOf(list: Attention[], size: number, each = 2): Attention[] {
  const seen: Partial<Record<Attention['kind'], number>> = {}
  const first = list.filter((a) => (seen[a.kind] = (seen[a.kind] ?? 0) + 1) <= each)
  return [...first, ...list.filter((a) => !first.includes(a))].slice(0, size).sort(worstFirst)
}

export interface Due { key: string; date: string; kind: 'Billing' | 'Invoice' | 'Payment' | 'Task' | 'Phase'; title: string; sub: string; amount?: number; to: string }

/** Dated work from today on, in date order. Only what this person can open. */
export function commitments(db: Db, m: Metrics, can: Can, { days, tasks, phases = false }: { days: number; tasks: 'critical' | 'all'; phases?: boolean }): Due[] {
  const from = today(), until = addDays(from, days)
  const within = (d: string) => !!d && d >= from && d <= until
  const projects = byId(db.projects)
  const live = new Set(m.live.map((p) => p.id))
  const name = (id: string) => projects.get(id)?.name ?? ''
  const out: Due[] = []
  if (canOpen('Project Milestones', can)) for (const ms of db.milestones) {
    if (!live.has(ms.projectId)) continue
    const to = at('Project Milestones', ms.projectId)
    if (ms.status !== 'Completed' && within(ms.due)) out.push({ key: ms.id, date: ms.due, kind: 'Billing', title: ms.name, sub: name(ms.projectId), amount: ms.amountDue, to })
    for (const i of ms.invoices) if (within(i.due) && !['Paid', 'Cancelled', 'Draft'].includes(invoiceStatus(i))) out.push({ key: i.id, date: i.due, kind: 'Invoice', title: i.number, sub: name(ms.projectId), amount: i.amount - paidOn(i), to })
  }
  if (canOpen('Request for Payment', can)) for (const r of db.rfps) if (within(r.due) && !['Completed', 'Rejected', 'Draft'].includes(r.status)) out.push({ key: r.id, date: r.due, kind: 'Payment', title: r.number, sub: r.payee, amount: rfpFigures(r).payable, to: at('Request for Payment', r.id) })
  if (canOpen('Add/Edit Projects', can)) {
    const critical = new Set(m.rows.filter((r) => r.state === 'Critical').map((r) => r.p.id))
    for (const t of db.tasks) if (t.status !== 'Completed' && within(t.due) && (tasks === 'all' ? live : critical).has(t.projectId)) out.push({ key: t.id, date: t.due, kind: 'Task', title: t.name, sub: name(t.projectId), to: at('Add/Edit Projects', t.projectId) })
    if (phases) for (const { p } of m.rows) for (const ph of p.phases) if (!ph.actualEnd && !isLate(ph) && within(ph.plannedEnd)) out.push({ key: p.id + ph.phaseId, date: ph.plannedEnd, kind: 'Phase', title: `${phaseName(ph)} ends`, sub: p.name, to: at('Add/Edit Projects', p.id) })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (b.amount ?? 0) - (a.amount ?? 0))
}

/** Invoices sent and payments received between two dates, and for each month asked for. */
export function billing(db: Db, from: string, to: string) {
  const invoices = db.milestones.flatMap((m) => m.invoices).filter((i) => !['Draft', 'Cancelled'].includes(invoiceStatus(i)))
  const within = (d: string) => d >= from && d <= to
  return {
    billed: invoices.filter((i) => within(i.issued)).reduce((s, i) => s + i.amount, 0),
    collected: invoices.flatMap((i) => i.payments).filter((p) => within(p.date)).reduce((s, p) => s + p.amount, 0),
  }
}

export interface Activity { key: string; at: string; who: string; verb: string; what: string; ref: string; to: string }

/** The page each kind of logged record lives on. Anything not listed is only in the audit log. */
const RECORD_PAGE: [RegExp, string][] = [
  [/^milestone/i, 'Project Milestones'], [/^(project|phase)/i, 'Add/Edit Projects'], [/^task/i, 'Project Tasks'],
  [/^cost entr/i, 'Cost Entries'], [/^purchase (request|requisition)/i, 'Purchase Requisitions'], [/^purchase order/i, 'Purchase Orders'],
  [/^request for payment/i, 'Request for Payment'], [/^(liquidation|cash advance)/i, 'Cash Advances'], [/^material/i, 'Material Requests'],
]
const VERB: Record<string, string> = { create: 'added', delete: 'deleted', reset: 'reset' }

/** The latest changes, newest first, keeping only records on pages this person can open. */
export function recentActivity(db: Db, can: Can, show = 5): Activity[] {
  const out: Activity[] = []
  for (const a of [...db.audit].sort((x, y) => y.at.localeCompare(x.at))) {
    const page = RECORD_PAGE.find(([re]) => re.test(a.type))?.[1] ?? 'Audit Logs'
    if (!canOpen(page, can)) continue
    out.push({ key: a.id, at: a.at, who: nameOf.user(db, a.userId), verb: VERB[a.action] ?? 'changed', what: a.type.toLowerCase(), ref: a.ref, to: href(page) })
    if (out.length === show) break
  }
  return out
}
