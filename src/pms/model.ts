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
export interface Task { id: Id; projectId: Id; name: string; description: string; status: TaskStatus; assigneeId: Id; due: string; completedOn: string; priority: Priority }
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
  { group: 'Setup and reports', items: [...['view', 'create', 'edit', 'delete'].map((a) => ({ key: `pre_data_setup.${a}`, label: `${cap(a)} master data` })), { key: 'reports.view', label: 'View reports' }] },
]
function cap(s: string) { return s[0]!.toUpperCase() + s.slice(1) }
export const PERMISSION_LABEL = Object.fromEntries(PERMISSIONS.flatMap((g) => g.items.map((i) => [i.key, i.label])))

// ---------- Sample data ----------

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
const round = (n: number, step = 1000) => Math.round(n / step) * step

export function sampleData() {
  const r = seeded(20260923)
  let n = 0
  const id = (p: string) => `${p}${(++n).toString(36)}`

  const categories: Category[] = ([
    ['Material', 'Electrical Materials'], ['Material', 'Mechanical Materials'], ['Material', 'Instrumentation Parts'], ['Material', 'Consumables'],
    ['Manpower', 'Direct Labor'], ['Manpower', 'Subcontract Labor'], ['Manpower', 'Overtime'], ['Manpower', 'Per Diem'],
    ['Project Overhead', 'Accommodation'], ['Project Overhead', 'Transportation'], ['Project Overhead', 'Project Insurance and Bonds'], ['Project Overhead', 'Consultancy'], ['Project Overhead', 'Tools and Equipment Rental'],
    ['Admin Overhead', 'Office Supplies'], ['Admin Overhead', 'Communication'], ['Admin Overhead', 'Permits and Fees'],
  ] as [BudgetGroup, string][]).map(([group, name]) => ({ id: id('cat'), group, name }))

  const woAccounts: WoAccount[] = categories.map((c) => ({ id: id('woa'), name: c.name, categoryId: c.id }))
  const accounts: Account[] = []
  let code = 5100
  for (const w of woAccounts) {
    const cat = categories.find((c) => c.id === w.categoryId)!
    const base = cat.group === 'Material' ? 'Cost of Goods Sold' : cat.group === 'Admin Overhead' ? 'Other Expense' : 'Expense'
    accounts.push({ id: id('coa'), code: String(code), name: `${cat.name}`, type: base, woAccountId: w.id })
    accounts.push({ id: id('coa'), code: String(code + 5), name: `${cat.name} - Project Site`, type: base, woAccountId: w.id })
    if (cat.name === 'Tools and Equipment Rental') accounts.push({ id: id('coa'), code: '1520', name: 'Tools and Equipment', type: 'Asset', woAccountId: w.id })
    code += 10
  }
  accounts.push({ id: id('coa'), code: '4100', name: 'Service Revenue', type: 'Income', woAccountId: woAccounts[0]!.id })

  const costCenters: CostCenter[] = ([
    ['A&C', 'Accounting and Controls', 'Support Group'], ['ENG\'NG', 'Engineering', 'Technical Operations'], ['FIN', 'Finance', 'Support Group'], ['FOREIGN', 'Foreign Projects', 'Work Order'],
    ['HR', 'Human Resources', 'Support Group'], ['INTE', 'Integration', 'Technical Operations'], ['IT', 'Information Technology', 'Support Group'], ['LOGI', 'Logistics', 'Support Group'],
    ['MIND', 'Mindanao Operations', 'Work Order'], ['NORTH', 'North Luzon Operations', 'Work Order'], ['OPR', 'Operations', 'Technical Operations'], ['PROC', 'Procurement', 'Support Group'],
    ['PROJ', 'Project Management', 'Technical Operations'], ['SAFE', 'Safety', 'Technical Operations'], ['SERV', 'Field Services', 'Technical Operations'], ['SM', 'Sales and Marketing', 'Sales and Marketing'],
    ['SOUTH', 'South Luzon Operations', 'Work Order'], ['TECH', 'Technical Support', 'Technical Operations'], ['TRAD', 'Trading', 'Sales and Marketing'], ['VISA', 'Visayas Operations', 'Work Order'],
  ] as [string, string, CostCenter['department']][]).map(([c, name, department]) => ({ id: id('cc'), code: c, name, department }))

  const customers: Customer[] = ([
    ['Kalayaan Cement Works', 'Batangas', ['Plant 1', 'Plant 2']], ['Bagwis Power Generation', 'Pangasinan', ['Unit A Station', 'Unit B Station']], ['Sikat Steel Mills', 'Bulacan', []],
    ['Tala Agro Processing', 'Iloilo', ['Mill North']], ['Hilaga Water District', 'Ilocos Norte', []], ['Bantay Grid Services', 'Cebu', ['Talisay Yard', 'Danao Yard']],
    ['Ligaya Packaging', 'Laguna', []], ['Dagat Port Holdings', 'Davao del Sur', ['Pier 3']], ['Bituin Chemical Corp.', 'Cavite', []], ['Sinag Solar Farms', 'Negros Occidental', ['Array 2']],
  ] as [string, string, string[]][]).map(([name, place, subs]) => ({
    id: id('cus'), name, email: `purchasing@${name.toLowerCase().split(' ')[0]}.example`, phone: `(02) 8${r.int(100, 999)} ${r.int(1000, 9999)}`,
    contact: '', address: `${place}, Philippines`, subsidiaries: subs.map((s) => ({ id: id('sub'), name: `${name.split(' ')[0]} ${s}` })),
  }))

  const people: [string, string, string, boolean, boolean][] = [
    ['Marco', 'Dizon', 'Project Manager', true, true], ['Liza', 'Ocampo', 'Project Manager', true, true], ['Ramon', 'Villareal', 'Senior Project Manager', true, true],
    ['Anna', 'Peralta', 'Project Engineer', false, true], ['Jerome', 'Castillo', 'Project Engineer', false, true], ['Celine', 'Manalo', 'Sales Engineer', false, true],
    ['Paolo', 'Rivera', 'Sr. Engineer', false, true], ['Grace', 'Domingo', 'Procurement Officer', false, false], ['Nestor', 'Aquino', 'Finance Supervisor', false, false],
    ['Joy', 'Salvador', 'Accountant', false, false], ['Arvin', 'Mendoza', 'Site Supervisor', false, true], ['Bea', 'Navarro', 'Planner', false, false],
    ['Carlo', 'Bautista', 'Technician', false, false], ['Diane', 'Reyes', 'Technician', false, false], ['Emil', 'Torres', 'Safety Officer', false, false],
    ['Faye', 'Gutierrez', 'Document Controller', false, false], ['Gilbert', 'Lopez', 'Operations Head', true, true], ['Hazel', 'Ramos', 'Sales Manager', false, true],
  ]
  const employees: Employee[] = people.map(([firstName, lastName, position, isProjectManager, isProponent]) => ({
    id: id('emp'), firstName, lastName, position, isProjectManager, isProponent,
    email: `${firstName}.${lastName}@eisss.example`.toLowerCase(), phone: `0917 ${r.int(100, 999)} ${r.int(1000, 9999)}`,
  }))
  for (const c of customers) c.contact = `${r.pick(['Engr.', 'Ms.', 'Mr.'])} ${r.pick(['Santos', 'Lim', 'Cruz', 'Garcia', 'Tan', 'Uy', 'Flores'])}`

  const vendors: Vendor[] = ['Pilar Electrical Supply', 'Tibay Steel Trading', 'Kidlat Cable Corp.', 'Agos Hydraulics', 'Liyab Welding Services', 'Sigla Safety Gear', 'Daloy Pipes and Fittings', 'Ugnay Instruments', 'Bilis Logistics', 'Haligi Scaffolding', 'Kislap Lighting', 'Matibay Hardware']
    .map((name, i) => ({ id: id('ven'), name, contact: r.pick(['Sales desk', 'Accounts', 'Branch manager']), email: `sales@${name.toLowerCase().split(' ')[0]}.example`, phone: `(02) 8${r.int(100, 999)} ${r.int(1000, 9999)}`, city: r.pick(['Pasig', 'Valenzuela', 'Cebu City', 'Davao City', 'Calamba', 'Makati']), province: r.pick(['Metro Manila', 'Cebu', 'Davao del Sur', 'Laguna']), tin: `${100 + i * 37}-${r.int(100, 999)}-${r.int(100, 999)}-000`, vatRegistered: i % 4 !== 3 }))

  const items: Item[] = ([
    ['ITM-001', 'Cable tray, 300 mm, galvanized', 'length', 2850], ['ITM-002', 'Power cable, 3C x 50 mm²', 'meter', 1260], ['ITM-003', 'Pressure transmitter', 'piece', 48500],
    ['ITM-004', 'Anchor bolt set, M16', 'set', 340], ['ITM-005', 'Welding rod, E7018', 'kilo', 210], ['ITM-006', 'Safety harness', 'piece', 6400],
    ['ITM-007', 'Gate valve, 4 in', 'piece', 18900], ['ITM-008', 'Junction box, IP66', 'piece', 4200],
  ] as [string, string, string, number][]).map(([c, name, unit, unitPrice]) => ({ id: id('itm'), code: c, name, unit, unitPrice }))

  // Roles and what each may do (report section 12, cleaned up).
  const roles: Role[] = ([
    ['System Administrator', ['super.users']],
    ['Project Manager', ['projects.view', 'projects.create', 'projects.edit', 'projects.delete', 'manage.expenses', 'milestones.view', 'material_requests.view', 'material_requests.create', 'procurement.view', 'procurement.create', 'reports.view']],
    ['Project Coordinator', ['projects.view', 'milestones.view', 'material_requests.view', 'procurement.view']],
    ['Sales and Marketing- L2', ['projects.view', 'projects.create', 'projects.edit', 'pre_data_setup.view', 'pre_data_setup.create', 'pre_data_setup.edit', 'milestones.view', 'milestones.create', 'milestones.edit']],
    ['Sales and Marketing- Approver', ['projects.view', 'approve.budget', 'manage.budget', 'approve.expense', 'manage.expenses', 'review.financial', 'reports.view']],
    ['Finance', ['projects.view', 'pre_data_setup.view', 'pre_data_setup.create', 'pre_data_setup.edit', 'pre_data_setup.delete', 'review.financial', 'manage.expenses', 'rfp.view', 'rfp.create', 'liquidation.view', 'liquidation.create', 'milestones.view', 'reports.view']],
    ['Supervisor', ['projects.view', 'pre_data_setup.view', 'pre_data_setup.create', 'pre_data_setup.edit', 'manage.expenses', 'material_requests.view', 'material_requests.approve']],
    ['Sr. Engineer', ['projects.view', 'manage.expenses', 'pre_data_setup.view', 'pre_data_setup.edit']],
    ['Executive- Approver', ['projects.view', 'review.financial', 'approve.expense', 'approve.budget', 'manage.budget', 'manage.expenses', 'procurement.approve', 'procurement.endorse', 'procurement.view', 'milestones.view', 'reports.view']],
    ['Executive- View', ['reports.view', 'projects.view']],
    ['Procurement', ['procurement.view', 'procurement.create', 'procurement.edit', 'procurement.delete', 'procurement.endorse', 'pre_data_setup.view', 'pre_data_setup.create', 'pre_data_setup.edit', 'pre_data_setup.delete']],
    ['Supervisor- Edit', []],
    ['Operation - Entry', []],
  ] as [string, string[]][]).map(([name, permissions]) => ({ id: id('role'), name, permissions }))
  const role = (name: string) => roles.find((x) => x.name === name)!.id
  const emp = (first: string) => employees.find((e) => e.firstName === first)!
  const users: User[] = ([
    ['Admin Account', 'System Administrator', ''], ['Marco Dizon', 'Project Manager', 'Marco'], ['Liza Ocampo', 'Project Manager', 'Liza'], ['Ramon Villareal', 'Project Manager', 'Ramon'],
    ['Anna Peralta', 'Project Coordinator', 'Anna'], ['Celine Manalo', 'Sales and Marketing- L2', 'Celine'], ['Hazel Ramos', 'Sales and Marketing- Approver', 'Hazel'],
    ['Nestor Aquino', 'Finance', 'Nestor'], ['Joy Salvador', 'Finance', 'Joy'], ['Arvin Mendoza', 'Supervisor', 'Arvin'], ['Paolo Rivera', 'Sr. Engineer', 'Paolo'],
    ['Gilbert Lopez', 'Executive- Approver', 'Gilbert'], ['Grace Domingo', 'Procurement', 'Grace'], ['Bea Navarro', 'Executive- View', 'Bea'],
  ] as [string, string, string][]).map(([name, roleName, first], i) => {
    const e = first ? emp(first) : undefined
    const u: User = { id: id('usr'), name, email: e?.email ?? 'admin@eisss.example', roleId: role(roleName), employeeId: e?.id, mustChangePassword: i === 13, active: true, lastLogin: addDays(TODAY, -r.int(0, 20)) }
    if (e) e.userId = u.id
    return u
  })
  const userOf = (first: string) => users.find((u) => u.name.startsWith(first))!.id

  // Projects.
  const NAMES = ['Substation Protection Upgrade', 'Boiler Feed Pump Overhaul', 'DCS Migration', 'Cooling Tower Retrofit', 'Motor Control Center Replacement', 'Kiln Burner Instrumentation', 'Conveyor Drive Upgrade',
    'Water Treatment Automation', 'Transformer Testing', 'Cable Tray Rerouting', 'Fire Alarm Integration', 'Turbine Outage Support', 'Compressor Skid Supply', 'Lighting Retrofit', 'Plant Network Refresh',
    'Valve Package Supply', 'Generator Excitation Service', 'Packing Line Controls', 'Switchgear Maintenance', 'Solar Inverter Commissioning', 'Hydraulic Press Repair', 'Earthing System Survey',
    'Crane Electrical Refit', 'SCADA Historian Setup', 'Pump Station Telemetry', 'Port Crane Spares Supply', 'Annual Preventive Maintenance', 'Feeder Relay Coordination', 'Steam Line Insulation',
    'Silo Level Sensors', 'Office Fit-out Electrical', 'Internal ERP Rollout', 'Emergency Diesel Overhaul', 'Bag Filter Controls', 'Grid Tie Study', 'Safety Shower Installation']
  const managers = employees.filter((e) => e.isProjectManager)
  const proponents = employees.filter((e) => e.isProponent)
  const seq: Record<string, number> = {}
  const projects: Project[] = NAMES.map((name, i) => {
    const classification: Classification = name.startsWith('Internal') || name.startsWith('Office') ? 'Internal' : r.pick(['Services', 'Services', 'Services', 'Trading', 'Project'] as Classification[])
    const woDate = addDays(TODAY, -Math.round((NAMES.length - i) * 9.5 + r.int(0, 6)))
    const period = woDate.slice(5, 7) + woDate.slice(2, 4)
    const key = `${WO_PREFIX[classification]}-${period}`
    seq[key] = (seq[key] ?? 0) + 1
    const customer = r.pick(customers)
    const age = Date.parse(TODAY) - Date.parse(woDate)
    const status: ProjectStatus = age > 200 * DAY ? (r.chance(0.85) ? 'Completed' : 'In Progress') : age > 45 * DAY ? (r.chance(0.8) ? 'In Progress' : 'Completed') : r.chance(0.6) ? 'Planned' : 'In Progress'
    const kickoff = addDays(woDate, r.int(5, 20))
    const phases: Phase[] = []
    let cursor = kickoff
    const phaseIds = classification === 'Trading' ? ['ph1', 'ph2'] : r.chance(0.25) ? ['ph1', 'ph5', 'ph2', 'ph3', 'ph4'] : ['ph1', 'ph2', 'ph3', 'ph4']
    for (const phaseId of phaseIds) {
      const len = phaseId === 'ph4' ? 90 : phaseId === 'ph3' ? r.int(5, 12) : r.int(18, 55)
      const plannedStart = cursor, plannedEnd = addDays(cursor, len - 1)
      const slip = r.int(-2, 9)
      const actualStart = plannedStart <= TODAY && status !== 'Planned' ? addDays(plannedStart, Math.max(0, slip - 3)) : ''
      const actualEndRaw = addDays(plannedEnd, slip)
      const actualEnd = actualStart && (status === 'Completed' || actualEndRaw < TODAY) && actualEndRaw <= TODAY ? actualEndRaw : ''
      phases.push({ phaseId, plannedStart, plannedEnd, actualStart, actualEnd })
      cursor = addDays(plannedEnd, r.int(1, 4))
    }
    // Work still in progress always has a phase left open.
    if (status === 'In Progress' && phases.length && phases.every((ph) => ph.actualEnd)) phases[phases.length - 1]!.actualEnd = ''
    if (status === 'Completed') for (const ph of phases) { if (!ph.actualStart) ph.actualStart = ph.plannedStart; if (!ph.actualEnd) ph.actualEnd = ph.plannedEnd > TODAY ? TODAY : ph.plannedEnd }
    const size = classification === 'Trading' ? r.int(4, 14) : classification === 'Project' ? r.int(18, 60) : r.int(3, 22)
    const budgets: BudgetLine[] = []
    const used = new Set<string>()
    for (let k = 0; k < r.int(3, 7); k++) {
      const cat = r.pick(categories)
      const acc = accounts.filter((a) => woAccounts.find((w) => w.id === a.woAccountId)!.categoryId === cat.id)
      const line = { id: id('bud'), categoryId: cat.id, accountId: r.pick(acc).id, costCenterId: r.pick(costCenters.filter((c) => c.department !== 'Sales and Marketing')).id, capop: (cat.name.startsWith('Tools') && r.chance(0.6) ? 'CapEx' : 'OpEx') as CapOp, amount: round(size * 1_000_000 * (0.08 + r.next() * 0.3)) }
      const k2 = `${line.categoryId}|${line.accountId}|${line.costCenterId}|${line.capop}`
      if (!used.has(k2)) { used.add(k2); budgets.push(line) }
    }
    const lastEnd = phases[phases.length - 1]?.actualEnd ?? ''
    const hasTimeline = classification !== 'Internal' || r.chance(0.5)
    return {
      id: id('prj'), woNumber: `${key}-${String(seq[key]).padStart(3, '0')}`, woDate, name, classification,
      description: `${name} for ${customer.name}. Scope, schedule and budget as agreed in the customer PO.`,
      poFile: r.chance(0.3) ? `PO-${customer.name.split(' ')[0]}-${i + 1}.pdf` : '', contractFile: r.chance(0.2) ? `Contract-${i + 1}.pdf` : '',
      poNumber: classification === 'Internal' ? 'INTERNAL' : `${customer.name.slice(0, 3).toUpperCase()}-PO-${r.int(10000, 99999)}`, poDate: addDays(woDate, -r.int(1, 12)),
      customerId: customer.id, subsidiaryId: customer.subsidiaries.length && r.chance(0.5) ? r.pick(customer.subsidiaries).id : '',
      woType: 'EISSS', paymentTerms: r.pick(['Net 30', 'Net 30', 'Net 30', 'Net 60', 'Net 90', 'Due on Receipt'] as PaymentTerms[]),
      managerId: r.pick(managers).id, proponentId: r.pick(proponents).id, procurementContact: customer.contact, endUserContact: `${r.pick(['Engr.', 'Mr.', 'Ms.'])} ${r.pick(['Velasco', 'Pascual', 'Soriano', 'Valdez', 'Dela Cruz'])}`,
      leadTime: String(r.int(2, 16)), leadUnit: r.pick(['Weeks', 'Weeks', 'Weeks', 'Months', 'Days'] as LeadUnit[]),
      kickoff: hasTimeline ? kickoff : '', phases: hasTimeline ? phases : [], status, priority: r.pick(['Medium', 'Medium', 'Medium', 'High', 'Low'] as Priority[]),
      budgets, closedOn: status === 'Completed' ? lastEnd || addDays(woDate, 120) : '', createdAt: woDate,
    }
  })
  // Completed work always has an actual end date (fix for finding F1).
  for (const p of projects) if (p.status === 'Completed' && p.phases.length) p.closedOn = p.phases.reduce((m, ph) => (ph.actualEnd > m ? ph.actualEnd : m), '')

  // Cost entries.
  const entries: CostEntry[] = []
  const submitters = ['Marco', 'Liza', 'Ramon', 'Arvin', 'Paolo', 'Nestor'].map(userOf)
  const approvers = ['Hazel', 'Gilbert'].map(userOf)
  let ce = 1
  for (const p of projects) {
    if (p.status === 'Planned') continue
    // About one project in six runs over its budget.
    const overrun = r.chance(0.17)
    const progress = overrun ? 1.12 + r.next() * 0.2 : p.status === 'Completed' ? 0.75 + r.next() * 0.3 : 0.2 + r.next() * 0.6
    for (const b of p.budgets) {
      let left = b.amount * progress * (overrun ? 0.95 + r.next() * 0.15 : 0.7 + r.next() * 0.45)
      while (left > 2000) {
        const take = Math.min(left, round(b.amount * (0.15 + r.next() * 0.35), 100))
        left -= take
        const date = addDays(p.woDate, r.int(10, Math.max(12, Math.min(260, (Date.parse(TODAY) - Date.parse(p.woDate)) / DAY - 2))))
        const nLines = r.int(1, 4)
        const lines: CostLine[] = Array.from({ length: nLines }, (_, k) => {
          const gross = round(take / nLines, 1)
          const v = r.pick(vendors)
          const vat = v.vatRegistered
          return { id: id('cl'), date: addDays(date, -k), reference: `OR-${r.int(10000, 99999)}`, vendorId: v.id, payee: v.name, particulars: `${categories.find((c) => c.id === b.categoryId)!.name} for ${p.name.toLowerCase()}`, gross, net: vat ? Math.round((gross / 1.12) * 100) / 100 : gross, tax: vat ? Math.round((gross - gross / 1.12) * 100) / 100 : 0, method: r.chance(0.8) ? 'Cash' : r.pick(['Bank Transfer', 'Check', 'Credit Card'] as PaymentMethod[]) }
        })
        const pending = date > addDays(TODAY, -14) && r.chance(0.7)
        const cancelled = !pending && r.chance(0.03)
        const by = r.pick(submitters)
        entries.push({
          id: id('ce'), number: `CE-${String(ce++).padStart(4, '0')}`, projectId: p.id, budgetId: b.id, lines, status: pending ? 'Pending' : cancelled ? 'Cancelled' : 'Approved',
          submittedBy: by, submittedAt: date, approvedBy: pending ? '' : r.pick(approvers), decidedAt: pending ? '' : addDays(date, r.int(1, 5)), overBudgetNote: '', cancelReason: cancelled ? 'Duplicate of an earlier entry.' : '',
        })
      }
    }
  }
  // A few fresh entries waiting for approval.
  for (const p of projects.filter((x) => x.status === 'In Progress').slice(0, 6)) {
    const b = p.budgets[0]!
    const v = r.pick(vendors)
    const gross = round(b.amount * 0.06, 10)
    entries.push({ id: id('ce'), number: `CE-${String(ce++).padStart(4, '0')}`, projectId: p.id, budgetId: b.id, status: 'Pending', submittedBy: r.pick(submitters), submittedAt: addDays(TODAY, -r.int(0, 6)), approvedBy: '', decidedAt: '', overBudgetNote: '', cancelReason: '',
      lines: [{ id: id('cl'), date: addDays(TODAY, -r.int(1, 8)), reference: `SI-${r.int(1000, 9999)}`, vendorId: v.id, payee: v.name, particulars: 'Site materials', gross, net: Math.round((gross / 1.12) * 100) / 100, tax: Math.round((gross - gross / 1.12) * 100) / 100, method: 'Bank Transfer' }] })
  }

  // Tasks.
  const TASKS = ['Site survey', 'Prepare method statement', 'Submit safety plan', 'Order long lead items', 'Mobilize crew', 'Install cable trays', 'Terminate cables', 'Loop check', 'Pre-commissioning tests', 'Customer witness test', 'As-built drawings', 'Turnover documents']
  const tasks: Task[] = []
  for (const p of projects) {
    if (p.classification === 'Internal' && r.chance(0.5)) continue
    const count = r.int(3, 7)
    for (let k = 0; k < count; k++) {
      const due = addDays(p.kickoff || p.woDate, 7 + k * r.int(6, 14))
      const status: TaskStatus = p.status === 'Completed' ? 'Completed' : p.status === 'Planned' ? 'Not Started' : due < addDays(TODAY, -10) ? (r.chance(0.8) ? 'Completed' : 'In Progress') : due < addDays(TODAY, 10) ? r.pick(['In Progress', 'Not Started', 'Completed'] as TaskStatus[]) : 'Not Started'
      tasks.push({ id: id('tsk'), projectId: p.id, name: TASKS[Math.min(k * 2 + r.int(0, 1), TASKS.length - 1)]!, description: '', status, assigneeId: r.pick(employees).id, due, completedOn: status === 'Completed' ? addDays(due, r.int(-3, 4)) : '', priority: r.pick(['Medium', 'Medium', 'High', 'Low'] as Priority[]) })
    }
  }
  // The signed-in sample user always has work on My Tasks.
  const me = emp('Marco')
  const mine = projects.filter((p) => p.status === 'In Progress').slice(0, 3)
  ;[['Confirm delivery date with vendor', -2, 'In Progress'], ['Review cost entries for September', 1, 'Not Started'], ['Update phase dates', 0, 'Not Started'], ['Send progress report to customer', 4, 'Not Started'], ['Close out punch list', -6, 'Completed']].forEach(([name, d, status], k) => {
    tasks.push({ id: id('tsk'), projectId: mine[k % mine.length]!.id, name: name as string, description: '', status: status as TaskStatus, assigneeId: me.id, due: addDays(TODAY, d as number), completedOn: status === 'Completed' ? addDays(TODAY, -5) : '', priority: k === 0 ? 'High' : 'Medium' })
  })
  const personal: PersonalTask[] = [{ id: id('pt'), userId: userOf('Marco'), text: 'Call the site about scaffolding', done: false }, { id: id('pt'), userId: userOf('Marco'), text: 'Renew safety training', done: true }]

  // Procurement and finance documents.
  const active = projects.filter((p) => p.status !== 'Completed' && p.classification !== 'Internal')
  const lines = (k: number): DocLine[] => Array.from({ length: k }, () => { const it = r.pick(items); return { id: id('dl'), itemId: it.id, description: it.name, qty: r.int(2, 40), unitPrice: it.unitPrice, costCenterId: r.pick(costCenters).id } })
  const step = (action: string, by: string, at: string, remarks?: string): Step => ({ action, by, at, ...(remarks ? { remarks } : {}) })
  const pm = userOf('Marco'), grace = userOf('Grace'), gilbert = userOf('Gilbert'), hazel = userOf('Hazel'), nestor = userOf('Nestor'), joy = userOf('Joy')
  const prPlan: [DocStatus, Step[]][] = [
    ['Approved', [step('Created', pm, addDays(TODAY, -40)), step('Submitted', pm, addDays(TODAY, -40)), step('Endorsed', grace, addDays(TODAY, -38)), step('Approved', gilbert, addDays(TODAY, -36))]],
    ['Approved', [step('Created', userOf('Liza'), addDays(TODAY, -30)), step('Submitted', userOf('Liza'), addDays(TODAY, -30)), step('Endorsed', grace, addDays(TODAY, -29)), step('Approved', gilbert, addDays(TODAY, -27))]],
    ['Approved', [step('Created', pm, addDays(TODAY, -22)), step('Submitted', pm, addDays(TODAY, -22)), step('Endorsed', grace, addDays(TODAY, -21)), step('Approved', gilbert, addDays(TODAY, -20))]],
    ['Pending Approval', [step('Created', userOf('Ramon'), addDays(TODAY, -6)), step('Submitted', userOf('Ramon'), addDays(TODAY, -6)), step('Endorsed', grace, addDays(TODAY, -4))]],
    ['Pending Endorsement', [step('Created', pm, addDays(TODAY, -3)), step('Submitted', pm, addDays(TODAY, -3))]],
    ['Pending Endorsement', [step('Created', grace, addDays(TODAY, -2)), step('Submitted', grace, addDays(TODAY, -2))]],
    ['Returned', [step('Created', userOf('Liza'), addDays(TODAY, -9)), step('Submitted', userOf('Liza'), addDays(TODAY, -9)), step('Returned', grace, addDays(TODAY, -8), 'Please attach the vendor quotation.')]],
    ['Draft', [step('Created', pm, addDays(TODAY, -1))]],
  ]
  const prs: PurchaseRequest[] = prPlan.map(([status, history], k) => {
    const p = active[k % active.length]!
    return { id: id('pr'), number: `PR-2026-${String(41 + k).padStart(4, '0')}`, projectId: p.id, vendorId: r.pick(vendors).id, requested: history[0]!.at, required: addDays(history[0]!.at, r.int(10, 30)), priority: r.pick(PRIORITIES), purpose: `Materials for ${p.name.toLowerCase()}`, withQuotation: k !== 6, currency: 'PHP', lines: lines(r.int(1, 4)), status, createdBy: history[0]!.by, history }
  })
  const poPlan: [DocStatus, Step[]][] = [
    ['Completed', [step('Created', grace, addDays(TODAY, -35)), step('Submitted', grace, addDays(TODAY, -35)), step('Endorsed', pm, addDays(TODAY, -34)), step('Approved', gilbert, addDays(TODAY, -33)), step('Completed', grace, addDays(TODAY, -12))]],
    ['Approved', [step('Created', grace, addDays(TODAY, -26)), step('Submitted', grace, addDays(TODAY, -26)), step('Endorsed', userOf('Liza'), addDays(TODAY, -25)), step('Approved', gilbert, addDays(TODAY, -24))]],
    ['Pending Endorsement', [step('Created', grace, addDays(TODAY, -18)), step('Submitted', grace, addDays(TODAY, -18))]],
  ]
  const pos: PurchaseOrder[] = poPlan.map(([status, history], k) => {
    const pr = prs[k]!
    return { id: id('po'), number: `PO-2026-${String(17 + k).padStart(4, '0')}`, prId: pr.id, projectId: pr.projectId, vendorId: pr.vendorId, issued: history[0]!.at, delivery: addDays(history[0]!.at, 21), terms: 'Net 30', lines: pr.lines.map((l) => ({ ...l, id: id('dl') })), status, createdBy: grace, history }
  })
  const docTotal = (ls: DocLine[]) => ls.reduce((s, l) => s + l.qty * l.unitPrice, 0)
  const rfps: PaymentRequest[] = [
    { status: 'Approved' as DocStatus, po: pos[0]!, history: [step('Created', joy, addDays(TODAY, -11)), step('Submitted', joy, addDays(TODAY, -11)), step('Verified', nestor, addDays(TODAY, -10)), step('Approved', hazel, addDays(TODAY, -9))] },
    { status: 'Pending Endorsement' as DocStatus, po: pos[1]!, history: [step('Created', joy, addDays(TODAY, -2)), step('Submitted', joy, addDays(TODAY, -2))] },
    { status: 'Draft' as DocStatus, po: undefined, history: [step('Created', nestor, addDays(TODAY, -1))] },
  ].map((x, k) => {
    const v = x.po ? vendors.find((v2) => v2.id === x.po!.vendorId)! : r.pick(vendors)
    return { id: id('rfp'), number: `RFP-2026-${String(8 + k).padStart(4, '0')}`, poId: x.po?.id ?? '', projectId: x.po?.projectId ?? active[3]!.id, payee: v.name, addressTo: 'Finance Department', requested: x.history[0]!.at, due: addDays(x.history[0]!.at, 15), invoiceAmount: x.po ? docTotal(x.po.lines) : 86_500, ewtRate: 0.02, otherCharges: 0, method: 'Bank Transfer' as PaymentMethod, description: x.po ? `Payment for ${x.po.number}` : 'Crane rental, two days', siNumber: `SI-${r.int(10000, 99999)}`, status: x.status, createdBy: x.history[0]!.by, history: x.history }
  })
  const liqLines = (k: number, p: Project): LiqLine[] => Array.from({ length: k }, () => { const v = r.pick(vendors); const b = r.pick(p.budgets); return { id: id('ll'), date: addDays(TODAY, -r.int(3, 20)), payee: v.name, tin: v.tin, receipt: `OR ${r.int(1000, 9999)}`, vatable: v.vatRegistered, gross: round(r.int(800, 18000), 10), ewtRate: r.chance(0.3) ? 0.01 : 0, particulars: r.pick(['Fuel', 'Meals for site crew', 'Hardware', 'Toll and parking', 'Lodging']), costCenterId: b.costCenterId, accountId: b.accountId } })
  const liqs: Liquidation[] = [
    { status: 'Approved' as LiqStatus, history: [step('Created', userOf('Arvin'), addDays(TODAY, -25)), step('Submitted', userOf('Arvin'), addDays(TODAY, -24)), step('Checked', joy, addDays(TODAY, -22)), step('Approved', hazel, addDays(TODAY, -21))] },
    { status: 'Submitted' as LiqStatus, history: [step('Created', userOf('Paolo'), addDays(TODAY, -5)), step('Submitted', userOf('Paolo'), addDays(TODAY, -4))] },
    { status: 'Draft' as LiqStatus, history: [step('Created', userOf('Arvin'), addDays(TODAY, -1))] },
  ].map((x, k) => { const p = active[k + 1]!; return { id: id('liq'), number: `LIQ-2026-${String(3 + k).padStart(4, '0')}`, projectId: p.id, liquidatedFor: x.history[0]!.by, advance: [40_000, 25_000, 15_000][k]!, lines: liqLines(r.int(3, 6), p), status: x.status, createdBy: x.history[0]!.by, history: x.history, rejectReason: '' } })

  // Milestones, invoices and payments.
  const milestones: Milestone[] = []
  let inv = 1201
  for (const p of projects.filter((x) => x.classification !== 'Internal')) {
    const total = p.budgets.reduce((s, b) => s + b.amount, 0) * (1.18 + r.next() * 0.12)
    const plan = p.classification === 'Trading' ? [['Delivery', 1]] : [['Down payment', 0.3], ['Progress billing', 0.5], ['Turnover and acceptance', 0.2]]
    plan.forEach(([name, share], k) => {
      const due = addDays(p.woDate, 20 + k * r.int(35, 70))
      const amountDue = round(total * (share as number))
      const reached = p.status === 'Completed' || (p.status === 'In Progress' && due < TODAY)
      const invoices: Invoice[] = []
      if (reached) {
        const issued = addDays(due, r.int(-3, 5))
        const paidShare = p.status === 'Completed' ? (r.chance(0.85) ? 1 : 0.5) : issued < addDays(TODAY, -40) ? 1 : r.pick([0, 0.5, 1])
        const payments: Payment[] = paidShare ? [{ id: id('pay'), reference: `CR-${r.int(10000, 99999)}`, amount: round(amountDue * paidShare, 1), date: addDays(issued, r.int(15, 45)) > TODAY ? TODAY : addDays(issued, r.int(15, 45)), method: 'Bank Transfer', notes: '' }] : []
        invoices.push({ id: id('inv'), number: `SI-${inv++}`, issued, amount: amountDue, due: addDays(issued, 30), stored: '', payments })
      }
      milestones.push({ id: id('ms'), projectId: p.id, name: name as string, description: '', amountDue, due, status: reached ? 'Completed' : p.status === 'In Progress' && k === plan.findIndex(() => true) ? 'In Progress' : 'Pending', invoices })
    })
  }

  // Materials.
  const eligible = projects.filter((p) => p.status !== 'Completed').slice(0, 4)
  const materials: MaterialRequest[] = eligible.map((p, k) => ({
    id: id('mr'), number: `MR-2026-${String(11 + k).padStart(4, '0')}`, projectId: p.id, requestedBy: userOf(['Arvin', 'Paolo', 'Marco', 'Liza'][k]!), status: k < 3 ? 'Approved' : 'Pending', remarks: '', createdAt: addDays(TODAY, -20 + k * 5),
    items: Array.from({ length: r.int(2, 3) }, () => { const it = r.pick(items); const q = r.int(10, 60); const approved = k < 3 ? q - r.int(0, 5) : 0; const issued = k < 3 ? q - r.int(0, 8) : 0; return { id: id('mi'), itemId: it.id, requested: q, approved, issued: Math.min(approved, issued) } }),
  }))
  const usages: Usage[] = materials.filter((m) => m.status === 'Approved').flatMap((m) => m.items.slice(0, 2).map((it) => ({ id: id('use'), requestId: m.id, itemId: it.itemId, qty: Math.max(1, Math.floor(it.approved * (0.3 + r.next() * 0.5))), remarks: 'Installed on site', loggedBy: m.requestedBy, at: addDays(m.createdAt, r.int(3, 9)) })))

  // History so the audit log has something to show on first open.
  const audit: Audit[] = []
  const log = (at: string, userId: string, action: string, type: string, refId: string, ref: string, old: Audit['old'], nw: Audit['new']) => audit.push({ id: id('aud'), at: `${at}T${String(r.int(8, 17)).padStart(2, '0')}:${String(r.int(0, 59)).padStart(2, '0')}:00`, userId, action, type, refId, ref, old, new: nw, ip: `10.0.${r.int(1, 9)}.${r.int(10, 250)}` })
  for (const p of projects.slice(-14)) log(p.createdAt, r.pick([pm, userOf('Celine'), userOf('Liza')]), 'create', 'Project', p.id, p.woNumber, null, { project_name: p.name, project_status: 'Planned' })
  for (const e of entries.filter((x) => x.status === 'Approved').slice(-20)) log(e.decidedAt, e.approvedBy, 'approve', 'Cost entry', e.id, e.number, { approval_status: 'Pending' }, { approval_status: 'Approved' })
  for (const d of [...prs, ...pos]) for (const s of d.history) log(s.at, s.by, s.action.toLowerCase().replace('created', 'create').replace('submitted', 'submit').replace('endorsed', 'endorse').replace('approved', 'approve').replace('returned', 'return').replace('completed', 'complete'), d.number.startsWith('PR') ? 'Purchase request' : 'Purchase order', d.id, d.number, null, { status: s.action, ...(s.remarks ? { remarks: s.remarks } : {}) })
  audit.sort((a, b) => b.at.localeCompare(a.at))

  const settings: Settings = { sod: true, idleMinutes: 30, idleWarningSeconds: 60, overThreshold: -0.05, underThreshold: 0.1, emailCode: true }
  return { categories, woAccounts, accounts, costCenters, customers, employees, vendors, items, roles, users, projects, entries, tasks, personal, prs, pos, rfps, liqs, milestones, materials, usages, audit, settings, seq, currentUserId: pm }
}

export type Db = ReturnType<typeof sampleData>
