// All fake data. Swap this out for a real API call later.
// Colors live in the components, so this file only holds facts.

/** The day these figures describe. Use today's date once the data is live. */
export const asOf = '2026-09-23'

export const portfolio = {
  total: 95,
  health: 'Critical',
  pastPlannedEnd: 15,
  highPriorityIssues: 0,
  /** Percent of projects finished, and what the plan called for by now. */
  completion: 72,
  completionPlan: 83,
  /** Approved purchase orders as a percent of the planned ones. */
  budgetUtilization: 0,
}

export type ProjectStatus = 'Completed' | 'In Progress' | 'Planned' | 'Cancelled'

export const projectDistribution: { status: ProjectStatus; count: number }[] = [
  { status: 'Completed', count: 68 },
  { status: 'In Progress', count: 22 },
  { status: 'Planned', count: 5 },
  { status: 'Cancelled', count: 0 },
]

export const riskLevels = [
  { label: 'High', count: 0 },
  { label: 'Medium', count: 86 },
  { label: 'Low', count: 1 },
]

/** Spend by budget category. */
export const budgetBurn = [
  { label: 'CapEx', value: 0 },
  { label: 'OpEx', value: 0 },
]

export type WorkloadPerson = {
  name: string
  /** Percent of capacity in use. */
  bandwidth: number
  projects?: number
}

export const managerWorkload: WorkloadPerson[] = [
  { name: 'Leonardo Fuentes', bandwidth: 100, projects: 16 },
  { name: 'Eugene Nagtalon', bandwidth: 100, projects: 10 },
  { name: 'Vicente Baluyot', bandwidth: 90, projects: 3 },
]

export const leadWorkload: WorkloadPerson[] = [
  { name: 'Dennis Tolentino', bandwidth: 100 },
  { name: 'Luisa Lauren Narida', bandwidth: 100 },
  { name: 'Cydheart Camacho', bandwidth: 100 },
  { name: 'Vicente Baluyot', bandwidth: 90 },
  { name: 'Vanessa Samelo', bandwidth: 90 },
  { name: 'Elaine Casabuena', bandwidth: 60 },
  { name: 'John Alvin Fuentes', bandwidth: 60 },
  { name: 'Charisma Pagadora', bandwidth: 30 },
  { name: 'Henry Fulleros', bandwidth: 30 },
  { name: 'Michael Ivan Bolena', bandwidth: 30 },
]

export type MilestoneStatus = 'Delayed' | 'At Risk' | 'On Track' | 'Completed'

export type Milestone = {
  workOrder: string
  projectName: string
  manager: string
  plannedEnd: string
  priority: 'High' | 'Medium' | 'Low'
  status: MilestoneStatus
}

export const milestones: Milestone[] = [
  { workOrder: 'WO-2026-0142', projectName: 'Substation Upgrade Phase 2', manager: 'Eugene Nagtalon', plannedEnd: '2026-10-15', priority: 'Medium', status: 'On Track' },
  { workOrder: 'WO-2026-0139', projectName: 'Transformer Retrofit', manager: 'Leonardo Fuentes', plannedEnd: '2026-09-30', priority: 'High', status: 'At Risk' },
  { workOrder: 'WO-2026-0135', projectName: 'Control Room Digitalization', manager: 'Vicente Baluyot', plannedEnd: '2026-11-02', priority: 'Medium', status: 'On Track' },
  { workOrder: 'WO-2026-0128', projectName: 'Cable Tray Replacement', manager: 'Eugene Nagtalon', plannedEnd: '2026-09-20', priority: 'Low', status: 'Delayed' },
  { workOrder: 'WO-2026-0121', projectName: 'SCADA Integration', manager: 'Leonardo Fuentes', plannedEnd: '2026-08-28', priority: 'High', status: 'Completed' },
]
