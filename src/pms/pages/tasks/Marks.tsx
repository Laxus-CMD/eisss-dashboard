// Small pictures that replace sentences on the Tasks page. Each one keeps its words for screen readers and on hover,
// so nothing is lost, but the eye reads color and shape first.
import { CalendarDays } from 'lucide-react'
import { cn, daysBetween, formatDay } from '../../../lib'
import { today } from '../../clock'
import type { Task } from '../../model'
import { DUE_SOON_DAYS, isOverdue, isDueSoon, taskTiming } from '../../tasks'

/** "Sep 21", with the year only when it is not this year. */
export const shortDate = (iso: string) => formatDay(iso, iso.slice(0, 4) === today().slice(0, 4) ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' })

const TONE = { late: 'bg-late-bg text-late', soon: 'bg-soon-bg text-soon', mute: 'bg-side text-mute' } as const

/** How far off a due date is, as a short tag: 2d late, Today, Tomorrow, 3d. Nothing when it is a while away. */
export function Countdown({ t }: { t: Pick<Task, 'status' | 'due'> }) {
  const time = taskTiming(t)
  if (!t.due || t.status === 'Completed') return <span className="sr-only">{time.label}</span>
  const n = daysBetween(today(), t.due)
  const tag = n < 0 ? `${-n}d late` : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n <= DUE_SOON_DAYS ? `${n}d` : ''
  if (!tag) return <span className="sr-only">{time.label}</span>
  return <span title={time.label} className={cn('num inline-flex rounded-full px-2 text-xs font-medium leading-5', TONE[time.tone])}><span aria-hidden>{tag}</span><span className="sr-only">{time.label}</span></span>
}

/** The project deadline as a calendar chip. Rust once it has passed, amber within two weeks. */
export function DueChip({ due }: { due: string }) {
  if (!due) return <span className="inline-flex items-center gap-1 text-xs text-mute" title="Project due date not set"><CalendarDays size={13} aria-hidden /><span aria-hidden>None</span><span className="sr-only">Project due date not set</span></span>
  const n = daysBetween(today(), due)
  const tone = n < 0 ? 'late' : n <= 14 ? 'soon' : 'mute'
  const words = `Project due ${formatDay(due, { month: 'short', day: 'numeric', year: 'numeric' })}`
  return (
    <span title={words} className={cn('num inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-medium leading-6', TONE[tone])}>
      <CalendarDays size={13} aria-hidden /><span aria-hidden>{shortDate(due)}</span><span className="sr-only">{words}</span>
    </span>
  )
}

type Kind = 'late' | 'soon' | 'doing' | 'todo'
const KIND: Record<Kind, { fill: string; word: string }> = {
  late: { fill: 'bg-late', word: 'overdue' },
  soon: { fill: 'bg-soon', word: 'due soon' },
  doing: { fill: 'bg-info', word: 'in progress' },
  todo: { fill: 'bg-silver/60', word: 'not started' },
}
const kindOf = (t: Task): Kind => (isOverdue(t) ? 'late' : isDueSoon(t) ? 'soon' : t.status === 'In Progress' ? 'doing' : 'todo')
const MOST = 12

/** One mark per open task, worst first: rust overdue, amber due soon, blue in progress, grey not started. */
export function OpenStrip({ tasks }: { tasks: Task[] }) {
  const open = tasks.filter((t) => t.status !== 'Completed')
  if (!open.length) return <span className="text-xs text-mute">All done</span>
  const order: Kind[] = ['late', 'soon', 'doing', 'todo']
  const kinds = open.map(kindOf).sort((a, b) => order.indexOf(a) - order.indexOf(b))
  const counts = order.map((k) => [k, kinds.filter((x) => x === k).length] as const).filter(([, n]) => n)
  const words = `${open.length} open: ${counts.map(([k, n]) => `${n} ${KIND[k].word}`).join(', ')}`
  return (
    <span title={words} className="inline-flex items-center gap-2">
      <span aria-hidden className="flex items-center gap-1">
        {kinds.slice(0, MOST).map((k, i) => <span key={i} className={cn('h-3 w-1.5 rounded-full', KIND[k].fill)} />)}
        {kinds.length > MOST && <span className="num text-xs text-mute">+{kinds.length - MOST}</span>}
      </span>
      <span aria-hidden className="num text-sm font-medium">{open.length}</span>
      <span className="sr-only">{words}</span>
    </span>
  )
}

/** Subtasks as a short bar of equal parts: ink when done, rust when overdue, grey while open. */
export function SubBar({ subs }: { subs: Task[] }) {
  const done = subs.filter((s) => s.status === 'Completed').length
  const late = subs.filter((s) => isOverdue(s)).length
  const words = `${done} of ${subs.length} subtasks done${late ? `, ${late} overdue` : ''}`
  const parts = [...subs].sort((a, b) => Number(b.status === 'Completed') - Number(a.status === 'Completed') || Number(isOverdue(b)) - Number(isOverdue(a)))
  return (
    <span title={words} className="mt-2 flex items-center gap-2">
      <span aria-hidden className="flex w-24 gap-1">
        {parts.map((s) => <span key={s.id} className={cn('h-1.5 flex-1 rounded-full', s.status === 'Completed' ? 'bg-ink' : isOverdue(s) ? 'bg-late' : 'bg-line')} />)}
      </span>
      <span aria-hidden className={cn('num text-xs', late ? 'font-medium text-late' : done === subs.length ? 'text-good' : 'text-mute')}>{done}/{subs.length}</span>
      <span className="sr-only">{words}</span>
    </span>
  )
}

/** What the strip colors mean, said once above the list. */
export function StripKey() {
  return (
    <p aria-hidden className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
      {(['late', 'soon', 'doing', 'todo'] as Kind[]).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className={cn('h-3 w-1.5 rounded-full', KIND[k].fill)} />{KIND[k].word[0]!.toUpperCase() + KIND[k].word.slice(1)}</span>)}
    </p>
  )
}
