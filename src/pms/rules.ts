// Business rules from the report (sections 6, 7, 11 and the rebuild blueprint in 16.2).
import type { CostEntry, Db, DocLine, DocStatus, Invoice, Liquidation, PaymentRequest, Phase, Project, Settings, User } from './model'
import { WO_PREFIX } from './model'
import { today } from './clock'

const DAY = 86_400_000
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

export const peso = (n: number, cents = false) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`
export const shortPeso = (n: number) => (Math.abs(n) >= 1_000_000 ? `₱${(n / 1_000_000).toFixed(Math.abs(n) >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M` : Math.abs(n) >= 1000 ? `₱${Math.round(n / 1000)}K` : peso(n))
export const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0)

// ----- 7.2 Timeline math -----

/** Whole days, counting both ends. Null when a date is missing or the span is not positive. */
export function durationDays(start: string, end: string) {
  if (!start || !end) return null
  const d = Math.round((ms(end) - ms(start)) / DAY) + 1
  return d > 0 ? d : null
}
export const durationText = (start: string, end: string) => { const d = durationDays(start, end); return d === null ? '--' : `${d} ${d === 1 ? 'Day' : 'Days'}` }

/** Phase status comes from actual dates only. */
export const phaseStatus = (p: Phase) => (p.actualEnd ? 'Completed' : p.actualStart ? 'In Progress' : 'Planned')

export function timelineSummary(phases: Phase[]) {
  const done = phases.filter((p) => phaseStatus(p) === 'Completed').length
  const started = phases.filter((p) => phaseStatus(p) !== 'Planned').length
  return { total: phases.length, done, started, percent: phases.length ? Math.round((done / phases.length) * 100) : 0 }
}

/** A phase whose actual work began before the previous phase's planned end. */
export const overlaps = (phases: Phase[], i: number) => i > 0 && !!phases[i]!.actualStart && phases[i]!.actualStart < phases[i - 1]!.plannedEnd

// ----- 7.1 Budget health -----

export type Health = 'Over Budget' | 'Under Budget' | 'On Track'
export function budgetHealth(budget: number, actual: number, s: Pick<Settings, 'overThreshold' | 'underThreshold'> = { overThreshold: -0.05, underThreshold: 0.1 }): Health {
  if (budget === 0) return actual > 0 ? 'Over Budget' : 'On Track'
  const room = (budget - actual) / budget
  if (room < s.overThreshold) return 'Over Budget'
  if (room > s.underThreshold) return 'Under Budget'
  return 'On Track'
}

export const entryGross = (e: CostEntry) => sum(e.lines, (l) => l.gross)
/** Approved spend per budget line. */
export function actualsByLine(db: Db) {
  const out = new Map<string, number>()
  for (const e of db.entries) if (e.status === 'Approved') out.set(e.budgetId, (out.get(e.budgetId) ?? 0) + entryGross(e))
  return out
}
export const projectBudget = (p: Project) => sum(p.budgets, (b) => b.amount)
export function projectSpend(db: Db, p: Project, actuals = actualsByLine(db)) {
  return sum(p.budgets, (b) => actuals.get(b.id) ?? 0)
}

// ----- 7.4 Invoice status -----

export type InvoiceStatus = 'Draft' | 'Sent' | 'Cancelled' | 'Unpaid' | 'Partially Paid' | 'Paid'
export const paidOn = (inv: Invoice) => sum(inv.payments, (p) => p.amount)
export function invoiceStatus(inv: Invoice): InvoiceStatus {
  if (inv.stored === 'Draft' || inv.stored === 'Cancelled') return inv.stored
  const paid = paidOn(inv)
  if (paid <= 0) return inv.stored === 'Sent' ? 'Sent' : 'Unpaid'
  return paid >= inv.amount ? 'Paid' : 'Partially Paid'
}

// ----- Finance documents -----

export const docTotal = (lines: DocLine[]) => sum(lines, (l) => l.qty * l.unitPrice)

/** What can still be requested for payment on a purchase order: its total less every request against it that is not rejected. */
export function poRoom(db: Db, poId: string, exceptRfpId?: string) {
  const po = db.pos.find((p) => p.id === poId)
  if (!po) return 0
  return Math.round((docTotal(po.lines) - sum(db.rfps.filter((r) => r.poId === poId && r.id !== exceptRfpId && r.status !== 'Rejected'), (r) => r.invoiceAmount)) * 100) / 100
}

/**
 * The next number in a series such as PR-2026, as PR-2026-0042. db.seq keeps the highest number given, so a number is
 * never reused after a delete. Numbers already in the data count too, for data saved before db.seq held this series.
 * The caller stores `n` in db.seq[key] inside the same commit.
 */
export function nextNumber(db: Db, key: string, existing: string[], width = 4) {
  const re = new RegExp(`^${key.replace(/[-]/g, '\\-')}-(\\d+)$`)
  const used = existing.reduce((m, x) => { const k = re.exec(x); return k ? Math.max(m, Number(k[1])) : m }, 0)
  const n = Math.max(db.seq[key] ?? 0, used) + 1
  return { key, n, number: `${key}-${String(n).padStart(width, '0')}` }
}

/** VAT is 12% inside the gross. Withholding is on the amount before VAT. */
export function rfpFigures(r: Pick<PaymentRequest, 'invoiceAmount' | 'ewtRate' | 'otherCharges'>) {
  const net = Math.round((r.invoiceAmount / 1.12) * 100) / 100
  const vat = Math.round((r.invoiceAmount - net) * 100) / 100
  const ewt = Math.round(net * r.ewtRate * 100) / 100
  const payable = Math.round((r.invoiceAmount - ewt + r.otherCharges) * 100) / 100
  return { net, vat, ewt, payable }
}
/** The journal the payment request generates. Debits equal credits. */
export function journal(r: PaymentRequest) {
  const f = rfpFigures(r)
  return [
    { account: 'Accounts Payable - Trade', debit: r.invoiceAmount + r.otherCharges, credit: 0 },
    { account: 'Expanded Withholding Tax Payable', debit: 0, credit: f.ewt },
    { account: 'Cash in Bank', debit: 0, credit: f.payable },
  ]
}

export function liquidationTotals(l: Liquidation) {
  let gross = 0, inputTax = 0, ewt = 0
  for (const x of l.lines) {
    gross += x.gross
    const base = x.vatable ? x.gross / 1.12 : x.gross
    if (x.vatable) inputTax += x.gross - base
    ewt += base * x.ewtRate
  }
  const r2 = (n: number) => Math.round(n * 100) / 100
  return { gross: r2(gross), inputTax: r2(inputTax), ewt: r2(ewt), balance: r2(Math.max(0, l.advance - gross)), reimburse: r2(Math.max(0, gross - l.advance)) }
}

// ----- Work order numbers (fix for finding F2) -----

/** Built on the server from the class and the period of the WO date, never typed by hand. */
export function nextWoNumber(db: Db, classification: Project['classification'], woDate: string) {
  const key = `${WO_PREFIX[classification]}-${woDate.slice(5, 7)}${woDate.slice(2, 4)}`
  return { key, number: `${key}-${String((db.seq[key] ?? 0) + 1).padStart(3, '0')}` }
}

// ----- 11.1 Workflows with segregation of duties -----

export type DocKind = 'pr' | 'po' | 'rfp'
interface Move { label: string; from: DocStatus[]; to: DocStatus; perm: string; done: string; remarks?: boolean; sod?: 'preparer' | 'endorser' }
export const MOVES: Record<DocKind, Record<string, Move>> = {
  pr: {
    submit: { label: 'Submit', from: ['Draft', 'Returned'], to: 'Pending Endorsement', perm: 'procurement.create', done: 'Submitted' },
    endorse: { label: 'Endorse', from: ['Pending Endorsement'], to: 'Pending Approval', perm: 'procurement.endorse', done: 'Endorsed', sod: 'preparer' },
    approve: { label: 'Approve', from: ['Pending Approval'], to: 'Approved', perm: 'procurement.approve', done: 'Approved', sod: 'endorser' },
    return: { label: 'Return', from: ['Pending Endorsement', 'Pending Approval'], to: 'Returned', perm: 'procurement.endorse', done: 'Returned', remarks: true },
    reject: { label: 'Reject', from: ['Pending Endorsement', 'Pending Approval'], to: 'Rejected', perm: 'procurement.approve', done: 'Rejected', remarks: true },
  },
  po: {
    submit: { label: 'Submit', from: ['Draft', 'Returned'], to: 'Pending Endorsement', perm: 'procurement.create', done: 'Submitted' },
    endorse: { label: 'Endorse', from: ['Pending Endorsement'], to: 'Pending Approval', perm: 'procurement.endorse', done: 'Endorsed', sod: 'preparer' },
    approve: { label: 'Approve', from: ['Pending Approval'], to: 'Approved', perm: 'procurement.approve', done: 'Approved', sod: 'endorser' },
    complete: { label: 'Mark complete', from: ['Approved'], to: 'Completed', perm: 'procurement.edit', done: 'Completed' },
    return: { label: 'Return', from: ['Pending Endorsement', 'Pending Approval'], to: 'Returned', perm: 'procurement.endorse', done: 'Returned', remarks: true },
    reject: { label: 'Reject', from: ['Pending Endorsement', 'Pending Approval'], to: 'Rejected', perm: 'procurement.approve', done: 'Rejected', remarks: true },
  },
  rfp: {
    submit: { label: 'Submit', from: ['Draft', 'Returned'], to: 'Pending Endorsement', perm: 'rfp.create', done: 'Submitted' },
    verify: { label: 'Verify', from: ['Pending Endorsement'], to: 'Pending Approval', perm: 'review.financial', done: 'Verified', sod: 'preparer' },
    approve: { label: 'Approve', from: ['Pending Approval'], to: 'Approved', perm: 'approve.expense', done: 'Approved', sod: 'endorser' },
    return: { label: 'Return', from: ['Pending Endorsement', 'Pending Approval'], to: 'Returned', perm: 'review.financial', done: 'Returned', remarks: true },
    reject: { label: 'Reject', from: ['Pending Endorsement', 'Pending Approval'], to: 'Rejected', perm: 'approve.expense', done: 'Rejected', remarks: true },
  },
}

/** Who prepared and who endorsed, read from the document's history. */
export function signers(history: { action: string; by: string }[]) {
  const last = (a: string[]) => [...history].reverse().find((s) => a.includes(s.action))?.by ?? ''
  // Anyone who edited the document wrote part of it, so they count as a preparer for segregation of duties.
  const editors = history.filter((s) => s.action === 'Edited').map((s) => s.by)
  return { preparer: history.find((s) => s.action === 'Created')?.by ?? '', submitter: last(['Submitted']), endorser: last(['Endorsed', 'Verified', 'Checked']), editors }
}

export const SUBMIT_WHY = 'Only the person who prepared this, or a user with full access, can submit it.'
/** A draft or a returned document is submitted by whoever prepared it, or by a user with full access. */
export function submitAllowed(history: { action: string; by: string }[], userId: string, can: (perm: string) => boolean) {
  const preparer = signers(history).preparer
  return !preparer || preparer === userId || can(FULL_ACCESS)
}

/** Whether the user may take a step now, and the reason shown when not. */
export function canMove(kind: DocKind, action: string, doc: { status: DocStatus; history: { action: string; by: string }[] }, userId: string, can: (perm: string) => boolean, sod: boolean): { ok: boolean; why?: string } {
  const m = MOVES[kind][action]!
  if (!m.from.includes(doc.status)) return { ok: false, why: `Only from ${m.from.join(' or ')}` }
  if (!can(m.perm)) return { ok: false, why: `Needs the ${m.perm} permission` }
  if (action === 'submit' && !submitAllowed(doc.history, userId, can)) return { ok: false, why: SUBMIT_WHY }
  if (sod && m.sod) {
    const s = signers(doc.history)
    const wrote = s.preparer === userId || s.submitter === userId || s.editors.includes(userId)
    if (m.sod === 'preparer' && wrote) return { ok: false, why: 'You prepared this document. Someone else must endorse it.' }
    if (m.sod === 'endorser' && s.endorser === userId) return { ok: false, why: 'You endorsed this document. Someone else must approve it.' }
    if (m.sod === 'endorser' && wrote) return { ok: false, why: 'You prepared this document. Someone else must approve it.' }
  }
  return { ok: true }
}

// ----- What a form may save -----

/** The amount typed into a box, to the centavo. Not a number when it is blank, not a number or has no end. */
export function amountOf(text: string) {
  const n = text.trim() === '' ? NaN : Number(text)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

/** Two dates a record needs, the second not before the first. Each is [field, name, value]. */
export function spanErrors(from: [string, string, string], to: [string, string, string]): Errors {
  const e: Errors = {}
  for (const [key, name, value] of [from, to]) if (!value) e[key] = `${name} is required.`
  if (from[2] && to[2] && to[2] < from[2]) e[to[0]] = `${to[1]} cannot be before the ${from[1].toLowerCase()}.`
  return e
}

// ----- Users and roles -----

export const FULL_ACCESS = 'super.users'
export const isAdminRole = (db: Db, roleId: string) => !!db.roles.find((r) => r.id === roleId)?.permissions.includes(FULL_ACCESS)
const otherActiveAdmins = (db: Db, userId: string) => db.users.filter((u) => u.id !== userId && u.active && isAdminRole(db, u.roleId)).length

/** Why the actor may not manage this user at all (edit, deactivate, delete), or '' when they may. Only an admin manages an admin. */
export function userManageBlocked(db: Db, actorIsAdmin: boolean, target: User) {
  return isAdminRole(db, target.roleId) && !actorIsAdmin ? 'Only a user with full access can change a user with full access.' : ''
}

/** Why the user cannot be given this role, or '' when they can. `target` is the saved user, undefined for a new one. */
export function roleChangeBlocked(db: Db, actor: { id: string; isAdmin: boolean }, target: User | undefined, roleId: string) {
  if (target && target.roleId === roleId) return ''
  if (target && target.id === actor.id) return 'You cannot change your own role. Ask another admin.'
  if (isAdminRole(db, roleId) && !actor.isAdmin) return 'Only a user with full access can give full access.'
  if (target && isAdminRole(db, target.roleId) && target.active && otherActiveAdmins(db, target.id) === 0) return 'This is the last active user with full access. Give someone else full access first.'
  return ''
}

/** Why the user cannot be deactivated or deleted without locking everyone out of user and role management, or ''. */
export function lastAdminBlocked(db: Db, target: User) {
  return target.active && isAdminRole(db, target.roleId) && otherActiveAdmins(db, target.id) === 0 ? 'This is the last active user with full access. Give someone else full access first.' : ''
}

/** Why the user cannot be deleted, or '' when they can. Papers and the audit log name people by id, so whoever is on one must stay. */
export function userDeleteBlocked(db: Db, id: string) {
  const signed = (d: { createdBy: string; history: { by: string }[] }) => d.createdBy === id || d.history.some((h) => h.by === id)
  const named = db.entries.some((e) => e.submittedBy === id || e.approvedBy === id) || [...db.prs, ...db.pos, ...db.rfps, ...db.liqs].some(signed) || db.liqs.some((l) => l.liquidatedFor === id)
    || db.materials.some((m) => m.requestedBy === id) || db.usages.some((u) => u.loggedBy === id) || db.audit.some((a) => a.userId === id)
  return named ? 'This person is on saved records. Deactivate the account instead, so the records keep their name.' : ''
}

/** Approved and completed documents are locked. */
export const locked = (status: DocStatus) => status === 'Approved' || status === 'Completed' || status === 'Rejected'

// ----- Project wizard validation (section 6, with the server rules from 16.2) -----

export type Errors = Record<string, string>
export interface Draft extends Omit<Project, 'id' | 'woNumber' | 'createdAt' | 'closedOn'> { id?: string; woNumber?: string }

export function validateStep(step: number, d: Draft, db: Db): Errors {
  const e: Errors = {}
  const req = (k: keyof Draft, label: string) => { if (!String(d[k] ?? '').trim()) e[k] = `${label} is required.` }
  if (step === 0) {
    req('woDate', 'Work order date')
    if (d.woDate && d.woDate > today()) e.woDate = 'Work order date cannot be in the future.'
    req('name', 'Project name')
    req('description', 'Description')
    req('classification', 'Project classification')
  }
  if (step === 1) {
    req('poNumber', 'Purchase order number')
    if (d.poDate && d.poDate > today()) e.poDate = 'Purchase order date cannot be in the future.'
    req('customerId', 'Customer')
    if (d.subsidiaryId && !db.customers.find((c) => c.id === d.customerId)?.subsidiaries.some((s) => s.id === d.subsidiaryId)) e.subsidiaryId = 'Subsidiary must belong to the chosen customer.'
    req('woType', 'Work order type')
    req('paymentTerms', 'Payment terms')
  }
  if (step === 2) {
    req('managerId', 'Project manager')
    req('proponentId', 'Proponent')
    if (d.leadTime && !/^\d+$/.test(d.leadTime)) e.leadTime = 'Lead time must be a whole number.'
    if (d.leadTime && !d.leadUnit) e.leadUnit = 'Pick a unit for the lead time.'
  }
  if (step === 3) {
    const put = (k: string, msg: string) => { if (!e[k]) e[k] = msg }
    d.phases.forEach((p, i) => {
      if (!p.plannedStart || !p.plannedEnd) put(`phase.${i}.plannedStart`, 'Planned start and end are required.')
      if (d.kickoff && p.plannedStart && p.plannedStart < d.kickoff) put(`phase.${i}.plannedStart`, 'Planned start date cannot precede project kickoff date.')
      if (p.plannedStart && p.plannedEnd && p.plannedEnd < p.plannedStart) put(`phase.${i}.plannedEnd`, 'Planned end date must be on or after planned start date.')
      if (p.actualStart && p.actualEnd && p.actualEnd < p.actualStart) put(`phase.${i}.actualEnd`, 'Actual end date must be on or after actual start date.')
      if (p.actualEnd && !p.actualStart) put(`phase.${i}.actualStart`, 'Set the actual start before the actual end.')
      if (p.actualStart > today()) put(`phase.${i}.actualStart`, 'Actual dates cannot be in the future.')
      if (p.actualEnd > today()) put(`phase.${i}.actualEnd`, 'Actual dates cannot be in the future.')
    })
    if (d.phases.length && !d.kickoff) e.kickoff = 'Project kickoff date is required when phases are set.'
    req('status', 'Project status')
    req('priority', 'Priority')
    if (d.status === 'Completed') {
      if (!d.phases.length) e.status = 'A completed project needs a timeline with an actual end date.'
      else if (d.phases.some((p) => !p.actualEnd)) e.status = 'Every phase needs an actual end date before the project is Completed.'
    }
    if (d.classification !== 'Internal' && d.status !== 'Planned' && !d.phases.length) e.phases = 'Add a baseline timeline before work starts.'
  }
  if (step === 4) {
    if (!d.budgets.length) e.budgets = 'Add at least one budget line item before saving.'
    if (d.budgets.some((b) => !(b.amount >= 0))) e.budgets = 'Amount cannot be negative.'
    if (d.id && budgetLinesRemovedInUse(db, d.id, d.budgets).length) e.budgets = 'A budget line with cost entries cannot be removed. Cancel or move its entries first.'
  }
  return e
}

export const STEP_FIELDS: string[][] = [
  ['woDate', 'name', 'description', 'classification', 'poFile', 'contractFile'],
  ['poNumber', 'poDate', 'customerId', 'subsidiaryId', 'woType', 'paymentTerms'],
  ['managerId', 'proponentId', 'leadTime', 'leadUnit'],
  ['kickoff', 'phases', 'status', 'priority'],
  ['budgets'],
]

/** Budget lines of a saved project that hold cost entries but are no longer in the draft. */
export function budgetLinesRemovedInUse(db: Db, projectId: string, budgets: { id: string }[]) {
  const kept = new Set(budgets.map((b) => b.id))
  return [...new Set(db.entries.filter((e) => e.projectId === projectId && !kept.has(e.budgetId)).map((e) => e.budgetId))]
}

/** Children that block deleting a project (blueprint 16.1). Every record that points at the project counts. */
export function projectChildren(db: Db, id: string) {
  return {
    'cost entries': db.entries.filter((e) => e.projectId === id).length,
    'purchase requests': db.prs.filter((e) => e.projectId === id).length,
    'purchase orders': db.pos.filter((e) => e.projectId === id).length,
    'payment requests': db.rfps.filter((e) => e.projectId === id).length,
    liquidations: db.liqs.filter((e) => e.projectId === id).length,
    'material requests': db.materials.filter((e) => e.projectId === id).length,
    milestones: db.milestones.filter((e) => e.projectId === id).length,
    tasks: db.tasks.filter((e) => e.projectId === id).length,
  }
}

// ----- Files -----

/** Text that starts like a formula (= + - @, tab or return) gets a leading quote, so Excel and Sheets show it instead of running it. Numbers stay numbers. */
export const csvSafe = (v: string | number) => (typeof v === 'number' ? String(v) : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v)

export function downloadCsv(name: string, header: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => { const s = csvSafe(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const text = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
