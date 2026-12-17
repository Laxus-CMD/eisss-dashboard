// The PMS data model, rebuilt from "EISSSI PMS Projects Reverse Engineering" (section 9).
// Every record here is invented sample data. Lookup values that describe how the system
// works (phases, cost center codes, roles, permission names) follow the report.

export const TODAY = '2026-09-23'

export type Id = string
export type Classification = 'Project' | 'Services' | 'Trading' | 'Internal'
export type Priority = 'High' | 'Medium' | 'Low'
export type ProjectStatus = 'Planned' | 'In Progress' | 'Completed'
export type PaymentTerms = 'Net 30' | 'Net 60' | 'Net 90' | 'Due on Receipt'
export type LeadUnit = 'Days' | 'Weeks' | 'Months'
export type CapOp = 'CapEx' | 'OpEx'

export const CLASSIFICATIONS: Classification[] = ['Project', 'Services', 'Trading', 'Internal']
/** The work order prefix follows the class (report section 14.2). */
export const WO_PREFIX: Record<Classification, string> = { Project: 'WOP', Services: 'WOS', Trading: 'WOT', Internal: 'EIA' }
export const PRIORITIES: Priority[] = ['High', 'Medium', 'Low']
export const PROJECT_STATUSES: ProjectStatus[] = ['Planned', 'In Progress', 'Completed']
export const PAYMENT_TERMS: PaymentTerms[] = ['Net 30', 'Net 60', 'Net 90', 'Due on Receipt']
export const LEAD_UNITS: LeadUnit[] = ['Days', 'Weeks', 'Months']
export const WO_TYPES = ['EISSS', 'Customer'] as const
export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Check', 'Credit Card'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PHASES = [
  { id: 'ph1', name: 'Engineering/Planning' },
  { id: 'ph2', name: 'Site Implementation' },
  { id: 'ph3', name: 'Report' },
  { id: 'ph4', name: 'Warranty' },
  { id: 'ph5', name: 'Unit 1 Outage' },
  { id: 'ph6', name: 'Unit 2 Outage' },
]

/** Budget groups are a table, not loose text (fix for finding F11). */
export const BUDGET_GROUPS = ['Material', 'Manpower', 'Project Overhead', 'Admin Overhead'] as const
export type BudgetGroup = (typeof BUDGET_GROUPS)[number]

export interface Category { id: Id; group: BudgetGroup; name: string }
export interface WoAccount { id: Id; name: string; categoryId: Id }
export type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Expense' | 'Cost of Goods Sold' | 'Other Expense'
export const ACCOUNT_TYPE_ORDER: AccountType[] = ['Asset', 'Liability', 'Equity', 'Income', 'Expense', 'Cost of Goods Sold', 'Other Expense']
export interface Account { id: Id; code: string; name: string; type: AccountType; woAccountId: Id }
export const DEPARTMENT_GROUPS = ['Support Group', 'Technical Operations', 'Work Order', 'Sales and Marketing'] as const
export interface CostCenter { id: Id; code: string; name: string; department: (typeof DEPARTMENT_GROUPS)[number] }
export interface Customer { id: Id; name: string; email: string; phone: string; contact: string; address: string; subsidiaries: { id: Id; name: string }[] }
export interface Employee { id: Id; firstName: string; lastName: string; email: string; phone: string; position: string; isProjectManager: boolean; isProponent: boolean; userId?: Id; archived?: boolean }
export interface Vendor { id: Id; name: string; contact: string; email: string; phone: string; city: string; province: string; tin: string; vatRegistered: boolean }
export interface Item { id: Id; code: string; name: string; unit: string; unitPrice: number }

