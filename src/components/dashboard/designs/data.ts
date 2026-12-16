// One set of figures for every dashboard design, so the designs can be compared on the same data.
import { useMemo } from 'react'
import { daysBetween } from '../../../lib'
import { href } from '../../../nav'
import { today } from '../../../pms/clock'
import { addDays, PHASES, type Db, type Priority, type Project, type Task } from '../../../pms/model'
import { invoiceStatus, paidOn, phaseStatus } from '../../../pms/rules'
import { nameOf, useSession } from '../../../pms/store'
import { isOverdue, projectDue, projectSummary, type ScheduleHealth } from '../../../pms/tasks'

export type EventKind = 'task' | 'phase' | 'milestone' | 'invoice'
export interface DashEvent { id: string; date: string; kind: EventKind; title: string; sub: string; to: string; amount?: number; days: number }
export interface ProjectLine {
  p: Project; manager: string; customer: string; progress: number; due: string; priority: Priority; health: ScheduleHealth
  open: number; done: number; overdue: number; total: number; team: string[]; phase: { name: string; start: string; end: string } | null
}

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'
export const initials = initialsOf

/** Everything the designs draw, worked out once per database. */
export function designData(db: Db, now = today()) {
  const live = db.projects.filter((p) => !p.archived)
  const liveIds = new Set(live.map((p) => p.id))
  const tasks = db.tasks.filter((t) => liveIds.has(t.projectId))
  const top = tasks.filter((t) => !t.parentId)
  const active = live.filter((p) => p.status === 'In Progress')

  const projects: ProjectLine[] = active.map((p) => {
    const own = top.filter((t) => t.projectId === p.id)
    const s = projectSummary(p, db.tasks, now)
    const current = p.phases.find((ph) => phaseStatus(ph) === 'In Progress') ?? p.phases.find((ph) => phaseStatus(ph) === 'Planned') ?? null
    return {
      p, manager: nameOf.emp(db, p.managerId), customer: nameOf.customer(db, p.customerId),
      progress: p.phases.length ? p.phases.filter((ph) => phaseStatus(ph) === 'Completed').length / p.phases.length : 0,
      due: projectDue(p), priority: p.priority, health: s.health,
      open: own.filter((t) => t.status !== 'Completed').length, done: own.filter((t) => t.status === 'Completed').length,
      overdue: own.filter((t) => isOverdue(t, now)).length, total: own.length,
      team: [...new Set(own.map((t) => t.assigneeId).filter(Boolean))].map((id) => nameOf.emp(db, id)),
      phase: current ? { name: PHASES.find((x) => x.id === current.phaseId)?.name ?? 'Phase', start: current.plannedStart, end: current.plannedEnd } : null,
    }
  }).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))

  const count = (st: Task['status']) => top.filter((t) => t.status === st).length
  const overdueTasks = top.filter((t) => isOverdue(t, now)).sort((a, b) => a.due.localeCompare(b.due))
  const since = (d: number) => addDays(now, -d)
  const doneIn = (from: string, to: string) => tasks.filter((t) => t.status === 'Completed' && t.completedOn > from && t.completedOn <= to).length
  const done30 = doneIn(since(30), now), donePrev = doneIn(since(60), since(30))

  // Every dated thing still to happen, or late, across the four kinds of work.
  const events: DashEvent[] = []
  const proj = new Map(live.map((p) => [p.id, p]))
  const pname = (id: string) => proj.get(id)?.name ?? ''
  for (const t of top) if (t.status !== 'Completed' && t.due) events.push({ id: `t${t.id}`, date: t.due, kind: 'task', title: t.name, sub: `${pname(t.projectId)} · ${nameOf.emp(db, t.assigneeId)}`, to: `${href('Project Tasks')}?project_id=${t.projectId}`, days: daysBetween(now, t.due) })
  for (const p of live) for (const ph of p.phases) if (phaseStatus(ph) !== 'Completed' && ph.plannedEnd) events.push({ id: `p${p.id}${ph.phaseId}`, date: ph.plannedEnd, kind: 'phase', title: `${PHASES.find((x) => x.id === ph.phaseId)?.name ?? 'Phase'} ends`, sub: p.name, to: `${href('Add/Edit Projects')}?open=${p.id}`, days: daysBetween(now, ph.plannedEnd) })
  for (const m of db.milestones) {
    if (!liveIds.has(m.projectId)) continue
    if (m.status !== 'Completed' && m.due) events.push({ id: `m${m.id}`, date: m.due, kind: 'milestone', title: m.name, sub: pname(m.projectId), to: `${href('Project Milestones')}?open=${m.projectId}`, amount: m.amountDue, days: daysBetween(now, m.due) })
    for (const i of m.invoices) {
      const st = invoiceStatus(i)
      if (st === 'Paid' || st === 'Cancelled' || st === 'Draft' || !i.due) continue
      events.push({ id: `i${i.id}`, date: i.due, kind: 'invoice', title: `Invoice ${i.number}`, sub: pname(m.projectId), to: `${href('Project Milestones')}?open=${m.projectId}`, amount: i.amount - paidOn(i), days: daysBetween(now, i.due) })
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date))

  // Tasks completed and falling due, day by day, for the last 30 days.
  const days = Array.from({ length: 30 }, (_, i) => addDays(now, i - 29))
  const daily = days.map((d) => ({ day: d, completed: tasks.filter((t) => t.completedOn === d).length, due: top.filter((t) => t.due === d).length }))

  const audit = [...db.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8).map((a) => ({ ...a, who: nameOf.user(db, a.userId) }))
  const team = db.employees.filter((e) => !e.archived)

  return {
    now, live, active, projects, tasks, top, events, daily, audit, team,
    counts: { total: top.length, done: count('Completed'), progress: count('In Progress'), todo: count('Not Started'), overdue: overdueTasks.length },
    overdueTasks, done30, donePrev,
  }
}

export type DesignData = ReturnType<typeof designData>

export function useDesignData() {
  const { db } = useSession()
  return useMemo(() => designData(db), [db])
}

/** The change from one number to another as a whole percent, or null with nothing to compare. */
export const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null)
