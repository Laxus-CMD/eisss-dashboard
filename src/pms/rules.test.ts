import { describe, expect, it } from 'vitest'
import { sampleData, type Invoice, type Liquidation, type Phase, type User } from './model'
import { amountOf, spanErrors, userDeleteBlocked, budgetHealth, csvSafe, budgetLinesRemovedInUse, canMove, projectChildren, nextNumber, poRoom, lastAdminBlocked, roleChangeBlocked, userManageBlocked, durationDays, invoiceStatus, journal, liquidationTotals, nextWoNumber, overlaps, rfpFigures, signers, submitAllowed, timelineSummary, validateStep, type Draft } from './rules'

describe('timeline math', () => {
  it('counts both ends of a span', () => {
    expect(durationDays('2026-01-01', '2026-01-01')).toBe(1)
    expect(durationDays('2026-01-01', '2026-01-31')).toBe(31)
  })
  it('gives null for a missing date or a backwards span', () => {
    expect(durationDays('', '2026-01-01')).toBeNull()
    expect(durationDays('2026-02-01', '2026-01-01')).toBeNull()
  })
  it('summarizes phases from actual dates only', () => {
    const ph = (actualStart: string, actualEnd: string): Phase => ({ phaseId: 'ph1', plannedStart: '2026-01-01', plannedEnd: '2026-02-01', actualStart, actualEnd })
    expect(timelineSummary([ph('2026-01-02', '2026-01-20'), ph('2026-01-21', ''), ph('', '')])).toEqual({ total: 3, done: 1, started: 2, percent: 33 })
  })
  it('flags a phase that started before the previous planned end', () => {
    const a: Phase = { phaseId: 'ph1', plannedStart: '2026-01-01', plannedEnd: '2026-02-01', actualStart: '', actualEnd: '' }
    const b: Phase = { ...a, phaseId: 'ph2', actualStart: '2026-01-15' }
    expect(overlaps([a, b], 1)).toBe(true)
    expect(overlaps([a, { ...b, actualStart: '2026-02-02' }], 1)).toBe(false)
  })
})

describe('budget health', () => {
  const t = { overThreshold: -0.05, underThreshold: 0.1 }
  it('is over budget only past the threshold', () => {
    expect(budgetHealth(100, 105, t)).toBe('On Track')
    expect(budgetHealth(100, 106, t)).toBe('Over Budget')
  })
  it('is under budget with more than the threshold left', () => {
    expect(budgetHealth(100, 90, t)).toBe('On Track')
    expect(budgetHealth(100, 89, t)).toBe('Under Budget')
  })
  it('treats any spend on a zero budget as over', () => {
    expect(budgetHealth(0, 0, t)).toBe('On Track')
    expect(budgetHealth(0, 1, t)).toBe('Over Budget')
  })
})

describe('invoice status', () => {
  const inv = (over: Partial<Invoice>): Invoice => ({ id: 'i', number: 'INV-1', issued: '2026-01-01', amount: 1000, due: '2026-02-01', stored: '', payments: [], ...over })
  const pay = (amount: number) => ({ id: `p${amount}`, reference: 'r', amount, date: '2026-01-05', method: 'Cash' as const, notes: '' })
  it('follows payments once sent', () => {
    expect(invoiceStatus(inv({ stored: 'Sent' }))).toBe('Sent')
    expect(invoiceStatus(inv({}))).toBe('Unpaid')
    expect(invoiceStatus(inv({ payments: [pay(400)] }))).toBe('Partially Paid')
    expect(invoiceStatus(inv({ payments: [pay(400), pay(600)] }))).toBe('Paid')
  })
  it('keeps Draft and Cancelled whatever was paid', () => {
    expect(invoiceStatus(inv({ stored: 'Cancelled', payments: [pay(1000)] }))).toBe('Cancelled')
  })
})