export interface BudgetLine { id: Id; categoryId: Id; accountId: Id; costCenterId: Id; capop: CapOp; amount: number }
export interface Phase { phaseId: Id; plannedStart: string; plannedEnd: string; actualStart: string; actualEnd: string }
export interface Project {
  id: Id
  woNumber: string
  woDate: string
  name: string
  description: string
  classification: Classification
  poFile: string
  contractFile: string
  poNumber: string
  poDate: string
  customerId: Id
  subsidiaryId: Id
  woType: (typeof WO_TYPES)[number]
  paymentTerms: PaymentTerms
  managerId: Id
  proponentId: Id
  procurementContact: string
  endUserContact: string
  leadTime: string
  leadUnit: LeadUnit | ''
  kickoff: string
  phases: Phase[]
  status: ProjectStatus
  priority: Priority
  budgets: BudgetLine[]
  closedOn: string
  createdAt: string
  archived?: boolean
}

export type CostStatus = 'Pending' | 'Approved' | 'Cancelled'
export interface CostLine { id: Id; date: string; reference: string; vendorId: Id; payee: string; particulars: string; gross: number; net: number; tax: number; method: PaymentMethod }
export interface CostEntry { id: Id; number: string; projectId: Id; budgetId: Id; lines: CostLine[]; status: CostStatus; submittedBy: Id; submittedAt: string; approvedBy: Id; decidedAt: string; overBudgetNote: string; cancelReason: string }

export type TaskStatus = 'Not Started' | 'In Progress' | 'Completed'
export const TASK_STATUSES: TaskStatus[] = ['Not Started', 'In Progress', 'Completed']
/** A subtask names its parent task in parentId. One level only: a subtask has no subtasks of its own. */
export interface Task { id: Id; projectId: Id; parentId?: Id; name: string; description: string; status: TaskStatus; assigneeId: Id; due: string; completedOn: string; priority: Priority }
export interface PersonalTask { id: Id; userId: Id; text: string; done: boolean }

/** One record of who did what, kept on each document. */
export interface Step { action: string; by: Id; at: string; remarks?: string }
export interface DocLine { id: Id; itemId: Id; description: string; qty: number; unitPrice: number; costCenterId: Id }

export type DocStatus = 'Draft' | 'Pending Endorsement' | 'Pending Approval' | 'Approved' | 'Returned' | 'Rejected' | 'Completed'
export interface PurchaseRequest { id: Id; number: string; projectId: Id; vendorId: Id; requested: string; required: string; priority: Priority; purpose: string; withQuotation: boolean; currency: 'PHP' | 'USD'; lines: DocLine[]; status: DocStatus; createdBy: Id; history: Step[] }
export interface PurchaseOrder { id: Id; number: string; prId: Id; projectId: Id; vendorId: Id; issued: string; delivery: string; terms: PaymentTerms; lines: DocLine[]; status: DocStatus; createdBy: Id; history: Step[] }
export interface JournalLine { account: string; debit: number; credit: number }
export interface PaymentRequest { id: Id; number: string; poId: Id; projectId: Id; payee: string; addressTo: string; requested: string; due: string; invoiceAmount: number; ewtRate: number; otherCharges: number; method: PaymentMethod; description: string; siNumber: string; status: DocStatus; createdBy: Id; history: Step[] }

export type LiqStatus = 'Draft' | 'Submitted' | 'Checked' | 'Approved' | 'Rejected'
export interface LiqLine { id: Id; date: string; payee: string; tin: string; receipt: string; vatable: boolean; gross: number; ewtRate: number; particulars: string; costCenterId: Id; accountId: Id }
export interface Liquidation { id: Id; number: string; projectId: Id; liquidatedFor: Id; advance: number; lines: LiqLine[]; status: LiqStatus; createdBy: Id; history: Step[]; rejectReason: string }

export type MilestoneStatus = 'Pending' | 'In Progress' | 'Completed'
export type InvoiceStored = 'Draft' | 'Sent' | 'Cancelled' | ''
export interface Payment { id: Id; reference: string; amount: number; date: string; method: PaymentMethod; notes: string }
export interface Invoice { id: Id; number: string; issued: string; amount: number; due: string; stored: InvoiceStored; payments: Payment[] }
export interface Milestone { id: Id; projectId: Id; name: string; description: string; amountDue: number; due: string; status: MilestoneStatus; invoices: Invoice[] }

