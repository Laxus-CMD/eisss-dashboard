import { ChevronDown, ChevronRight, Circle, CircleCheck, ListPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { cn } from '../../../lib'
import type { Task } from '../../model'
import { nameOf, useSession } from '../../store'
import { isOverdue, subtaskCount, taskTiming } from '../../tasks'
import { day, Status } from '../../ui'
import Menu from '../../../components/Menu'
import { moveTask } from './actions'

export type RowAct = { edit: (t: Task) => void; addSub: (t: Task) => void; remove: (t: Task) => void }
export type Node = { task: Task; subs: Task[] }

/**
 * Tasks with their subtasks underneath, every parent open to start. In the queue each row also names its project.
 * An overdue subtask shows on its parent's row, so closing the parent never hides it.
 * On a phone the name, due date and status stay; the rest is in the row menu.
 */
export function TaskTable({ nodes, act, onProject, empty }: { nodes: Node[]; act: RowAct; onProject?: (id: string) => void; empty: ReactNode }) {
  const { can } = useSession()
  const editable = can('projects.edit')
  const [shut, setShut] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setShut((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const queue = !!onProject
  return (
    <div className="surface overflow-x-auto !p-3 max-sm:!p-2">
      <table className="w-full border-collapse">
        <caption className="sr-only">{queue ? 'Open tasks across projects' : 'Tasks and subtasks'}</caption>
        <thead className="table-head">
          <tr>
            <th scope="col" className="th">Task</th>
            {queue && <th scope="col" className="th max-md:hidden">Project</th>}
            <th scope="col" className="th max-lg:hidden">Assignee</th>
            <th scope="col" className="th">Task due</th>
            {!queue && <th scope="col" className="th max-xl:hidden">Priority</th>}
            <th scope="col" className="th max-sm:hidden">Status</th>
            <th scope="col" className="th w-px"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {nodes.map(({ task, subs }) => {
            const open = !shut.has(task.id)
            const c = subtaskCount(subs)
            const late = subs.filter((s) => isOverdue(s)).length
            return (
              <Fragment key={task.id}>
                <Row t={task} act={act} editable={editable} onProject={onProject}
                  lead={subs.length ? (
                    <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} subtasks of ${task.name}`} onClick={() => toggle(task.id)} className="grid size-7 shrink-0 place-items-center rounded-full text-mute hover:bg-side hover:text-ink">
                      {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </button>
                  ) : <span className="size-7 shrink-0 max-sm:hidden" />}
                  note={subs.length ? <><span className={cn('num', c.done === c.total && 'text-good')}>{c.done} of {c.total} done</span>{late > 0 && <span className="font-medium text-late"> · {late} subtask{late === 1 ? '' : 's'} overdue</span>}</> : undefined} />
                {open && subs.map((s) => <Row key={s.id} t={s} act={act} editable={editable} sub />)}
              </Fragment>
            )
          })}
          {nodes.length === 0 && <tr><td colSpan={7} className="px-3 py-12 text-center text-mute">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

function Row({ t, act, editable, sub, lead, note, onProject }: { t: Task; act: RowAct; editable: boolean; sub?: boolean; lead?: ReactNode; note?: ReactNode; onProject?: (id: string) => void }) {
  const { db } = useSession()
  const done = t.status === 'Completed'
  const time = taskTiming(t)
  const queue = !!onProject
  const items = [
    ...(sub ? [] : [{ label: 'Add subtask', icon: ListPlus, onSelect: () => act.addSub(t) }]),
    { label: `Edit ${sub ? 'subtask' : 'task'}`, icon: Pencil, onSelect: () => act.edit(t) },
    { label: `Delete ${sub ? 'subtask' : 'task'}`, icon: Trash2, onSelect: () => act.remove(t), danger: true },
  ]
  const project = (mobile: boolean) => onProject && !sub && (
    <button type="button" aria-label={mobile ? undefined : `Open ${nameOf.project(db, t.projectId)}`} onClick={() => onProject(t.projectId)} className="min-w-0 text-left hover:underline">
      <span className="block truncate">{nameOf.project(db, t.projectId)}</span><span className="num block text-xs text-mute">{nameOf.wo(db, t.projectId)}</span>
    </button>
  )
  return (
    <tr className={cn('border-b border-line last:border-0', sub && 'bg-paper/60')}>
      <td className="td max-sm:!px-1">
        <div className={cn('flex min-w-0 items-start gap-1', sub && 'pl-4 sm:pl-9')}>
          {!sub && lead}
          {editable && (
            <button type="button" aria-label={done ? `Reopen ${t.name}` : `Mark ${t.name} done`} title={done ? 'Reopen' : 'Mark done'} onClick={() => moveTask(t, done ? 'In Progress' : 'Completed')}
              className={cn('grid size-7 shrink-0 place-items-center rounded-full hover:bg-side', done ? 'text-good' : 'text-silver hover:text-ink')}>
              {done ? <CircleCheck size={17} /> : <Circle size={17} />}
            </button>
          )}
          <div className="min-w-0 pt-1">
            <p className={cn('break-words', sub ? 'text-sm' : 'font-medium', done && 'text-mute')}>{t.name}</p>
            {(note || t.description) && <p className="text-xs text-mute">{note}{note && t.description && ' · '}{t.description}</p>}
            {queue && !sub && <div className="mt-1 text-xs md:hidden">{project(true)}</div>}
            <p className="text-xs text-mute lg:hidden">{nameOf.emp(db, t.assigneeId)}</p>
          </div>
        </div>
      </td>
      {queue && <td className="td max-w-[220px] max-md:hidden">{project(false)}</td>}
      <td className={cn('td max-lg:hidden', sub && 'text-sm')}>{nameOf.emp(db, t.assigneeId)}</td>
      <td className="td whitespace-nowrap max-sm:!px-2">
        <span className={cn('num block', sub && 'text-sm')}>{day(t.due)}</span>
        <span className={cn('block text-xs', time.tone === 'late' ? 'font-medium text-late' : time.tone === 'soon' ? 'font-medium text-soon' : 'text-mute')}>{done && t.completedOn ? `Done ${day(t.completedOn)}` : time.label}</span>
        {/* On a phone the status sits under the date, so the row keeps name, date and status in view. */}
        <span className="mt-1 block sm:hidden"><Status s={t.status} /></span>
      </td>
      {!queue && <td className="td max-xl:hidden"><Status s={t.priority} /></td>}
      <td className="td max-sm:hidden"><Status s={t.status} /></td>
      <td className="td max-sm:!px-0">
        {editable && (
          <div className="flex items-center justify-end gap-1">
            {!sub && <button type="button" aria-label={`Add subtask to ${t.name}`} onClick={() => act.addSub(t)} className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs text-mute hover:bg-side hover:text-ink max-2xl:hidden"><Plus size={13} aria-hidden />Subtask</button>}
            <Menu items={items} label={`Actions for ${t.name}`} />
          </div>
        )}
      </td>
    </tr>
  )
}
