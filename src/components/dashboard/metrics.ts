import { createContext, useContext } from 'react'
import { daysBetween } from '../../lib'
import { href } from '../../nav'
import { type Db, type Priority, type Project } from '../../pms/model'
import { today } from '../../pms/clock'
import { actualsByLine, entryGross, invoiceStatus, paidOn, phaseStatus, type Health } from '../../pms/rules'
import { useSession } from '../../pms/store'

import { HEALTH_STATES, projectFacts, type Facts, type HealthState } from '../../pms/health'
export { HEALTH_STATES, type HealthState }
export const PRIORITIES: Priority[] = ['High', 'Medium', 'Low']

/** The dashboard's filters: one manager's projects or all of them, and how many months of money to show. */
export type DashFilter = { manager: string; months: 3 | 6 | 12 }
export const FilterContext = createContext<DashFilter>({ manager: '', months: 6 })
export const useFilter = () => useContext(FilterContext)

/** A project in progress, with how it is doing. Health is never empty here. */
export type ProjectRow = Facts & { p: Project; manager: string; pending: number; phase: string; state: HealthState }

export type Person = { id: string; name: string; active: number; planned: number; open: number; late: number; projects: { id: string; wo: string; name: string; status: string; state?: HealthState }[] }

/** One thing that needs someone, ranked by how bad it is. */
export type Attention = { key: string; kind: 'risk' | 'invoice' | 'budget' | 'phase' | 'task' | 'approval' | 'held' | 'sales'; title: string; detail: string; page: string; to: string; rank: number; severity: 'critical' | 'high' | 'normal' }

const at = (page: string, q?: string) => (q ? `${href(page)}?${q}` : href(page))

/**
 * Every dashboard figure, from the same records as the rest of the app, scoped by the dashboard filter.
 * Health: a project in progress is critical when it is both over budget and behind plan, at risk when it is one of them.
 */
