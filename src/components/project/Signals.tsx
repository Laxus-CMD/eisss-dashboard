// Small, quiet marks that say how a project is doing. Shared by the dashboard and the Projects page.
import { Circle, DraftingCompass, FileText, HardHat, Power, ShieldCheck, Zap, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn, formatDay } from '../../lib'
import { Meter } from '../Meter'
import { Status } from '../Pill'
import Steps, { StepDot, type Step } from '../Steps'
import type { Phase, Project } from '../../pms/model'
import { isLate, phaseName, type Facts } from '../../pms/health'
import { phaseStatus } from '../../pms/rules'

export const pct = (n: number) => `${Math.round(n * 100)}%`

/** Health for projects in progress, otherwise the status. */
export const HealthTag = ({ p, f }: { p: Project; f: Facts }) => <Status s={f.state ?? p.status} />

const ICON: Record<string, LucideIcon> = { ph1: DraftingCompass, ph2: HardHat, ph3: FileText, ph4: ShieldCheck, ph5: Power, ph6: Zap }
const DONE = { Completed: 'done', 'In Progress': 'now', Planned: 'todo' } as const

const step = (ph: Phase): Step => ({ key: ph.phaseId, name: phaseName(ph), icon: ICON[ph.phaseId] ?? Circle, state: isLate(ph) ? 'late' : DONE[phaseStatus(ph)] })

/** Every phase in order, with an icon for the work it is. Where the project is, at a glance. */
export function PhaseSteps({ phases, className, dot }: { phases: Phase[]; className?: string; dot?: (ph: Phase, i: number, node: ReactNode) => ReactNode }) {
  return phases.length ? <Steps className={className} steps={phases.map(step)} dot={dot && ((_, i, node) => dot(phases[i]!, i, node))} /> : <span className={cn('text-sm text-mute', className)}>No timeline yet</span>
}
export const PhaseDot = ({ ph }: { ph: Phase }) => <StepDot step={step(ph)} />

/** Work done, with a tick where the plan says it should be by today. */
export function PlanBar({ f, className }: { f: Facts; className?: string }) {
  const behind = Math.round((f.plan - f.actual) * 100)
  return (
    <span className={cn('flex items-center gap-3', className)} title={`${pct(f.actual)} of phases done, plan ${pct(f.plan)} by today`}>
      <Meter value={f.actual} plan={f.plan} color="rgb(var(--projects))" label={`${pct(f.actual)} of phases done, plan ${pct(f.plan)}`} />
      <span className="num w-16 shrink-0 whitespace-nowrap text-right text-sm">{pct(f.actual)}{behind > 0 && <span className="ml-1 text-xs text-late">−{behind}</span>}</span>
    </span>
  )
}

/** Spend against budget. Turns red only when over. */
export function BudgetBar({ f, className }: { f: Facts; className?: string }) {
  return (
    <span className={cn('flex items-center gap-3', className)} title={`${pct(f.used)} of the budget spent`}>
      <Meter value={f.used} color={f.over ? 'rgb(var(--late))' : 'rgb(var(--projects))'} label={`${pct(f.used)} of the budget spent`} />
      <span className={cn('num w-10 shrink-0 text-right text-sm', f.over && 'font-medium text-late')}>{pct(f.used)}</span>
    </span>
  )
}

/** Initials in a circle, with the full name on hover. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const short = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return <span title={name} aria-label={name} role="img" className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-paper text-xs font-medium text-mute ring-1 ring-line', className)}>{short}</span>
}

export const shortDay = (iso: string) => formatDay(iso, { month: 'short', day: 'numeric' })
