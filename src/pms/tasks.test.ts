import { describe, expect, it } from 'vitest'
import { sampleData, type Phase, type Project, type Task } from './model'
import { matchProject, PREFIXES, projectDue, projectSummary, scheduleHealth, subtaskCount, taskTiming, taskTree } from './tasks'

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