function compute(db: Db, { manager, months }: DashFilter) {
    const name = (id: string) => { const e = db.employees.find((x) => x.id === id); return e ? `${e.firstName} ${e.lastName}` : 'Unassigned' }
    const all = db.projects.filter((p) => !p.archived)
    const live = manager ? all.filter((p) => p.managerId === manager) : all
    const ids = new Set(live.map((p) => p.id))
    const actuals = actualsByLine(db)
    const pendingBy = new Map<string, number>()
    for (const e of db.entries) if (e.status === 'Pending') pendingBy.set(e.budgetId, (pendingBy.get(e.budgetId) ?? 0) + entryGross(e))

    const rows: ProjectRow[] = live.filter((p) => p.status === 'In Progress').map((p) => {
      const f = projectFacts(db, p, actuals)
      const pending = p.budgets.reduce((s, b) => s + (pendingBy.get(b.id) ?? 0), 0)
      return { p, manager: name(p.managerId), pending, ...f, phase: f.phase || 'Closing', state: f.state ?? 'Healthy' }
    })
    const count = (s: HealthState) => rows.filter((r) => r.state === s).length

    const phasesAll = rows.reduce((s, r) => s + r.p.phases.length, 0) || 1
    const done = rows.reduce((s, r) => s + r.p.phases.filter((ph) => phaseStatus(ph) === 'Completed').length, 0)
    const due = rows.reduce((s, r) => s + r.p.phases.filter((ph) => ph.plannedEnd && ph.plannedEnd <= today()).length, 0)

    const burn = (['CapEx', 'OpEx'] as const).map((k) => {
      const lines = live.flatMap((p) => p.budgets).filter((b) => b.capop === k)
      return { key: k, budget: lines.reduce((s, b) => s + b.amount, 0), spent: lines.reduce((s, b) => s + (actuals.get(b.id) ?? 0), 0), pending: lines.reduce((s, b) => s + (pendingBy.get(b.id) ?? 0), 0) }
    })

    // Money in and out by month, for the chosen number of months, ending this month.
    const monthKeys = Array.from({ length: months }, (_, i) => { const d = new Date(Date.parse(today())); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months + 1 + i); return d.toISOString().slice(0, 7) })
    const invoices = db.milestones.filter((m) => ids.has(m.projectId)).flatMap((m) => m.invoices.map((i) => ({ ...i, milestone: m })))
    const open = invoices.filter((i) => !['Paid', 'Cancelled', 'Draft'].includes(invoiceStatus(i)))
    const balance = (i: (typeof invoices)[number]) => i.amount - paidOn(i)
    const cash = monthKeys.map((m) => ({
      key: m,
      month: new Date(`${m}-01T00:00:00Z`).toLocaleString('en-PH', { month: 'short', timeZone: 'UTC' }),
      spend: db.entries.filter((e) => ids.has(e.projectId) && e.status === 'Approved' && e.submittedAt.startsWith(m)).reduce((s, e) => s + entryGross(e), 0),
      collected: invoices.flatMap((i) => i.payments).filter((p) => p.date.startsWith(m)).reduce((s, p) => s + p.amount, 0),
    }))

    // Requires attention: each record on its own line, ranked by severity, then by size.
    const queue: Attention[] = []
    const project = (id: string) => db.projects.find((p) => p.id === id)
    for (const r of rows) {
      const high = r.p.priority === 'High'
      if (r.state === 'Critical') queue.push({ key: `c${r.p.id}`, kind: 'risk', severity: 'critical', rank: 100 + r.used * 10, title: r.p.name, detail: `${Math.round(r.used * 100)}% of budget used, ${r.latePhases} ${r.latePhases === 1 ? 'phase' : 'phases'} late`, page: 'Add/Edit Projects', to: at('Add/Edit Projects', `open=${r.p.id}`) })
      else if (r.over) queue.push({ key: `o${r.p.id}`, kind: 'budget', severity: high ? 'high' : 'normal', rank: 60 + r.used * 10 + (high ? 20 : 0), title: r.p.name, detail: `Over budget, ${Math.round(r.used * 100)}% used`, page: 'Add/Edit Projects', to: at('Add/Edit Projects', `open=${r.p.id}`) })
      else if (r.latePhases) queue.push({ key: `l${r.p.id}`, kind: 'phase', severity: high ? 'high' : 'normal', rank: 40 + r.latePhases * 5 + (high ? 20 : 0), title: r.p.name, detail: `${r.latePhases} ${r.latePhases === 1 ? 'phase' : 'phases'} past the planned end · ${r.phase}`, page: 'Add/Edit Projects', to: at('Add/Edit Projects', `open=${r.p.id}`) })
    }
    for (const i of open) {
      if (i.due >= today()) continue
      const late = daysBetween(i.due, today())
      queue.push({ key: `i${i.id}`, kind: 'invoice', severity: late > 90 ? 'critical' : late > 30 ? 'high' : 'normal', rank: (late > 90 ? 90 : late > 30 ? 55 : 30) + Math.min(9, balance(i) / 1_000_000), title: `Invoice ${i.number}`, detail: `${late} days overdue · ${project(i.milestone.projectId)?.name ?? ''}`, page: 'Project Milestones', to: at('Project Milestones', `open=${i.milestone.projectId}`) })
    }
    const tasks = db.tasks.filter((t) => ids.has(t.projectId) && t.status !== 'Completed' && t.due < today())
    for (const t of tasks) {
      const late = daysBetween(t.due, today())
      queue.push({ key: `t${t.id}`, kind: 'task', severity: t.priority === 'High' ? 'high' : 'normal', rank: 20 + (t.priority === 'High' ? 25 : 0) + Math.min(10, late / 3), title: t.name, detail: `${late} ${late === 1 ? 'day' : 'days'} late · ${name(t.assigneeId)}`, page: 'Add/Edit Projects', to: at('Add/Edit Projects', `open=${t.projectId}`) })
    }
    queue.sort((a, b) => b.rank - a.rank)

    // Upcoming: milestones to bill and invoices falling due, in date order.
    const until = new Date(Date.parse(today()) + 45 * 86_400_000).toISOString().slice(0, 10)
    const upcoming = [
      ...db.milestones.filter((m) => ids.has(m.projectId) && m.status !== 'Completed' && m.due >= today() && m.due <= until)
        .map((m) => ({ key: `m${m.id}`, date: m.due, kind: 'Milestone' as const, title: m.name, sub: `${project(m.projectId)?.woNumber} · ${project(m.projectId)?.name}`, amount: m.amountDue })),
      ...open.filter((i) => i.due >= today() && i.due <= until)
        .map((i) => ({ key: `i${i.id}`, date: i.due, kind: 'Invoice due' as const, title: `Invoice ${i.number}`, sub: `${i.milestone.name} · ${project(i.milestone.projectId)?.name}`, amount: balance(i) })),
    ].sort((a, b) => a.date.localeCompare(b.date))

    // Workload: projects a person manages or leads, and the tasks assigned to them.
    const stateOf = new Map(rows.map((r) => [r.p.id, r.state]))
    const people = (key: 'managerId' | 'proponentId'): Person[] => {
      const who = [...new Set(live.filter((p) => p.status !== 'Completed').map((p) => p[key]))]
      return who.map((id) => {
        const mine = live.filter((p) => p[key] === id && p.status !== 'Completed')
        const theirs = db.tasks.filter((t) => t.assigneeId === id && t.status !== 'Completed')
        return {
          id, name: name(id),
          active: mine.filter((p) => p.status === 'In Progress').length,
          planned: mine.filter((p) => p.status === 'Planned').length,
          open: theirs.length,
          late: theirs.filter((t) => t.due < today()).length,
          projects: mine.sort((a, b) => (a.status === b.status ? 0 : a.status === 'In Progress' ? -1 : 1)).map((p) => ({ id: p.id, wo: p.woNumber, name: p.name, status: p.status, state: stateOf.get(p.id) })),
        }
      }).sort((a, b) => b.active - a.active || b.open - a.open)
    }

    return {
      live, rows,
      status: { 'In Progress': live.filter((p) => p.status === 'In Progress').length, Planned: live.filter((p) => p.status === 'Planned').length, Completed: live.filter((p) => p.status === 'Completed').length },
      health: { Healthy: count('Healthy'), 'At risk': count('At risk'), Critical: count('Critical') } as Record<HealthState, number>,
      budgetStates: { 'Under Budget': rows.filter((r) => r.budgetState === 'Under Budget').length, 'On Track': rows.filter((r) => r.budgetState === 'On Track').length, 'Over Budget': rows.filter((r) => r.over).length } as Record<Health, number>,
      completion: { actual: done / phasesAll, plan: due / phasesAll },
      onPlan: rows.filter((r) => r.actual >= r.plan).length,
      overdue: rows.filter((r) => r.latePhases > 0).length,
      budget: { total: rows.reduce((s, r) => s + r.budget, 0), spent: rows.reduce((s, r) => s + r.spent, 0), pending: rows.reduce((s, r) => s + r.pending, 0) },
      burn, cash, queue, upcoming,
      receivable: open.reduce((s, i) => s + balance(i), 0),
      aging: [
        { name: 'Not due', test: (d: number) => d <= 0 }, { name: '1–30', test: (d: number) => d > 0 && d <= 30 }, { name: '31–60', test: (d: number) => d > 30 && d <= 60 },
        { name: '61–90', test: (d: number) => d > 60 && d <= 90 }, { name: '90+', test: (d: number) => d > 90 },
      ].map((b) => { const list = open.filter((i) => b.test(daysBetween(i.due, today()))); return { name: b.name, count: list.length, amount: list.reduce((s, i) => s + balance(i), 0) } }),
      overdueTasks: tasks.length,
      matrix: PRIORITIES.map((pr) => ({ priority: pr, cells: HEALTH_STATES.map((s) => rows.filter((r) => r.p.priority === pr && r.state === s)) })),
      managers: people('managerId'),
      leads: people('proponentId'),
    }
}

export type Metrics = ReturnType<typeof compute>

/** Every figure is worked out once for a database, a filter and a day, then shared by every component that asks. */
const cache = new WeakMap<Db, Map<string, Metrics>>()
export function metricsFor(db: Db, filter: DashFilter): Metrics {
  const key = `${filter.manager}|${filter.months}|${today()}`
  let byFilter = cache.get(db)
  if (!byFilter) cache.set(db, (byFilter = new Map()))
  let m = byFilter.get(key)
  if (!m) byFilter.set(key, (m = compute(db, filter)))
  return m
}
export function useMetrics() {
  const { db } = useSession()
  return metricsFor(db, useFilter())
}