describe('payment request money', () => {
  it('takes VAT out of the gross and withholding from the net', () => {
    expect(rfpFigures({ invoiceAmount: 112_000, ewtRate: 0.02, otherCharges: 0 })).toEqual({ net: 100_000, vat: 12_000, ewt: 2_000, payable: 110_000 })
  })
  it('generates a balanced journal', () => {
    for (const [invoiceAmount, ewtRate, otherCharges] of [[112_000, 0.02, 0], [9_999.99, 0.01, 150.5], [1, 0.15, 0], [123_456.78, 0.05, 1_000]]) {
      const lines = journal({ invoiceAmount, ewtRate, otherCharges } as never)
      const debit = lines.reduce((s, l) => s + l.debit, 0)
      const credit = lines.reduce((s, l) => s + l.credit, 0)
      expect(credit).toBeCloseTo(debit, 2)
    }
  })
})

describe('liquidation totals', () => {
  it('splits VAT and withholding per line and shows the balance or the reimbursement', () => {
    const line = (gross: number, vatable: boolean, ewtRate: number) => ({ id: 'l', date: '', payee: '', tin: '', receipt: '', vatable, gross, ewtRate, particulars: '', costCenterId: '', accountId: '' })
    const l = { advance: 10_000, lines: [line(1_120, true, 0.01), line(500, false, 0)] } as Liquidation
    expect(liquidationTotals(l)).toEqual({ gross: 1_620, inputTax: 120, ewt: 10, balance: 8_380, reimburse: 0 })
    expect(liquidationTotals({ ...l, advance: 1_000 }).reimburse).toBe(620)
  })
})

describe('segregation of duties', () => {
  const doc = (status: 'Pending Endorsement' | 'Pending Approval', history: { action: string; by: string }[]) => ({ status, history })
  const all = () => true
  const created = [{ action: 'Created', by: 'ann' }, { action: 'Submitted', by: 'ann' }]
  it('reads who prepared, submitted and endorsed', () => {
    expect(signers([...created, { action: 'Endorsed', by: 'ben' }])).toEqual({ preparer: 'ann', submitter: 'ann', endorser: 'ben', editors: [] })
  })
  it('stops the preparer from endorsing', () => {
    expect(canMove('pr', 'endorse', doc('Pending Endorsement', created), 'ann', all, true).ok).toBe(false)
    expect(canMove('pr', 'endorse', doc('Pending Endorsement', created), 'ben', all, true).ok).toBe(true)
  })
  it('stops the endorser and the preparer from approving', () => {
    const endorsed = doc('Pending Approval', [...created, { action: 'Endorsed', by: 'ben' }])
    expect(canMove('po', 'approve', endorsed, 'ben', all, true).ok).toBe(false)
    expect(canMove('po', 'approve', endorsed, 'ann', all, true).ok).toBe(false)
    expect(canMove('po', 'approve', endorsed, 'cat', all, true).ok).toBe(true)
  })
  it('allows it all when the setting is off, but still needs the permission and the right status', () => {
    expect(canMove('rfp', 'verify', doc('Pending Endorsement', created), 'ann', all, false).ok).toBe(true)
    expect(canMove('rfp', 'verify', doc('Pending Endorsement', created), 'ben', () => false, false).ok).toBe(false)
    expect(canMove('rfp', 'approve', doc('Pending Endorsement', created), 'ben', all, false).ok).toBe(false)
  })
})

describe('work order numbers', () => {
  it('builds the number from the class and the month and year of the WO date', () => {
    const db = sampleData()
    db.seq = {}
    expect(nextWoNumber(db, 'Project', '2026-09-15')).toEqual({ key: 'WOP-0926', number: 'WOP-0926-001' })
    db.seq['WOS-0126'] = 7
    expect(nextWoNumber(db, 'Services', '2026-01-02').number).toBe('WOS-0126-008')
  })
})

describe('project wizard validation', () => {
  const db = sampleData()
  const base = { woDate: '2026-09-01', name: 'Pump overhaul', description: 'x', classification: 'Project', phases: [], budgets: [] } as unknown as Draft
  it('refuses a future work order date', () => {
    expect(validateStep(0, { ...base, woDate: '2099-01-01' }, db).woDate).toMatch(/future/)
    expect(validateStep(0, base, db)).toEqual({})
  })
  it('needs a budget line before saving', () => {
    expect(validateStep(4, base, db).budgets).toBeDefined()
  })
})

