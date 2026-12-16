import { describe, expect, it } from 'vitest'
import { sampleData, type Invoice } from './model'
import { plannedMargin, profitTotals, projectProfits } from './profit'
import { actualsByLine, entryGross, projectBudget } from './rules'

const inv = (id: string, amount: number, stored: Invoice['stored'] = ''): Invoice => ({ id, number: id, amount, issued: '2026-01-01', due: '2026-02-01', stored, payments: [] })

describe('project profit', () => {
  it('takes value from milestones, billed from live invoices and cost from approved entries', () => {
    const db = sampleData()
    const p = db.projects.find((x) => x.budgets.length && db.entries.some((e) => e.projectId === x.id && e.status === 'Approved'))!
    db.milestones = [{ id: 'm1', projectId: p.id, name: 'A', description: '', amountDue: 1_000_000, due: '2026-03-01', status: 'Pending', invoices: [inv('a', 300_000), inv('b', 50_000, 'Draft'), inv('c', 70_000, 'Cancelled'), inv('d', 200_000, 'Sent')] }]
    const [r] = projectProfits(db, [p])
    const cost = db.entries.filter((e) => e.projectId === p.id && e.status === 'Approved' && p.budgets.some((b) => b.id === e.budgetId)).reduce((s, e) => s + entryGross(e), 0)
    expect(r).toMatchObject({ value: 1_000_000, billed: 500_000, budget: projectBudget(p) })
    expect(r!.cost).toBeCloseTo(cost)
    expect(r!.cost).toBeCloseTo(p.budgets.reduce((s, b) => s + (actualsByLine(db).get(b.id) ?? 0), 0))
  })

  it('totals gross profit and margins, and leaves a margin empty with nothing to divide by', () => {
    const p = sampleData().projects[0]!
    const rows = [{ p, value: 1000, budget: 700, billed: 600, cost: 450 }, { p, value: 500, budget: 450, billed: 0, cost: 100 }]
    expect(profitTotals(rows)).toEqual({ value: 1500, budget: 1150, billed: 600, cost: 550, profit: 50, margin: 50 / 600, planned: 350, plannedMargin: 350 / 1500 })
    expect(profitTotals([]).margin).toBeNull()
    expect(profitTotals([]).plannedMargin).toBeNull()
    expect(plannedMargin(rows[0]!)).toBeCloseTo(0.3)
    expect(plannedMargin({ ...rows[0]!, value: 0 })).toBeNull()
  })
})
