// The project form in three sections. The rules are still the five checks in rules.ts (validateStep); this file only
// says which section shows each field, so an error can send the person to the right place.
import type { Db } from '../../model'
import { validateStep, type Draft, type Errors } from '../../rules'

export const SECTIONS = [
  { id: 'details', label: 'Project Details', hint: 'Work order, customer and team' },
  { id: 'plan', label: 'Delivery Plan', hint: 'Status, timing and phases' },
  { id: 'budget', label: 'Budget', hint: 'Lines and totals' },
] as const
export type SectionId = (typeof SECTIONS)[number]['id']

const PLAN = new Set(['status', 'priority', 'leadTime', 'leadUnit', 'kickoff', 'phases'])

/** The section that shows the field an error belongs to. Phase errors are keyed phase.<index>.<field>. */
export const sectionOf = (key: string): SectionId => (key === 'budgets' ? 'budget' : key.startsWith('phase') || PLAN.has(key) ? 'plan' : 'details')

/** Every rule the old five steps ran, at once, as the save has always done. */
export function validateAll(d: Draft, db: Db): Errors {
  return Object.assign({}, ...[0, 1, 2, 3, 4].map((s) => validateStep(s, d, db)))
}

/** How many errors each section holds. */
export function countBySection(e: Errors): Record<SectionId, number> {
  const n: Record<SectionId, number> = { details: 0, plan: 0, budget: 0 }
  for (const k of Object.keys(e)) n[sectionOf(k)]++
  return n
}