describe('users and roles', () => {
  const setup = () => {
    const db = sampleData()
    const adminRole = db.roles.find((r) => r.permissions.includes('super.users'))!
    const plainRole = db.roles.find((r) => !r.permissions.includes('super.users'))!
    db.users.forEach((u) => { u.roleId = plainRole.id; u.active = true })
    const [admin, clerk, other] = db.users as [User, User, User]
    admin.roleId = adminRole.id
    return { db, adminRole, plainRole, admin, clerk, other }
  }
  it('stops a user changing their own role, even an admin', () => {
    const { db, adminRole, clerk, admin, plainRole } = setup()
    expect(roleChangeBlocked(db, { id: clerk.id, isAdmin: false }, clerk, adminRole.id)).toMatch(/own role/)
    expect(roleChangeBlocked(db, { id: admin.id, isAdmin: true }, admin, plainRole.id)).toMatch(/own role/)
  })
  it('only lets an admin give full access', () => {
    const { db, adminRole, clerk, other, admin } = setup()
    expect(roleChangeBlocked(db, { id: clerk.id, isAdmin: false }, other, adminRole.id)).toMatch(/full access/)
    expect(roleChangeBlocked(db, { id: clerk.id, isAdmin: false }, undefined, adminRole.id)).toMatch(/full access/)
    expect(roleChangeBlocked(db, { id: admin.id, isAdmin: true }, other, adminRole.id)).toBe('')
  })
  it('keeps at least one active admin', () => {
    const { db, adminRole, plainRole, admin, other } = setup()
    expect(lastAdminBlocked(db, admin)).toMatch(/last active/)
    other.roleId = adminRole.id
    expect(lastAdminBlocked(db, admin)).toBe('')
    expect(roleChangeBlocked(db, { id: other.id, isAdmin: true }, admin, plainRole.id)).toBe('')
    other.active = false
    expect(roleChangeBlocked(db, { id: other.id, isAdmin: true }, admin, plainRole.id)).toMatch(/last active/)
  })
  it('only lets an admin manage an admin', () => {
    const { db, admin, other } = setup()
    expect(userManageBlocked(db, false, admin)).toMatch(/full access/)
    expect(userManageBlocked(db, true, admin)).toBe('')
    expect(userManageBlocked(db, false, other)).toBe('')
  })
})

describe('payment requests against a purchase order', () => {
  it('leaves only what other live requests have not claimed', () => {
    const db = sampleData()
    const po = db.pos[0]!
    po.lines = [{ id: 'l', itemId: 'i', description: '', qty: 2, unitPrice: 50_000, costCenterId: 'c' }]
    db.rfps = []
    expect(poRoom(db, po.id)).toBe(100_000)
    const rfp = (id: string, invoiceAmount: number, status: string) => ({ id, poId: po.id, invoiceAmount, status }) as never
    db.rfps.push(rfp('a', 60_000, 'Approved'), rfp('b', 30_000, 'Draft'), rfp('c', 99_000, 'Rejected'))
    expect(poRoom(db, po.id)).toBe(10_000)
    expect(poRoom(db, po.id, 'b')).toBe(40_000)
    expect(poRoom(db, 'missing')).toBe(0)
  })
})

describe('document numbers', () => {
  it('counts on from the highest number given, even after a delete', () => {
    const db = sampleData()
    db.seq = {}
    expect(nextNumber(db, 'PR-2026', ['PR-2026-0007', 'PR-2026-0042', 'PR-2025-0099', 'XX']).number).toBe('PR-2026-0043')
    db.seq['PR-2026'] = 50
    expect(nextNumber(db, 'PR-2026', ['PR-2026-0042'])).toEqual({ key: 'PR-2026', n: 51, number: 'PR-2026-0051' })
    expect(nextNumber(db, 'CE', [], 4).number).toBe('CE-0001')
  })
})

describe('segregation of duties with edits', () => {
  it('treats someone who edited the document as a preparer', () => {
    const history = [{ action: 'Created', by: 'ann' }, { action: 'Edited', by: 'ben' }, { action: 'Submitted', by: 'ann' }]
    expect(canMove('pr', 'endorse', { status: 'Pending Endorsement', history }, 'ben', () => true, true).ok).toBe(false)
    expect(canMove('pr', 'approve', { status: 'Pending Approval', history: [...history, { action: 'Endorsed', by: 'cat' }] }, 'ben', () => true, true).ok).toBe(false)
  })
})

