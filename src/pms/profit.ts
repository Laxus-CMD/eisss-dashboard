// Profit on projects. Contract value is what the milestones bill in total; cost is approved cost entries.
import type { Db, Project } from './model'
import { actualsByLine, projectBudget, sum } from './rules'

export interface ProjectProfit {
  p: Project
  /** What the project bills in total: the sum of its milestones. */
  value: number
  budget: number
  /** Invoiced so far, drafts and cancelled invoices left out. */
  billed: number
  /** Approved cost entries so far. */
  cost: number
}

/** The money behind each project: contract value, budget, invoiced and spent. */
export function projectProfits(db: Db, projects: Project[], actuals = actualsByLine(db)): ProjectProfit[] {
  return projects.map((p) => {
    const ms = db.milestones.filter((m) => m.projectId === p.id)
    return {
      p,
      value: sum(ms, (m) => m.amountDue),
      budget: projectBudget(p),
      billed: sum(ms.flatMap((m) => m.invoices.filter((i) => i.stored !== 'Draft' && i.stored !== 'Cancelled')), (i) => i.amount),
      cost: sum(p.budgets, (b) => actuals.get(b.id) ?? 0),
    }
  })
}

/**
 * Totals for the dashboard. Gross profit is what has been invoiced less what has been spent; the planned margin is
 * what the contracts would leave over the budgets. A margin is null when there is nothing to divide by.
 */
export function profitTotals(rows: ProjectProfit[]) {
  const value = sum(rows, (r) => r.value), budget = sum(rows, (r) => r.budget)
  const billed = sum(rows, (r) => r.billed), cost = sum(rows, (r) => r.cost)
  const profit = billed - cost, planned = value - budget
  return { value, budget, billed, cost, profit, margin: billed ? profit / billed : null, planned, plannedMargin: value ? planned / value : null }
}

/** A project's own planned margin, or null without a contract value. */
export const plannedMargin = (r: ProjectProfit) => (r.value ? (r.value - r.budget) / r.value : null)