export interface MaterialItem { id: Id; itemId: Id; requested: number; approved: number; issued: number }
export interface MaterialRequest { id: Id; number: string; projectId: Id; requestedBy: Id; status: 'Pending' | 'Approved'; remarks: string; items: MaterialItem[]; createdAt: string }
export interface Usage { id: Id; requestId: Id; itemId: Id; qty: number; remarks: string; loggedBy: Id; at: string }

export interface Role { id: Id; name: string; permissions: string[] }
export interface User { id: Id; name: string; email: string; roleId: Id; employeeId?: Id; mustChangePassword: boolean; active: boolean; lastLogin: string }
export interface Audit { id: Id; at: string; userId: Id; action: string; type: string; refId: Id; ref: string; old: Record<string, unknown> | null; new: Record<string, unknown> | null; ip: string }

export interface Settings { sod: boolean; idleMinutes: number; idleWarningSeconds: number; overThreshold: number; underThreshold: number; emailCode: boolean }

/** The permission catalog, with the duplicates and the blank row from finding F13 removed. */
export const PERMISSIONS: { group: string; items: { key: string; label: string }[] }[] = [
  { group: 'System', items: [{ key: 'super.users', label: 'Full access to everything' }, { key: 'manage.role', label: 'Manage roles' }, { key: 'audit_logs.view', label: 'View audit logs' }] },
  { group: 'Users', items: ['view', 'create', 'edit', 'delete'].map((a) => ({ key: `users.${a}`, label: `${cap(a)} users` })) },
  { group: 'Projects', items: ['view', 'create', 'edit', 'delete'].map((a) => ({ key: `projects.${a}`, label: `${cap(a)} projects` })) },
  { group: 'Budget and cost', items: [{ key: 'manage.budget', label: 'Manage budgets' }, { key: 'approve.budget', label: 'Approve budgets' }, { key: 'manage.expenses', label: 'Record cost entries' }, { key: 'approve.expense', label: 'Approve cost entries and payments' }, { key: 'review.financial', label: 'Review financials' }] },
  { group: 'Procurement', items: ['view', 'create', 'edit', 'delete', 'endorse', 'approve'].map((a) => ({ key: `procurement.${a}`, label: `${cap(a)} PRs and POs` })) },
  { group: 'Finance', items: [{ key: 'rfp.view', label: 'View payment requests' }, { key: 'rfp.create', label: 'Create payment requests' }, { key: 'liquidation.view', label: 'View liquidations' }, { key: 'liquidation.create', label: 'Create liquidations' }] },
  { group: 'Milestones', items: ['view', 'create', 'edit', 'delete'].map((a) => ({ key: `milestones.${a}`, label: `${cap(a)} milestones` })) },
  { group: 'Materials', items: ['view', 'create', 'edit', 'approve'].map((a) => ({ key: `material_requests.${a}`, label: `${cap(a)} material requests` })) },
  { group: 'HRIS', items: ['view', 'create', 'edit', 'delete'].map((a) => ({ key: `hris.${a}`, label: `${cap(a)} employee records` })) },
  { group: 'Setup and reports', items: [...['view', 'create', 'edit', 'delete'].map((a) => ({ key: `pre_data_setup.${a}`, label: `${cap(a)} master data` })), { key: 'reports.view', label: 'View reports' }] },
]
function cap(s: string) { return s[0]!.toUpperCase() + s.slice(1) }
export const PERMISSION_LABEL = Object.fromEntries(PERMISSIONS.flatMap((g) => g.items.map((i) => [i.key, i.label])))

// ---------- Helpers ----------

/** The same numbers every time, so the sample is stable across reloads. */
export function seeded(seed: number) {
  let s = seed >>> 0
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return {
    next,
    int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)),
    pick: <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
    chance: (p: number) => next() < p,
  }
}
const DAY = 86_400_000
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)

export { sampleData } from './sample'
export type Db = ReturnType<typeof import('./sample').sampleData>
