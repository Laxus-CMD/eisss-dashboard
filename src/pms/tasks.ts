// Tasks, their subtasks and how a project's schedule is doing. The Tasks page reads this, so every count on it agrees.
// Workflow status (Not Started, In Progress, Completed) is what people set. Schedule health is worked out from the dates.
import { daysBetween } from '../lib'
import { today } from './clock'
import { CLASSIFICATIONS, WO_PREFIX, type Classification, type Project, type Task } from './model'

/** Open work due within this many calendar days counts as due soon, and makes a project at risk. */
export const DUE_SOON_DAYS = 3

/** What each work order prefix stands for, from the classification that sets it. One lookup for every screen. */
export const PREFIXES: { prefix: string; meaning: string }[] = CLASSIFICATIONS.map((c: Classification) => ({ prefix: WO_PREFIX[c], meaning: c }))

export const isOpen = (t: Task) => t.status !== 'Completed'

/** Top-level tasks first by due date, each followed by its subtasks. A subtask whose parent is gone shows as a task. */
export function taskTree(tasks: Task[]) {
  const ids = new Set(tasks.map((t) => t.id))
  const byDue = (a: Task, b: Task) => (a.due || '9999').localeCompare(b.due || '9999') || a.name.localeCompare(b.name)
  const top = tasks.filter((t) => !t.parentId || !ids.has(t.parentId)).sort(byDue)
  return top.map((t) => ({ task: t, subs: tasks.filter((s) => s.parentId === t.id).sort(byDue) }))
}

/** "2 of 3 done" for a parent row. */
export const subtaskCount = (subs: Task[]) => ({ done: subs.filter((s) => !isOpen(s)).length, total: subs.length })

export type Timing = { label: string; tone: 'late' | 'soon' | 'mute' }

/** A short word on when a task is due, next to its date. */
export function taskTiming(t: Pick<Task, 'status' | 'due'>, now = today()): Timing {
  if (!isOpen(t as Task)) return { label: 'Done', tone: 'mute' }
  if (!t.due) return { label: 'No due date', tone: 'mute' }
  const n = daysBetween(now, t.due)
  if (n < 0) return { label: n === -1 ? 'Overdue by 1 day' : `Overdue by ${-n} days`, tone: 'late' }
  if (n === 0) return { label: 'Due today', tone: 'soon' }
  if (n === 1) return { label: 'Due tomorrow', tone: 'soon' }
  return { label: `Due in ${n} days`, tone: n <= DUE_SOON_DAYS ? 'soon' : 'mute' }
}

export const isOverdue = (t: Task, now = today()) => isOpen(t) && !!t.due && t.due < now
export const isDueSoon = (t: Task, now = today()) => isOpen(t) && !!t.due && t.due >= now && daysBetween(now, t.due) <= DUE_SOON_DAYS

/**
 * The project's due date. Projects have no such field, so it is the latest planned end of any phase except Warranty,
 * which runs after the work is handed over. Empty when no phase has an end.
 */
export function projectDue(p: Pick<Project, 'phases'>) {
  return p.phases.filter((ph) => ph.phaseId !== 'ph4').map((ph) => ph.plannedEnd).filter(Boolean).sort().pop() ?? ''
}

export type ScheduleHealth = 'Overdue' | 'At risk' | 'On track' | 'No tasks' | 'No due dates' | 'Complete'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Why a project with work left needs attention, in short phrases. Empty when nothing does. */
export function healthReasons(due: string, tasks: Task[], now = today()): string[] {
  const open = tasks.filter(isOpen)
  if (!open.length) return []
  const why: string[] = []
  if (due && due < now) why.push(`Project deadline passed ${plural(-daysBetween(now, due), 'day')} ago`)
  else if (due && daysBetween(now, due) <= DUE_SOON_DAYS) { const n = daysBetween(now, due); why.push(n === 0 ? 'Project due today' : n === 1 ? 'Project due tomorrow' : `Project due in ${n} days`) }
  const late = open.filter((t) => isOverdue(t, now)).length
  const soon = open.filter((t) => isDueSoon(t, now)).length
  if (late) why.push(`${plural(late, 'task')} overdue`)
  if (soon) why.push(`${plural(soon, 'task')} due within ${DUE_SOON_DAYS} days`)
  return why
}

/**
 * How the schedule is doing. Overdue: the project's due date has passed and work remains. At risk: the project's due date
 * is within three days, or open work (a task or a subtask) is overdue or due within three days. On track: the rest of the
 * open work has dates.
 */
export function scheduleHealth(due: string, tasks: Task[], now = today()): ScheduleHealth {
  if (!tasks.length) return 'No tasks'
  const open = tasks.filter(isOpen)
  if (!open.length) return 'Complete'
  if (due && due < now) return 'Overdue'
  if (healthReasons(due, tasks, now).length) return 'At risk'
  return open.some((t) => t.due) ? 'On track' : 'No due dates'
}

