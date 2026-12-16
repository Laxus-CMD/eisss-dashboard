import { today } from '../../clock'
import type { Task, TaskStatus } from '../../model'
import { commit, toast } from '../../store'
import { withSubtasks } from '../../tasks'
import { day } from '../../ui'

export function moveTask(t: Task, status: TaskStatus) {
  if (t.status === status) return
  commit({ action: 'update', type: 'Task', refId: t.id, ref: t.name, old: { task_status: t.status }, new: { task_status: status } }, (d) => {
    const x = d.tasks.find((k) => k.id === t.id)!
    x.status = status
    x.completedOn = status === 'Completed' ? today() : ''
  })
  toast(`${t.name} moved to ${status}`)
}

/** Deletes a task with its subtasks, so none is left without a parent. */
export function deleteTask(all: Task[], t: Task) {
  const gone = new Set(withSubtasks(all, t.id).map((k) => k.id))
  commit({ action: 'delete', type: 'Task', refId: t.id, ref: t.name, old: { task_name: t.name, subtasks: gone.size - 1 }, new: null }, (d) => { d.tasks = d.tasks.filter((k) => !gone.has(k.id)) })
  toast(gone.size > 1 ? `Task and ${gone.size - 1} subtask${gone.size === 2 ? '' : 's'} deleted` : 'Task deleted')
}

/** Moves a task's due date from the list. */
export function setDue(t: Task, due: string) {
  if (!due || due === t.due) return
  commit({ action: 'update', type: t.parentId ? 'Subtask' : 'Task', refId: t.id, ref: t.name, old: { due_date: t.due }, new: { due_date: due } }, (d) => { d.tasks.find((k) => k.id === t.id)!.due = due })
  toast(`${t.name} now due ${day(due)}`)
}