describe('project integrity', () => {
  it('will not drop a budget line that has cost entries', () => {
    const db = sampleData()
    const e = db.entries[0]!
    const p = db.projects.find((x) => x.id === e.projectId)!
    const draft = { ...structuredClone(p), budgets: p.budgets.filter((b) => b.id !== e.budgetId) } as unknown as Draft
    expect(budgetLinesRemovedInUse(db, p.id, draft.budgets)).toEqual([e.budgetId])
    expect(validateStep(4, draft, db).budgets).toMatch(/cost entries/)
    expect(budgetLinesRemovedInUse(db, p.id, p.budgets)).toEqual([])
  })
  it('counts every kind of record that points at a project', () => {
    const db = sampleData()
    const po = db.pos[0]!
    expect(projectChildren(db, po.projectId)['purchase orders']).toBeGreaterThan(0)
    expect(Object.keys(projectChildren(db, 'x'))).toEqual(expect.arrayContaining(['payment requests', 'liquidations', 'material requests']))
  })
  it('keeps the first error for a phase field', () => {
    const d = { kickoff: '2026-05-01', phases: [{ phaseId: 'ph1', plannedStart: '2026-04-01', plannedEnd: '', actualStart: '', actualEnd: '' }], status: 'Planned', priority: 'Low', classification: 'Internal' } as unknown as Draft
    expect(validateStep(3, d, sampleData())['phase.0.plannedStart']).toBe('Planned start and end are required.')
  })
})

describe('CSV export', () => {
  it('writes formula-like text as text and leaves numbers alone', () => {
    expect(csvSafe('=HYPERLINK("http://x")')).toBe(`'=HYPERLINK("http://x")`)
    expect(csvSafe('+63 912')).toBe(`'+63 912`)
    expect(csvSafe('@SUM(A1)')).toBe(`'@SUM(A1)`)
    expect(csvSafe(-500)).toBe('-500')
    expect(csvSafe('Pump overhaul')).toBe('Pump overhaul')
  })
})

describe('submitAllowed', () => {
  const history = [{ action: 'Created', by: 'u1' }]
  const none = () => false
  it('lets the preparer submit', () => expect(submitAllowed(history, 'u1', none)).toBe(true))
  it('refuses someone else', () => expect(submitAllowed(history, 'u2', none)).toBe(false))
  it('lets full access submit anything', () => expect(submitAllowed(history, 'u2', (p) => p === 'super.users')).toBe(true))
  it('allows a document with no recorded preparer', () => expect(submitAllowed([], 'u2', none)).toBe(true))
})

describe('what a form may save', () => {
  it('reads an amount to the centavo and refuses anything without an end', () => {
    expect(amountOf(' 12.345 ')).toBe(12.35)
    expect(amountOf('0.001')).toBe(0)
    for (const bad of ['', ' ', 'abc', '1,500', 'Infinity', '1e999']) expect(amountOf(bad)).toBeNaN()
  })
  it('needs both dates, in order', () => {
    const span = (a: string, b: string) => spanErrors(['issued', 'Issue date', a], ['due', 'Due date', b])
    expect(span('2026-01-02', '2026-01-02')).toEqual({})
    expect(span('', '')).toEqual({ issued: 'Issue date is required.', due: 'Due date is required.' })
    expect(span('2026-01-02', '2026-01-01')).toEqual({ due: 'Due date cannot be before the issue date.' })
  })
  it('keeps a user who is on any record, and lets an unused account go', () => {
    const db = sampleData()
    expect(userDeleteBlocked(db, db.entries[0]!.submittedBy)).toMatch(/Deactivate/)
    expect(userDeleteBlocked(db, db.prs[0]!.history[0]!.by)).toMatch(/Deactivate/)
    expect(userDeleteBlocked(db, 'new')).toBe('')
    db.audit.unshift({ ...db.audit[0]!, userId: 'new' })
    expect(userDeleteBlocked(db, 'new')).toMatch(/Deactivate/)
  })
})
