import { useState } from 'react'
import { today } from '../../clock'
import { PRIORITIES, TASK_STATUSES, type Task, type TaskStatus } from '../../model'
import { commit, nameOf, toast, uid, useSession } from '../../store'
import { Field, Sheet } from '../../ui'
import Picker from '../../../components/Picker'

/**
 * New task, new subtask or an edit. The project comes preselected from the page. A subtask keeps its parent's project,
 * and starts with the parent's assignee and due date.
 */
export function TaskForm({ task, projectId, parent, onClose }: { task?: Task; projectId: string; parent?: Task; onClose: () => void }) {
  const { db } = useSession()
  const [t, setT] = useState<Task>(task ?? {
    id: uid('tsk'), projectId: parent?.projectId ?? projectId, ...(parent ? { parentId: parent.id } : {}), name: '', description: '', status: 'Not Started',
    assigneeId: parent?.assigneeId ?? '', due: parent?.due ?? today(), completedOn: '', priority: parent?.priority ?? 'Medium',
  })
  const [e, setE] = useState<Record<string, string>>({})
  const isSub = !!t.parentId
  const kind = isSub ? 'subtask' : 'task'
  const parentName = isSub ? db.tasks.find((k) => k.id === t.parentId)?.name ?? '' : ''
  // A task with subtasks stays in its project, so they never split across two.
  const lockProject = !!task || isSub
  const save = () => {
    const x: Record<string, string> = {}
    if (!t.projectId) x.projectId = 'Pick a project.'
    if (!t.name.trim()) x.name = `${isSub ? 'Subtask' : 'Task'} name is required.`
    if (!t.assigneeId) x.assigneeId = `Assign the ${kind} to someone.`
    if (!t.due) x.due = 'Due date is required.'
    setE(x)
    if (Object.keys(x).length) return
    const fixed = { ...t, name: t.name.trim(), completedOn: t.status === 'Completed' ? t.completedOn || today() : '' }
    commit({ action: task ? 'update' : 'create', type: isSub ? 'Subtask' : 'Task', refId: t.id, ref: fixed.name, old: task ? { task_status: task.status, due_date: task.due } : null, new: { task_name: fixed.name, task_status: t.status, due_date: t.due, ...(isSub ? { parent_task: parentName } : {}) } }, (d) => {
      const i = d.tasks.findIndex((k) => k.id === t.id)
      if (i >= 0) d.tasks[i] = fixed
      else d.tasks.push(fixed)
    })
    toast(task ? `${isSub ? 'Subtask' : 'Task'} saved` : `${isSub ? 'Subtask' : 'Task'} added`)
    onClose()
  }
  const projects = db.projects.filter((p) => !p.archived && (p.status !== 'Completed' || p.id === t.projectId))
  const title = task ? `Edit ${kind}` : isSub ? 'New subtask' : 'New task'
  return (
    <Sheet open title={title} sub={isSub ? `Under ${parentName}` : t.projectId ? `${nameOf.wo(db, t.projectId)} · ${nameOf.project(db, t.projectId)}` : undefined} onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Save {kind}</button></>}>
      <div className="grid gap-4">
        {!lockProject && (
          <Field label="Project" required error={e.projectId}>{(p) => <Picker {...p} value={t.projectId} onChange={(ev) => setT({ ...t, projectId: ev.target.value })} className="input"><option value="">Select…</option>{projects.map((x) => <option key={x.id} value={x.id}>{x.woNumber} · {x.name}</option>)}</Picker>}</Field>
        )}
        <Field label={isSub ? 'Subtask name' : 'Task name'} required error={e.name}>{(p) => <input {...p} autoFocus value={t.name} onChange={(ev) => setT({ ...t, name: ev.target.value })} className="input" />}</Field>
        <Field label="Description">{(p) => <textarea {...p} rows={3} value={t.description} onChange={(ev) => setT({ ...t, description: ev.target.value })} className="input py-2" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Assigned to" required error={e.assigneeId}>{(p) => <Picker {...p} value={t.assigneeId} onChange={(ev) => setT({ ...t, assigneeId: ev.target.value })} className="input"><option value="">Select…</option>{db.employees.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.firstName} {x.lastName}</option>)}</Picker>}</Field>
          <Field label="Due date" required error={e.due}>{(p) => <input {...p} type="date" value={t.due} onChange={(ev) => setT({ ...t, due: ev.target.value })} className="input" />}</Field>
          <Field label="Status">{(p) => <Picker {...p} value={t.status} onChange={(ev) => setT({ ...t, status: ev.target.value as TaskStatus })} className="input">{TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}</Picker>}</Field>
          <Field label="Priority">{(p) => <Picker {...p} value={t.priority} onChange={(ev) => setT({ ...t, priority: ev.target.value as Task['priority'] })} className="input">{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</Picker>}</Field>
        </div>
      </div>
    </Sheet>
  )
}