/** Everything the compact summary shows. Progress counts top-level tasks; due soon and overdue count every open item. */
export function projectSummary(p: Project, all: Task[], now = today()) {
  const tasks = all.filter((t) => t.projectId === p.id)
  const top = taskTree(tasks).map((n) => n.task)
  const due = projectDue(p)
  return {
    due,
    health: scheduleHealth(due, tasks, now),
    reasons: healthReasons(due, tasks, now),
    done: top.filter((t) => !isOpen(t)).length,
    total: top.length,
    subtasks: tasks.length - top.length,
    open: tasks.filter(isOpen).length,
    dueSoon: tasks.filter((t) => isDueSoon(t, now)).length,
    overdue: tasks.filter((t) => isOverdue(t, now)).length,
  }
}

/** Projects a search matches: by name, full work order number or its prefix, case ignored. */
export function matchProject(p: Pick<Project, 'name' | 'woNumber'>, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return p.name.toLowerCase().includes(q) || p.woNumber.toLowerCase().includes(q)
}

/** A task and its subtasks, so a delete takes them together. */
export const withSubtasks = (tasks: Task[], id: string) => tasks.filter((t) => t.id === id || t.parentId === id)

export type QueueItem = { task: Task; subs: Task[]; when: string; lateSubs: number }

/**
 * Open work across projects. A task is listed when it or one of its subtasks is open, and sorts by its earliest open
 * date, so overdue work comes first, most overdue at the top, then upcoming deadlines.
 */
export function taskQueue(tasks: Task[], now = today()): QueueItem[] {
  return taskTree(tasks)
    .filter(({ task, subs }) => isOpen(task) || subs.some(isOpen))
    .map(({ task, subs }) => {
      const dates = [task, ...subs].filter((t) => isOpen(t) && t.due).map((t) => t.due).sort()
      return { task, subs, when: dates[0] ?? '9999', lateSubs: subs.filter((t) => isOverdue(t, now)).length }
    })
    .sort((a, b) => a.when.localeCompare(b.when) || a.task.name.localeCompare(b.task.name))
}

const RANK: ScheduleHealth[] = ['Overdue', 'At risk', 'On track', 'No due dates', 'No tasks', 'Complete']

/** Portfolio order: Overdue, then At risk, then On track; inside each, the nearest project deadline first and undated last. */
export function byUrgency(a: { name: string; health: ScheduleHealth; due: string }, b: { name: string; health: ScheduleHealth; due: string }) {
  return RANK.indexOf(a.health) - RANK.indexOf(b.health) || (a.due || '9999').localeCompare(b.due || '9999') || a.name.localeCompare(b.name)
}

/** Quick views over open work. Next 7 days is work due from today through a week out. */
export const VIEWS = [
  { id: 'all', label: 'All open' },
  { id: 'mine', label: 'Mine' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'week', label: 'Next 7 days' },
] as const
export type View = (typeof VIEWS)[number]['id']

export function inView(t: Task, view: View, me: string, now = today()) {
  if (!isOpen(t)) return false
  if (view === 'mine') return !!me && t.assigneeId === me
  if (view === 'overdue') return isOverdue(t, now)
  if (view === 'week') return !!t.due && t.due >= now && daysBetween(now, t.due) <= 7
  return true
}

/** A task matches a search by its name, its description or the person it is assigned to. */
export function matchTask(t: Pick<Task, 'name' | 'description'>, query: string, assignee = '') {
  const q = query.trim().toLowerCase()
  return !q || `${t.name} ${t.description} ${assignee}`.toLowerCase().includes(q)
}

/**
 * Keeps the parts of a list that pass a test. A parent that passes keeps all its subtasks; a parent that does not stays
 * only to hold the subtasks that do.
 */
export function keepMatching<N extends { task: Task; subs: Task[] }>(nodes: N[], test: (t: Task) => boolean): N[] {
  return nodes.flatMap((n) => test(n.task) ? [n] : n.subs.some(test) ? [{ ...n, subs: n.subs.filter(test) }] : [])
}

/**
 * Progress of top-level tasks in the given projects, completed ones included. Each task counts in exactly one part:
 * done, open, or overdue (open and past its due date).
 */
export function completion(tasks: Task[], projectIds: Set<string>, now = today()) {
  const inScope = tasks.filter((t) => projectIds.has(t.projectId))
  const ids = new Set(inScope.map((t) => t.id))
  const top = inScope.filter((t) => !t.parentId || !ids.has(t.parentId))
  const done = top.filter((t) => !isOpen(t)).length
  const overdue = top.filter((t) => isOverdue(t, now)).length
  return { total: top.length, done, overdue, open: top.length - done - overdue }
}
