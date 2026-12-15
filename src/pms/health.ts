// How a project is doing, from its own records. The dashboard and the Projects page both read this, so they always agree.
import { PHASES, type Db, type Milestone, type Phase, type Project } from './model'
import { daysBetween, formatDay } from '../lib'
import { today } from './clock'
import { actualsByLine, budgetHealth, invoiceStatus, phaseStatus, projectBudget, projectSpend, type Health } from './rules'

export type HealthState = 'Healthy' | 'At risk' | 'Critical'
export const HEALTH_STATES: HealthState[] = ['Healthy', 'At risk', 'Critical']

/** A phase that should have ended by today and has not. */
export const isLate = (ph: Phase) => phaseStatus(ph) !== 'Completed' && !!ph.plannedEnd && ph.plannedEnd < today()
export const phaseName = (ph: Phase) => PHASES.find((x) => x.id === ph.phaseId)?.name ?? ph.phaseId

export type Facts = {
  budget: number
  spent: number
  /** Share of the budget spent. */
  used: number
  budgetState: Health
  over: boolean
  latePhases: number
  /** Share of phases finished, and the share the plan says should be finished by today. */
  actual: number
  plan: number
  /** The phase under way, or the next one. Empty when every phase is done. */
  phase: string
  /** Only projects in progress have a health. Critical is over budget and behind plan; at risk is one of them. */
  state: HealthState | null
  /** The next milestone not yet completed. */
  next?: Milestone
  /** Unpaid invoices past their due date. */
  overdueInvoices: number
}

export function projectFacts(db: Db, p: Project, actuals = actualsByLine(db)): Facts {
  const budget = projectBudget(p), spent = projectSpend(db, p, actuals)
  const budgetState = budgetHealth(budget, spent, db.settings)
  const over = budgetState === 'Over Budget'
  const latePhases = p.phases.filter(isLate).length
  const n = p.phases.length || 1
  const current = p.phases.find((ph) => phaseStatus(ph) === 'In Progress') ?? p.phases.find((ph) => phaseStatus(ph) === 'Planned')
  const milestones = db.milestones.filter((m) => m.projectId === p.id)
  return {
    budget, spent, budgetState, over, latePhases,
    used: budget ? spent / budget : 0,
    actual: p.phases.filter((ph) => phaseStatus(ph) === 'Completed').length / n,
    plan: p.phases.filter((ph) => ph.plannedEnd && ph.plannedEnd <= today()).length / n,
    phase: current ? phaseName(current) : '',
    state: p.status !== 'In Progress' ? null : over && latePhases ? 'Critical' : over || latePhases ? 'At risk' : 'Healthy',
    next: milestones.filter((m) => m.status !== 'Completed').sort((a, b) => a.due.localeCompare(b.due))[0],
    overdueInvoices: milestones.flatMap((m) => m.invoices).filter((i) => i.due < today() && ['Unpaid', 'Partially Paid', 'Sent'].includes(invoiceStatus(i))).length,
  }
}

export interface Stage { name: string; note?: string; late?: boolean }
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const stageName = (ph: Phase) => phaseName(ph).replace(/\s*\/\s*/g, ' / ')
const starts = (word: string, date: string): Omit<Stage, 'name'> => {
  const left = daysBetween(today(), date)
  return left < 0 ? { note: `${word === 'Starts' ? 'Start' : word} ${days(-left)} late`, late: true } : { note: `${word} ${left ? formatDay(date) : 'today'}` }
}

/**
 * Where a project is now, in words, from its status and the actual dates on its phases. The order of the phases is
 * never used: the records have no field that names the current one, so when several are open it says so and picks none.
 */
export function currentStage(p: Pick<Project, 'status' | 'phases' | 'kickoff'>): Stage {
  if (p.status === 'Completed') return { name: 'Completed' }
  if (p.status === 'Planned') return { name: 'Awaiting kickoff', ...(p.kickoff ? starts('Kickoff', p.kickoff) : {}) }
  if (!p.phases.length) return { name: 'Stage not set', note: 'No timeline yet' }
  const under = p.phases.filter((ph) => phaseStatus(ph) === 'In Progress')
  if (under.length > 1) return { name: 'Stage not set', note: `Open: ${under.map(stageName).join(', ')}` }
  if (under[0]) return { name: stageName(under[0]), ...(isLate(under[0]) ? { note: `${days(daysBetween(under[0].plannedEnd, today()))} late`, late: true } : {}) }
  const ahead = p.phases.filter((ph) => phaseStatus(ph) === 'Planned')
  if (!ahead.length) return { name: 'Completed', note: 'Ready to close' }
  if (ahead.length === p.phases.length) return { name: 'Awaiting kickoff', ...(p.kickoff ? starts('Kickoff', p.kickoff) : {}) }
  // Between two stages: the one with the next planned start, if just one has it.
  const first = ahead.map((ph) => ph.plannedStart).filter(Boolean).sort()[0]
  const next = ahead.filter((ph) => ph.plannedStart === first)
  return first && next.length === 1 ? { name: stageName(next[0]!), ...starts('Starts', first) } : { name: 'Stage not set', note: 'No stage under way' }
}
