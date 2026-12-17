// The invented records the app starts with. The same ones every time.
import { TODAY, type Classification, type Priority, type ProjectStatus, type PaymentTerms, type LeadUnit, type CapOp, WO_PREFIX, PRIORITIES, type PaymentMethod, type BudgetGroup, type Category, type WoAccount, type Account, type CostCenter, type Customer, type Employee, type Vendor, type Item, type BudgetLine, type Phase, type Project, type CostLine, type CostEntry, type TaskStatus, type Task, type PersonalTask, type Step, type DocLine, type DocStatus, type PurchaseRequest, type PurchaseOrder, type PaymentRequest, type LiqStatus, type LiqLine, type Liquidation, type Payment, type Invoice, type Milestone, type MaterialRequest, type Usage, type Role, type User, type Audit, type Settings, seeded, addDays } from './model'
import { TASK_NOTES } from './sampleNotes'
import { hrFormsSample, hrOfficer, hrRole, hrSample, hrTimeSample, timeSample } from './hris/sample'

const round = (n: number, step = 1000) => Math.round(n / step) * step
const DAY = 86_400_000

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
    ['Project Manager', ['projects.view', 'projects.create', 'projects.edit', 'projects.delete', 'manage.expenses', 'milestones.view', 'milestones.create', 'milestones.edit', 'material_requests.view', 'material_requests.create', 'procurement.view', 'procurement.create', 'reports.view']],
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
    // Actual dates are never in the future.
    for (const ph of phases) if (ph.actualStart > TODAY) ph.actualStart = TODAY
    if (status === 'Completed') for (const ph of phases) { if (!ph.actualStart) ph.actualStart = ph.plannedStart > TODAY ? TODAY : ph.plannedStart; if (!ph.actualEnd) ph.actualEnd = ph.plannedEnd > TODAY ? TODAY : ph.plannedEnd }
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
  // The demo project shows subtasks: crew mobilization is split into three steps, two of them done.
  const demo = projects.find((p) => p.name === 'Bag Filter Controls')
  const crew = tasks.find((t) => t.projectId === demo?.id && t.name === 'Mobilize crew')
  if (crew) {
    ;[['Book crew transport', -5, 'Completed'], ['Issue PPE and site passes', -3, 'Completed'], ['Brief crew on site rules', -1, 'Not Started']].forEach(([name, before, status], k) => {
      const due = addDays(crew.due, before as number)
      tasks.push({ id: `tsk-sub${k + 1}`, projectId: crew.projectId, parentId: crew.id, name: name as string, description: '', status: status as TaskStatus, assigneeId: crew.assigneeId, due, completedOn: status === 'Completed' ? addDays(TODAY, -k) : '', priority: 'Medium' })
    })
  }
  // The signed-in sample user always has work on My Tasks.
  const me = emp('Marco')
  const mine = projects.filter((p) => p.status === 'In Progress').slice(0, 3)
  ;[['Confirm delivery date with vendor', -2, 'In Progress'], ['Review cost entries for September', 1, 'Not Started'], ['Update phase dates', 0, 'Not Started'], ['Send progress report to customer', 4, 'Not Started'], ['Close out punch list', -6, 'Completed']].forEach(([name, d, status], k) => {
    tasks.push({ id: id('tsk'), projectId: mine[k % mine.length]!.id, name: name as string, description: '', status: status as TaskStatus, assigneeId: me.id, due: addDays(TODAY, d as number), completedOn: status === 'Completed' ? addDays(TODAY, -5) : '', priority: k === 0 ? 'High' : 'Medium' })
  })
  for (const t of tasks) t.description ||= TASK_NOTES[t.name] ?? ''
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
  const ines = hrOfficer(TODAY)
  roles.push(hrRole()); employees.push(ines.employee); users.push(ines.user)
  const hrFiles = hrSample(employees, costCenters)

  return { hrFiles, hrForms: hrFormsSample(), attendance: timeSample(hrFiles, TODAY), hrTime: hrTimeSample(), categories, woAccounts, accounts, costCenters, customers, employees, vendors, items, roles, users, projects, entries, tasks, personal, prs, pos, rfps, liqs, milestones, materials, usages, audit, settings, seq, currentUserId: pm }
}

/** The three projects of the Tasks demo: two with work and one with none yet. */
export const TASKS_DEMO = ['Grid Tie Study', 'Bag Filter Controls', 'Internal ERP Rollout']

/**
 * A small sample for walking through the Tasks page: the full sample cut down to the demo projects, with everything
 * that belongs to the others left out. People, roles and master data stay as they are.
 */
export function tasksDemo() {
  const db = sampleData()
  const keep = new Set(db.projects.filter((p) => TASKS_DEMO.includes(p.name)).map((p) => p.id))
  const mine = <T extends { projectId: string }>(list: T[]) => list.filter((x) => keep.has(x.projectId))
  const materials = mine(db.materials)
  const requests = new Set(materials.map((m) => m.id))
  return {
    ...db,
    projects: db.projects.filter((p) => keep.has(p.id)),
    entries: mine(db.entries), tasks: mine(db.tasks), prs: mine(db.prs), pos: mine(db.pos), rfps: mine(db.rfps), liqs: mine(db.liqs),
    milestones: mine(db.milestones), materials, usages: db.usages.filter((u) => requests.has(u.requestId)), audit: [],
  }
}
