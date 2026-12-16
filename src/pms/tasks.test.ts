import { describe, expect, it } from 'vitest'
import { sampleData, type Phase, type Project, type Task } from './model'
import { tasksDemo } from './sample'
import { byUrgency, completion, healthReasons, matchProject, PREFIXES, projectDue, projectSummary, scheduleHealth, subtaskCount, taskQueue, taskTiming, taskTree } from './tasks'

const NOW = '2026-09-23'
let n = 0
const task = (due: string, status: Task['status'] = 'Not Started', parentId?: string): Task => ({ id: `t${++n}`, projectId: 'p1', ...(parentId ? { parentId } : {}), name: `Task ${n}`, description: '', status, assigneeId: 'e1', due, completedOn: status === 'Completed' ? NOW : '', priority: 'Medium' })
const ph = (phaseId: string, plannedEnd: string): Phase => ({ phaseId, plannedStart: '2026-01-01', plannedEnd, actualStart: '', actualEnd: '' })

describe('timing next to a due date', () => {
  it('says how far off the date is, in words', () => {
    expect(taskTiming(task('2026-09-22'), NOW)).toEqual({ label: 'Overdue by 1 day', tone: 'late' })
    expect(taskTiming(task('2026-09-13'), NOW).label).toBe('Overdue by 10 days')
    expect(taskTiming(task(NOW), NOW)).toEqual({ label: 'Due today', tone: 'soon' })
    expect(taskTiming(task('2026-09-24'), NOW)).toEqual({ label: 'Due tomorrow', tone: 'soon' })
    expect(taskTiming(task('2026-09-26'), NOW)).toEqual({ label: 'Due in 3 days', tone: 'soon' })
    expect(taskTiming(task('2026-09-27'), NOW)).toEqual({ label: 'Due in 4 days', tone: 'mute' })
  })
  it('never calls finished work late', () => expect(taskTiming(task('2026-01-01', 'Completed'), NOW).label).toBe('Done'))
})

describe('schedule health', () => {
  it('names the states with no dated open work', () => {
    expect(scheduleHealth('2026-12-01', [], NOW)).toBe('No tasks')
    expect(scheduleHealth('2026-12-01', [task('2026-09-01', 'Completed')], NOW)).toBe('Complete')
    expect(scheduleHealth('2026-12-01', [task('')], NOW)).toBe('No due dates')
  })
  it('is overdue once the project date passes with work left', () => {
    expect(scheduleHealth('2026-09-22', [task('2026-10-30')], NOW)).toBe('Overdue')
    expect(scheduleHealth('2026-09-22', [task('2026-09-01', 'Completed')], NOW)).toBe('Complete')
  })
  it('is at risk when any open task or subtask is late or due within three days', () => {
    const parent = task('2026-10-30')
    expect(scheduleHealth('2026-12-01', [parent, task('2026-10-01', 'Not Started', parent.id)], NOW)).toBe('On track')
    expect(scheduleHealth('2026-12-01', [parent, task('2026-09-26', 'Not Started', parent.id)], NOW)).toBe('At risk')
    expect(scheduleHealth('2026-12-01', [parent, task('2026-09-20', 'In Progress', parent.id)], NOW)).toBe('At risk')
    expect(scheduleHealth('', [task('2026-09-24')], NOW)).toBe('At risk')
  })
  it('is at risk when the project deadline is close, even with no task late, and says why', () => {
    const far = [task('2026-12-01', 'In Progress')]
    expect(scheduleHealth('2026-09-25', far, NOW)).toBe('At risk')
    expect(healthReasons('2026-09-25', far, NOW)).toEqual(['Project due in 2 days'])
    expect(healthReasons('2026-09-20', far, NOW)).toEqual(['Project deadline passed 3 days ago'])
    expect(healthReasons('2026-12-31', [task('2026-09-21'), task('2026-09-22'), task('2026-09-24')], NOW)).toEqual(['2 tasks overdue', '1 task due within 3 days'])
    expect(healthReasons('2026-09-25', [task('2026-09-01', 'Completed')], NOW)).toEqual([])
  })
  it('keeps workflow status out of it: a task in progress is on track if its date is far', () => {
    expect(scheduleHealth('', [task('2026-11-01', 'In Progress')], NOW)).toBe('On track')
  })
})

describe('the task hierarchy', () => {
  it('puts subtasks under their parent and counts what is done', () => {
    const a = task('2026-10-05'), b = task('2026-09-30')
    const subs = [task('2026-10-02', 'Completed', a.id), task('2026-10-01', 'Not Started', a.id), task('2026-09-29', 'Completed', a.id)]
    const tree = taskTree([a, ...subs, b])
    expect(tree.map((x) => x.task.id)).toEqual([b.id, a.id])
    expect(tree[1]!.subs.map((s) => s.due)).toEqual(['2026-09-29', '2026-10-01', '2026-10-02'])
    expect(subtaskCount(tree[1]!.subs)).toEqual({ done: 2, total: 3 })
  })
  it('shows a subtask whose parent is gone as a task, so it is never lost', () => {
    expect(taskTree([task('2026-10-01', 'Not Started', 'gone')])).toHaveLength(1)
  })
  it('counts top-level tasks for progress, and every open item for due soon and overdue', () => {
    const p = { id: 'p1', phases: [ph('ph1', '2026-11-01')] } as unknown as Project
    const a = task('2026-10-10', 'Completed')
    const s = projectSummary(p, [a, task('2026-09-24', 'Not Started', a.id), task('2026-09-20'), task('2026-11-01')], NOW)
    expect(s).toMatchObject({ due: '2026-11-01', health: 'At risk', done: 1, total: 3, subtasks: 1, dueSoon: 1, overdue: 1 })
  })
})

