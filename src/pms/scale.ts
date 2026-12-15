// Grows the sample database to a given size, to see how the app holds up with more data. Used by tests and `npm run perf` only.
import { sampleData, seeded, WO_PREFIX, type Db, type Project } from './model'

export interface Size { projects: number; entries: number }
/** The size the prototype is measured against. */
export const TARGET: Size = { projects: 2000, entries: 5000 }

/**
 * The sample plus copies of its own projects, so the mix of classes, dates and spending stays realistic.
 * Each copy brings its phases, budget, milestones, invoices and tasks under new ids. The same size always gives the same data.
 */
export function scaledData(size: Size, seed = 20260923): Db {
  const db = sampleData()
  if (size.projects < db.projects.length || size.entries < db.entries.length) throw new Error(`The sample already has ${db.projects.length} projects and ${db.entries.length} cost entries.`)
  const r = seeded(seed)
  let n = 0
  const id = (p: string) => `${p}-s${(++n).toString(36)}`

  // Every project gets phases and milestones. A few internal ones in the sample have none, so they borrow from a full one.
  const billed = new Set(db.milestones.map((m) => m.projectId))
  const full = db.projects.filter((p) => p.phases.length && p.budgets.length && billed.has(p.id))
  const milestonesOf = (from: Project, to: string) => db.milestones.filter((m) => m.projectId === from.id).map((m) => ({
    ...m, id: id('ms'), projectId: to,
    invoices: m.invoices.map((i) => ({ ...i, id: id('inv'), number: `${i.number}-${n.toString(36)}`, payments: i.payments.map((x) => ({ ...x, id: id('pay') })) })),
  }))
  const extraMilestones: Db['milestones'] = []
  for (const p of db.projects) {
    const like = full.find((f) => f.status === p.status) ?? full[0]!
    if (!p.phases.length) { p.phases = structuredClone(like.phases); p.kickoff = like.kickoff }
    if (!billed.has(p.id)) extraMilestones.push(...milestonesOf(like, p.id))
  }

  const projects: Project[] = []
  const tasks: Db['tasks'] = []
  while (db.projects.length + projects.length < size.projects) {
    const from = r.pick(full)
    const pid = id('prj')
    const key = `${WO_PREFIX[from.classification]}-${from.woDate.slice(5, 7)}${from.woDate.slice(2, 4)}`
    db.seq[key] = (db.seq[key] ?? 0) + 1
    projects.push({
      ...structuredClone(from), id: pid, woNumber: `${key}-${String(db.seq[key]).padStart(3, '0')}`, name: `${from.name} ${projects.length + 2}`,
      budgets: from.budgets.map((b) => ({ ...b, id: id('bud') })),
    })
    extraMilestones.push(...milestonesOf(from, pid))
    tasks.push(...db.tasks.filter((t) => t.projectId === from.id).map((t) => ({ ...t, id: id('tsk'), projectId: pid })))
  }

  // Cost entries go to the new projects in turn, so spending is spread out. Planned work has none, as in the sample.
  const entries: Db['entries'] = []
  const spending = [...projects, ...db.projects].filter((p) => p.status !== 'Planned')
  const samples = db.entries.filter((e) => e.status !== 'Cancelled')
  for (let i = 0; db.entries.length + entries.length < size.entries; i++) {
    const p = spending[i % spending.length]!
    const b = r.pick(p.budgets)
    const from = r.pick(samples)
    const share = (b.amount * (0.1 + r.next() * 0.5)) / from.lines.length
    entries.push({
      ...from, id: id('ce'), number: `CE-${String(db.entries.length + entries.length + 1).padStart(4, '0')}`, projectId: p.id, budgetId: b.id,
      lines: from.lines.map((l) => {
        const gross = Math.round(share)
        const net = l.tax ? Math.round((gross / 1.12) * 100) / 100 : gross
        return { ...l, id: id('cl'), gross, net, tax: Math.round((gross - net) * 100) / 100 }
      }),
    })
  }
  return { ...db, projects: [...db.projects, ...projects], entries: [...db.entries, ...entries], tasks: [...db.tasks, ...tasks], milestones: [...db.milestones, ...extraMilestones] }
}
