// What must hold for the data whatever anyone clicks. Each broken rule comes back as one short line.
import { PHASES, type Db } from '../pms/model'
import { docTotal, isAdminRole, paidOn, sum } from '../pms/rules'

const ISO = /^\d{4}-\d{2}-\d{2}$/
const CENT = 0.01

export function problems(db: Db): string[] {
  const out: string[] = []
  const bad = (rule: string, where: string) => out.push(`${rule}: ${where}`)
  const ids = (list: readonly { id: string }[]) => new Set(list.map((x) => x.id))
  const has = { project: ids(db.projects), vendor: ids(db.vendors), employee: ids(db.employees), customer: ids(db.customers), user: ids(db.users), role: ids(db.roles), item: ids(db.items), cc: ids(db.costCenters), category: ids(db.categories), account: ids(db.accounts), wo: ids(db.woAccounts), po: ids(db.pos), pr: ids(db.prs), material: ids(db.materials), phase: new Set(PHASES.map((p) => p.id as string)) }
  const ref = (kind: keyof typeof has, id: string | undefined, where: string, optional = false) => { if (id ? !has[kind].has(id) : !optional) bad(`missing ${kind}`, `${where} points to "${id ?? ''}"`) }
  const date = (v: string, where: string, optional = false) => { if (v ? !ISO.test(v) || Number.isNaN(Date.parse(v)) : !optional) bad('bad date', `${where} is "${v}"`) }
  const money = (v: number, where: string, signed = false) => { if (!Number.isFinite(v) || (!signed && v < 0)) bad('bad amount', `${where} is ${v}`) }

  // One id and one number per record.
  for (const [table, list] of Object.entries(db)) {
    if (!Array.isArray(list)) continue
    for (const key of ['id', 'number', 'woNumber'] as const) {
      const seen = new Set<unknown>()
      for (const x of list as unknown as Record<string, unknown>[]) { const v = x[key]; if (v === undefined) continue; if (seen.has(v)) bad(`duplicate ${key}`, `${table} ${String(v)}`); seen.add(v) }
    }
  }

  for (const p of db.projects) {
    const at = p.woNumber
    ref('customer', p.customerId, at, p.classification === 'Internal'); ref('employee', p.managerId, `${at} manager`); ref('employee', p.proponentId, `${at} proponent`)
    for (const b of p.budgets) { money(b.amount, `${at} budget`); ref('category', b.categoryId, `${at} budget`); ref('account', b.accountId, `${at} budget`, true); ref('cc', b.costCenterId, `${at} budget`, true) }
    for (const ph of p.phases) {
      ref('phase', ph.phaseId, at); date(ph.plannedStart, `${at} planned start`); date(ph.plannedEnd, `${at} planned end`); date(ph.actualStart, `${at} actual start`, true); date(ph.actualEnd, `${at} actual end`, true)
      if (ph.plannedEnd < ph.plannedStart) bad('phase ends before it starts', at)
      if (ph.actualEnd && (!ph.actualStart || ph.actualEnd < ph.actualStart)) bad('phase finished without a start', at)
    }
    if (p.status === 'Completed' && p.phases.some((ph) => !ph.actualEnd)) bad('completed with an open phase', at)
    if (!p.name.trim()) bad('blank name', at)
  }
  for (const e of db.entries) {
    ref('project', e.projectId, e.number); ref('user', e.submittedBy, e.number)
    if (!db.projects.find((p) => p.id === e.projectId)?.budgets.some((b) => b.id === e.budgetId)) bad('cost entry without its budget line', e.number)
    for (const l of e.lines) { money(l.gross, `${e.number} gross`); money(l.net, `${e.number} net`); money(l.tax, `${e.number} tax`); date(l.date, e.number) }
    if (!e.lines.length) bad('no lines', e.number)
  }
  for (const t of db.tasks) { ref('project', t.projectId, `task ${t.name}`); ref('employee', t.assigneeId, `task ${t.name}`, true); date(t.due, `task ${t.name}`); if ((t.status === 'Completed') !== !!t.completedOn) bad('task status and finish date disagree', t.name) }
  // A subtask hangs from a task in the same project, and only one level deep.
  const tasks = new Map(db.tasks.map((t) => [t.id, t]))
  for (const t of db.tasks) {
    if (!t.parentId) continue
    const parent = tasks.get(t.parentId)
    if (!parent) bad('subtask without its parent task', t.name)
    else if (parent.projectId !== t.projectId) bad('subtask in another project than its parent', t.name)
    else if (parent.parentId) bad('subtask of a subtask', t.name)
  }
  for (const d of [...db.prs, ...db.pos]) {
    ref('project', d.projectId, d.number); ref('vendor', d.vendorId, d.number); ref('user', d.createdBy, d.number)
    if (!d.lines.length) bad('no lines', d.number)
    for (const l of d.lines) { money(l.unitPrice, `${d.number} price`); if (!(l.qty > 0)) bad('bad quantity', `${d.number} ${l.qty}`); ref('item', l.itemId, d.number, true) }
  }
  for (const d of db.pos) {
    ref('pr', d.prId, d.number)
    const paying = sum(db.rfps.filter((r) => r.poId === d.id && r.status !== 'Rejected'), (r) => r.invoiceAmount)
    if (paying > docTotal(d.lines) + CENT) bad('payments above the order', `${d.number} ${paying} of ${docTotal(d.lines)}`)
  }
  for (const r of db.rfps) { ref('po', r.poId, r.number, true); ref('project', r.projectId, r.number); money(r.invoiceAmount, r.number); money(r.otherCharges, r.number); money(r.ewtRate, r.number); date(r.requested, r.number); date(r.due, r.number) }
  for (const l of db.liqs) { ref('project', l.projectId, l.number); ref('user', l.createdBy, l.number); money(l.advance, l.number); for (const x of l.lines) money(x.gross, l.number) }
  for (const d of db.prs) { date(d.requested, d.number); date(d.required, d.number) }
  for (const d of db.pos) { date(d.issued, d.number); date(d.delivery, d.number) }
  // Whoever signed or did something can still be named.
  for (const d of [...db.prs, ...db.pos, ...db.rfps, ...db.liqs]) for (const h of d.history) ref('user', h.by, `${d.number} ${h.action}`)
  for (const a of db.audit) ref('user', a.userId, `audit ${a.type}`)
  const invoices = new Set<string>()
  for (const m of db.milestones) {
    ref('project', m.projectId, `milestone ${m.name}`); money(m.amountDue, m.name); date(m.due, m.name)
    for (const i of m.invoices) {
      if (invoices.has(i.number)) bad('duplicate invoice', i.number)
      invoices.add(i.number); money(i.amount, i.number); date(i.issued, i.number); date(i.due, i.number)
      if (paidOn(i) > i.amount + CENT) bad('paid more than the invoice', `${i.number} ${paidOn(i)} of ${i.amount}`)
      for (const p of i.payments) { if (!(p.amount > 0)) bad('bad amount', `${i.number} payment ${p.amount}`); date(p.date, i.number) }
    }
    const billed = sum(m.invoices.filter((i) => i.stored !== 'Cancelled'), (i) => i.amount)
    if (billed > m.amountDue + CENT) bad('billed more than the milestone', `${m.name} ${billed} of ${m.amountDue}`)
  }
  for (const m of db.materials) {
    ref('project', m.projectId, m.number)
    for (const i of m.items) {
      ref('item', i.itemId, m.number); for (const v of [i.requested, i.approved, i.issued]) money(v, m.number)
      const used = sum(db.usages.filter((u) => u.requestId === m.id && u.itemId === i.itemId), (u) => u.qty)
      if (used > i.approved) bad('used more than approved', `${m.number} ${used} of ${i.approved}`)
    }
  }
  const filed = new Set<string>()
  for (const f of db.hrFiles) {
    ref('employee', f.employeeId, f.number); ref('cc', f.departmentId, f.number, true)
    if (filed.has(f.employeeId)) bad('two 201 files for one employee', f.number)
    filed.add(f.employeeId)
    if (!f.number.trim()) bad('201 file without a number', f.employeeId)
    for (const [k, v] of Object.entries({ birthdate: f.birthdate, hired: f.hired, 'contract end': f.contractEnd, 'last day': f.leftOn, ...f.papers })) date(v, `${f.number} ${k}`, true)
    if (f.hired && f.contractEnd && f.contractEnd < f.hired) bad('contract ends before it starts', f.number)
    if ((f.status === 'Left') !== !!f.leftOn) bad('status and last day disagree', f.number)
    if (!!db.employees.find((e) => e.id === f.employeeId)?.archived !== (f.status === 'Left')) bad('left and archived disagree', f.number)
  }
  const clocked = new Set<string>(), clock = /^([01]\d|2[0-3]):[0-5]\d$/
  for (const t of db.attendance) {
    const key = `${t.employeeId} ${t.date}`
    ref('employee', t.employeeId, key); date(t.date, `time record ${key}`)
    if (clocked.has(key)) bad('two time records for one day', key)
    clocked.add(key)
    if (t.kind === 'leave' ? !!(t.in || t.out) : !clock.test(t.in) || (!!t.out && (!clock.test(t.out) || t.out === t.in))) bad('bad times', `${key} ${t.in} ${t.out}`)
  }
  for (const u of db.usages) { ref('material', u.requestId, 'usage'); ref('item', u.itemId, 'usage'); if (!(u.qty > 0)) bad('bad quantity', `usage ${u.qty}`) }
  for (const u of db.users) { ref('role', u.roleId, u.email); ref('employee', u.employeeId, u.email, true); if (!u.name.trim()) bad('blank name', u.email) }
  if (!db.users.some((u) => u.active && isAdminRole(db, u.roleId))) bad('no active administrator', 'users')
  for (const a of db.accounts) ref('wo', a.woAccountId, a.code, true)
  for (const w of db.woAccounts) ref('category', w.categoryId, w.name)
  return out
}
