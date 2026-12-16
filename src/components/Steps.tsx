// Where something is on its way, one stop at a time. Projects show their phases, purchasing papers their approvals.
import type { LucideIcon } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { cn } from '../lib'

export interface Step { key: string; name: string; icon: LucideIcon; state: 'done' | 'now' | 'late' | 'todo'; note?: string }
const DOT: Record<Step['state'], string> = { done: 'bg-ink text-white', now: 'bg-card text-ink ring-2 ring-inset ring-ink', late: 'bg-late text-white', todo: 'bg-side text-mute' }
const WORD: Record<Step['state'], string> = { done: 'done', now: 'under way', late: 'late', todo: 'not started' }

const say = (s: Step) => `${s.name}: ${s.note ?? WORD[s.state]}`

export const StepDot = ({ step: s }: { step: Step }) => <span title={say(s)} className={cn('grid size-7 shrink-0 place-items-center rounded-full', DOT[s.state])}><s.icon size={14} strokeWidth={1.75} aria-hidden /></span>

/** `dot` wraps each dot, to make it a button. The row is then a group of controls instead of one picture. */
export default function Steps({ steps, className, dot }: { steps: Step[]; className?: string; dot?: (s: Step, i: number, node: ReactNode) => ReactNode }) {
  return (
    <span {...(dot ? { role: 'group', 'aria-label': 'Phases' } : { role: 'img', 'aria-label': steps.map(say).join(', ') })} className={cn('flex w-full items-center', className)}>
      {steps.map((s, i) => (
        <Fragment key={s.key}>
          {dot ? dot(s, i, <StepDot step={s} />) : <StepDot step={s} />}
          {i < steps.length - 1 && <span className="h-0.5 flex-1 bg-line"><span className="block h-full bg-ink" style={{ width: s.state === 'done' ? '100%' : s.state === 'todo' ? 0 : '50%' }} /></span>}
        </Fragment>
      ))}
    </span>
  )
}
