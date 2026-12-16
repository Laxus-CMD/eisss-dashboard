// Schedule: what a project manager needs from the timeline on the list, with nothing to set up. Where the project
// is now, how many days are left or how late it is, and one bar: work done against the time already used.
import { cn, daysBetween } from '../../../lib'
import { shortDay } from '../../../components/project/Signals'
import { currentStage, type Facts } from '../../health'
import { today } from '../../clock'
import type { Project } from '../../model'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const pc = (n: number) => `${Math.round(n * 100)}%`

export type Pace = 'done' | 'ahead' | 'on track' | 'behind' | 'late' | 'waiting' | 'unset'
export interface Schedule { stage: string; note: string; pace: Pace; work: number; time: number | null; finish: string }

/** Reads the schedule from the phase dates the project already has. */
export function scheduleOf(p: Project, f: Pick<Facts, 'actual'>, now = today()): Schedule {
  const stage = currentStage(p)
  const starts = p.phases.map((ph) => ph.plannedStart).filter(Boolean).sort()
  const ends = p.phases.map((ph) => ph.plannedEnd).filter(Boolean).sort()
  const start = p.kickoff || starts[0] || ''
  const finish = ends[ends.length - 1] ?? ''
  const base = { stage: stage.name, work: f.actual, finish }
  if (p.status === 'Completed') return { ...base, work: 1, time: 1, note: p.closedOn ? `Closed ${shortDay(p.closedOn)}` : 'Closed', pace: 'done' }
  if (p.status === 'Planned') return { ...base, time: null, note: stage.note ?? 'No kickoff date yet', pace: stage.late ? 'late' : 'waiting' }
  if (!start || !finish) return { ...base, time: null, note: 'No planned dates yet', pace: 'unset' }
  const span = Math.max(1, daysBetween(start, finish))
  const time = Math.min(1, Math.max(0, daysBetween(start, now) / span))
  const left = daysBetween(now, finish)
  const note = left > 0 ? `${days(left)} left · ends ${shortDay(finish)}` : left === 0 ? 'Ends today' : `${days(-left)} past the planned end`
  const pace: Pace = left < 0 || stage.late ? 'late' : time - f.actual > 0.15 ? 'behind' : f.actual - time > 0.15 ? 'ahead' : 'on track'
  return { ...base, time, note: stage.late && stage.note && left >= 0 ? `${stage.note} · ends ${shortDay(finish)}` : note, pace }
}

const FILL: Record<Pace, string> = { done: 'bg-good-mark/70', ahead: 'bg-good-mark/70', 'on track': 'bg-projects/70', behind: 'bg-soon-mark/70', late: 'bg-late/45', waiting: 'bg-silver', unset: 'bg-silver' }
// Late already reads in the note under the stage, so only Behind and Ahead get a word.
const WORD: Partial<Record<Pace, string>> = { behind: 'Behind', ahead: 'Ahead' }

export function ScheduleCell({ p, f, className }: { p: Project; f: Facts; className?: string }) {
  const s = scheduleOf(p, f)
  return (
    <span className={cn('block min-w-0', className)}>
      <span className="flex items-baseline gap-2">
        <span className="truncate text-sm font-medium">{s.stage}</span>
        {WORD[s.pace] && <span className={cn('shrink-0 text-xs font-medium', s.pace === 'behind' ? 'text-soon' : 'text-good')}>{WORD[s.pace]}</span>}
      </span>
      <span className={cn('num block truncate text-xs', s.pace === 'late' ? 'text-late' : 'text-mute')}>{s.note}</span>
      {s.time !== null && (
        <span aria-hidden className="relative mt-2 block h-1 w-full max-w-48 rounded-full bg-line">
          <span className={cn('absolute inset-y-0 left-0 rounded-full', FILL[s.pace])} style={{ width: pc(s.work) }} />
          {s.pace !== 'done' && <span className="absolute -top-1 h-3 w-px bg-mute" style={{ left: pc(s.time) }} />}
        </span>
      )}
      {s.time !== null && <span className="sr-only">{pc(s.work)} of phases done, {pc(s.time)} of the planned time used.</span>}
    </span>
  )
}