describe('the queue across projects', () => {
  it('lists open work most overdue first, then upcoming, and keeps a parent while a subtask is open', () => {
    const done = task('2026-09-01', 'Completed')
    const later = task('2026-10-10'), soon = task('2026-09-24'), old = task('2026-09-10'), recent = task('2026-09-20')
    const q = taskQueue([later, soon, done, old, recent, task('2026-09-15', 'In Progress', done.id)], NOW)
    expect(q.map((x) => x.task.id)).toEqual([old.id, done.id, recent.id, soon.id, later.id])
    expect(q[1]!.lateSubs).toBe(1)
  })
  it('opens the Tasks demo on Grid Tie Study, Sep 14, overdue', () => {
    const db = tasksDemo()
    expect(db.projects.map((p) => p.name).sort()).toEqual(['Bag Filter Controls', 'Grid Tie Study', 'Internal ERP Rollout'])
    expect(db.tasks.filter((t) => t.projectId === db.projects.find((p) => p.name === 'Internal ERP Rollout')!.id)).toHaveLength(0)
    const first = taskQueue(db.tasks, NOW)[0]!.task
    expect([first.name, db.projects.find((p) => p.id === first.projectId)!.name, first.due]).toEqual(['Prepare method statement', 'Grid Tie Study', '2026-09-14'])
    expect(taskTiming(first, NOW).tone).toBe('late')
  })
})

describe('project due date and search', () => {
  it('takes the last planned end before warranty, or none', () => {
    expect(projectDue({ phases: [ph('ph1', '2026-10-01'), ph('ph2', '2026-11-15'), ph('ph4', '2027-11-15')] })).toBe('2026-11-15')
    expect(projectDue({ phases: [] })).toBe('')
  })
  it('finds a project by name, full number or prefix', () => {
    const p = { name: 'Bag Filter Controls', woNumber: 'WOS-0826-002' }
    for (const q of ['bag filter', 'WOS-0826-002', 'wos', 'wos-0826', '']) expect(matchProject(p, q)).toBe(true)
    expect(matchProject(p, 'WOT')).toBe(false)
  })
  it('gives every prefix in use a meaning', () => {
    const db = sampleData()
    const used = new Set(db.projects.map((p) => p.woNumber.split('-')[0]))
    for (const prefix of used) expect(PREFIXES.some((x) => x.prefix === prefix)).toBe(true)
  })
  it('ships the demo project with a parent task that has subtasks', () => {
    const db = sampleData()
    const demo = db.projects.find((p) => p.name === 'Bag Filter Controls')!
    expect(demo.woNumber).toBe('WOS-0826-002')
    const tree = taskTree(db.tasks.filter((t) => t.projectId === demo.id))
    expect(tree.find((x) => x.subs.length)?.subs).toHaveLength(3)
  })
})

describe('portfolio order', () => {
  it('puts Overdue first, then At risk, then On track, nearest project deadline first and undated last', () => {
    const p = (name: string, health: Parameters<typeof byUrgency>[0]['health'], due: string) => ({ name, health, due })
    const list = [p('a', 'On track', '2026-10-01'), p('b', 'At risk', ''), p('c', 'At risk', '2026-12-01'), p('d', 'Overdue', '2026-09-01'), p('e', 'At risk', '2026-10-01')]
    expect(list.sort(byUrgency).map((x) => x.name)).toEqual(['d', 'e', 'c', 'b', 'a'])
  })
})

describe('completion', () => {
  const t = (id: string, status: Task['status'], due: string, extra: Partial<Task> = {}): Task => ({ id, projectId: 'p1', name: id, description: '', status, assigneeId: '', due, completedOn: '', priority: 'Medium', ...extra })
  it('puts each top-level task in one part and leaves out subtasks and other projects', () => {
    const tasks = [
      t('a', 'Completed', '2026-09-01'),
      t('b', 'In Progress', '2026-09-30'),
      t('c', 'Not Started', '2026-09-10'),
      t('d', 'Not Started', ''),
      t('s', 'Not Started', '2026-09-01', { parentId: 'b' }),
      t('x', 'Not Started', '2026-09-01', { projectId: 'p2' }),
    ]
    expect(completion(tasks, new Set(['p1']), NOW)).toEqual({ total: 4, done: 1, open: 2, overdue: 1 })
  })
  it('is empty when no project is in scope', () => {
    expect(completion([], new Set(), NOW)).toEqual({ total: 0, done: 0, open: 0, overdue: 0 })
  })
})
