import { ChevronDown, ChevronRight, Circle, CircleCheck, ListPlus, Pencil, Trash2 } from 'lucide-react'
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

/** How many columns a task row has, so headers and notes can span them all. */
export const COLS = 5

/** The column heads for task rows: task, assignee, task due, status and actions. */
export function TaskHead() {
  return (
    <thead className="table-head">
      <tr>
        <th scope="col" className="th">Project <span aria-hidden>›</span> Task <span aria-hidden>›</span> Subtask</th>
        <th scope="col" className="th max-lg:hidden">Assignee</th>
        <th scope="col" className="th">Task due</th>
        <th scope="col" className="th max-sm:hidden">Status</th>
        <th scope="col" className="th w-px"><span className="sr-only">Actions</span></th>
      </tr>
    </thead>
  )
}

/**
 * The task and subtask levels under a project. Subtasks start folded so the tasks read as one clean level; the task row
 * says how many are done and whether any is overdue. A search or a view opens them, so a matching subtask is never hidden.
 * On a phone the name, due date and status stay; the rest is in the row menu.
 */
export function TaskRows({ nodes, act, mark = '', unfold = false }: { nodes: Node[]; act: RowAct; mark?: string; unfold?: boolean }) {
  const { can } = useSession()
  const editable = can('projects.edit')
  const [flipped, setFlipped] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setFlipped((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <>
      {nodes.map(({ task, subs }) => {
        const open = unfold !== flipped.has(task.id)
        const c = subtaskCount(subs)
        const late = subs.filter((s) => isOverdue(s)).length
        return (
          <Fragment key={task.id}>
            <Row t={task} act={act} editable={editable} mark={mark}
              lead={subs.length ? (
                <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} subtasks of ${task.name}`} onClick={() => toggle(task.id)} className="grid size-7 shrink-0 place-items-center rounded-full text-mute hover:bg-side hover:text-ink">
                  {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </button>
              ) : <span className="size-7 shrink-0" />}
              note={subs.length ? <><span className={cn('num', c.done === c.total && 'text-good')}>{c.done} of {c.total} done</span>{late > 0 && <span className="font-medium text-late"> · {late} subtask{late === 1 ? '' : 's'} overdue</span>}</> : undefined} />
            {open && subs.map((s) => <Row key={s.id} t={s} act={act} editable={editable} mark={mark} sub />)}
          </Fragment>
        )
      })}
    </>
  )
}

/** The text with the searched part marked, so a found task stands out in its group. */
function Marked({ text, mark }: { text: string; mark: string }) {
  const q = mark.trim().toLowerCase()
  const i = q ? text.toLowerCase().indexOf(q) : -1
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark className="rounded-mark bg-soon-bg text-ink">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

function Row({ t, act, editable, sub, lead, note, mark = '' }: { t: Task; act: RowAct; editable: boolean; sub?: boolean; lead?: ReactNode; note?: ReactNode; mark?: string }) {
  const { db } = useSession()
  const done = t.status === 'Completed'
  const time = taskTiming(t)
  const items = [
    ...(sub ? [] : [{ label: 'Add subtask', icon: ListPlus, onSelect: () => act.addSub(t) }]),
    { label: `Edit ${sub ? 'subtask' : 'task'}`, icon: Pencil, onSelect: () => act.edit(t) },
    { label: `Delete ${sub ? 'subtask' : 'task'}`, icon: Trash2, onSelect: () => act.remove(t), danger: true },
  ]
  return (
    <tr className={cn('border-t border-line/60', sub && 'bg-paper/40')}>
      <td className="td !py-0 max-sm:!px-1">
        {/* Guide lines: one for the project a row sits in, and one more for the task a subtask sits under. */}
        <div className="flex min-w-0 items-stretch">
          <span aria-hidden className="ml-3 w-4 shrink-0 border-l border-line sm:ml-4 sm:w-6" />
          {sub && <span aria-hidden className="ml-3 w-4 shrink-0 border-l border-line sm:w-6" />}
          <div className="flex min-w-0 flex-1 items-start gap-1 py-2">
          {sub ? <span aria-hidden className="size-7 shrink-0 max-sm:hidden" /> : lead}
          {editable && (
            <button type="button" aria-label={done ? `Reopen ${t.name}` : `Mark ${t.name} done`} title={done ? 'Reopen' : 'Mark done'} onClick={() => moveTask(t, done ? 'In Progress' : 'Completed')}
              className={cn('grid size-7 shrink-0 place-items-center rounded-full hover:bg-side', done ? 'text-good' : 'text-silver hover:text-ink')}>
              {done ? <CircleCheck size={17} /> : <Circle size={17} />}
            </button>
          )}
          <div className="min-w-0 pt-1">
            <p className={cn('break-words', sub ? 'text-sm' : 'font-medium', done && 'text-mute')}><Marked text={t.name} mark={mark} /></p>
            {(note || t.description) && <p className="text-xs text-mute">{note}{note && t.description && ' · '}{t.description}</p>}
            <p className="text-xs text-mute lg:hidden"><Marked text={nameOf.emp(db, t.assigneeId)} mark={mark} /></p>
          </div>
          </div>
        </div>
      </td>
      <td className={cn('td !py-2 max-lg:hidden', sub && 'text-sm')}><Marked text={nameOf.emp(db, t.assigneeId)} mark={mark} /></td>
      <td className="td whitespace-nowrap !py-2 max-sm:!px-2">
        <span className={cn('num block', sub && 'text-sm')}>{day(t.due)}</span>
        <span className={cn('block text-xs', time.tone === 'late' ? 'font-medium text-late' : time.tone === 'soon' ? 'font-medium text-soon' : 'text-mute')}>{done && t.completedOn ? `Done ${day(t.completedOn)}` : time.label}</span>
        {/* On a phone the status sits under the date, so the row keeps name, date and status in view. */}
        <span className="mt-1 block sm:hidden"><Status s={t.status} /></span>
      </td>
      <td className="td !py-2 max-sm:hidden"><Status s={t.status} /></td>
      <td className="td !py-2 max-sm:!px-0">
        {editable && <Menu items={items} label={`Actions for ${t.name}`} />}
      </td>
    </tr>
  )
}
