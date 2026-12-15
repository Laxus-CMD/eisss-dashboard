// Small, quiet marks that say how a project is doing. Shared by the dashboard and the Projects page.
import { cn, formatDay } from '../../lib'
import type { Phase, Project } from '../../pms/model'
import { isLate, phaseName, type Facts, type HealthState } from '../../pms/health'
import { phaseStatus } from '../../pms/rules'

export const pct = (n: number) => `${Math.round(n * 100)}%`

const DOT: Record<HealthState | 'Planned' | 'Completed', string> = { Healthy: 'bg-good-mark', 'At risk': 'bg-soon-mark', Critical: 'bg-late', Planned: 'bg-silver', Completed: 'bg-ink' }
const WORD: Record<HealthState | 'Planned' | 'Completed', string> = { Healthy: 'On track', 'At risk': 'At risk', Critical: 'Critical', Planned: 'Planned', Completed: 'Done' }
const TEXT: Record<HealthState | 'Planned' | 'Completed', string> = { Healthy: 'text-mute', 'At risk': 'text-soon', Critical: 'text-late', Planned: 'text-mute', Completed: 'text-mute' }

/** A dot and a word: health for projects in progress, otherwise the status. */
export function HealthTag({ p, f, word = true }: { p: Project; f: Facts; word?: boolean }) {
  const k = f.state ?? (p.status === 'Completed' ? 'Completed' : 'Planned')
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap text-sm', TEXT[k])} title={word ? undefined : WORD[k]}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[k])} />
      <span className={word ? undefined : 'sr-only'}>{WORD[k]}</span>
    </span>
  )
}

const segment = (ph: Phase) => (phaseStatus(ph) === 'Completed' ? 'bg-ink' : isLate(ph) ? 'bg-late' : phaseStatus(ph) === 'In Progress' ? 'bg-good-mark' : 'bg-line')
const segmentWord = (ph: Phase) => (phaseStatus(ph) === 'Completed' ? 'done' : isLate(ph) ? 'late' : phaseStatus(ph) === 'In Progress' ? 'under way' : 'not started')

/** One segment per phase, in order: done, under way, late or not started. Where the project is, at a glance. */
export function PhaseStrip({ phases, className }: { phases: Phase[]; className?: string }) {
  if (!phases.length) return <span className="text-xs text-mute">No timeline</span>
  const label = phases.map((ph) => `${phaseName(ph)}: ${segmentWord(ph)}`).join(', ')
  return (
    <span role="img" aria-label={label} title={label} className={cn('flex h-2 w-full gap-px', className)}>
      {phases.map((ph) => <span key={ph.phaseId} className={cn('h-full flex-1 first:rounded-l-full last:rounded-r-full', segment(ph))} />)}
    </span>
  )
}

/** Work done, with a tick where the plan says it should be by today. */
export function PlanBar({ f, className }: { f: Facts; className?: string }) {
  const behind = Math.round((f.plan - f.actual) * 100)
  return (
    <span className={cn('flex items-center gap-2', className)} title={`${pct(f.actual)} of phases done, plan ${pct(f.plan)} by today`}>
      <span className="relative h-1 flex-1 rounded-full bg-line">
        <span className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: pct(Math.min(1, f.actual)) }} />
        <span aria-hidden className="absolute -top-1 h-3 w-px bg-mute" style={{ left: pct(Math.min(1, f.plan)) }} />
      </span>
      <span className="num w-16 shrink-0 whitespace-nowrap text-right text-sm">{pct(f.actual)}{behind > 0 && <span className="ml-1 text-xs text-late">−{behind}</span>}</span>
    </span>
  )
}

/** Spend against budget. Turns red only when over. */
export function BudgetBar({ f, className }: { f: Facts; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)} title={`${pct(f.used)} of the budget spent`}>
      <span className="relative h-1 flex-1 rounded-full bg-line">
        <span className={cn('absolute inset-y-0 left-0 rounded-full', f.over ? 'bg-late' : 'bg-ink')} style={{ width: pct(Math.min(1, f.used)) }} />
      </span>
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
