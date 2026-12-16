import { CalendarDays, Check, ChevronDown, ChevronRight, Circle, CircleCheck, ListPlus, Pencil, Trash2 } from 'lucide-react'
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '../../../lib'
import { TASK_STATUSES, type Task } from '../../model'
import { nameOf, useSession } from '../../store'
import { Avatar } from '../../../components/Avatar'
import { day } from '../../ui'
import { Countdown, shortDate, SubBar, useBump } from './Marks'
import Menu from '../../../components/Menu'
import { moveTask, setDue } from './actions'

export type RowAct = { edit: (t: Task) => void; addSub: (t: Task) => void; remove: (t: Task) => void }
export type Node = { task: Task; subs: Task[] }

/** How many columns a task row has, so headers and notes can span them all. */
export const COLS = 5

/** The column heads for task rows: task, assignee, task due, status and actions. */
export function TaskHead() {
  return (
    <thead className="table-head">
      <tr>
        <th scope="col" className="th !pl-5">Task</th>
        <th scope="col" className="th w-px max-lg:hidden">Who</th>
        <th scope="col" className="th w-px">Due</th>
        <th scope="col" className="th w-px max-sm:hidden">Status</th>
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
      {nodes.map(({ task, subs }, i) => {
        const open = unfold !== flipped.has(task.id)
        return (
          <Fragment key={task.id}>
            <Row t={task} act={act} editable={editable} mark={mark} i={i}
              lead={subs.length ? (
                <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} subtasks of ${task.name}`} onClick={() => toggle(task.id)} className="grid size-9 shrink-0 place-items-center rounded-full text-mute transition hover:bg-side hover:text-ink active:scale-90">
                  <ChevronRight size={15} className={cn('transition-transform duration-200', open && 'rotate-90')} />
                </button>
              ) : <span className="size-9 shrink-0" />}
              note={subs.length ? <SubBar subs={subs} /> : undefined} />
            {open && subs.map((s, k) => <Row key={s.id} t={s} act={act} editable={editable} mark={mark} sub i={k} />)}
          </Fragment>
        )
      })}
    </>
  )
}

/** The assignee as initials, ringed when the search matches their name. The name is there on hover and for screen readers. */
function Who({ name, mark, small }: { name: string; mark: string; small?: boolean }) {
  const hit = !!mark.trim() && name.toLowerCase().includes(mark.trim().toLowerCase())
  return <span className="inline-flex"><Avatar name={name} className={cn(small ? 'size-6 text-xs' : 'size-8', hit && 'ring-2 ring-soon')} /><span className="sr-only"><Marked text={name} mark={mark} /></span></span>
}

/** The text with the searched part marked, so a found task stands out in its group. */
function Marked({ text, mark }: { text: string; mark: string }) {
  const q = mark.trim().toLowerCase()
  const i = q ? text.toLowerCase().indexOf(q) : -1
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark className="rounded-mark bg-soon-bg text-ink">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

function Row({ t, act, editable, sub, lead, note, mark = '', i = 0 }: { t: Task; act: RowAct; editable: boolean; sub?: boolean; lead?: ReactNode; note?: ReactNode; mark?: string; i?: number }) {
  const { db } = useSession()
  const done = t.status === 'Completed'
  const flipped = useBump(done)
  const items = [
    ...(sub ? [] : [{ label: 'Add subtask', icon: ListPlus, onSelect: () => act.addSub(t) }]),
    { label: `Edit ${sub ? 'subtask' : 'task'}`, icon: Pencil, onSelect: () => act.edit(t) },
    { label: `Delete ${sub ? 'subtask' : 'task'}`, icon: Trash2, onSelect: () => act.remove(t), danger: true },
  ]
  return (
    <tr className={cn('task-in border-t border-line/60 align-top transition-colors hover:bg-paper/40', sub && 'bg-paper/30')} style={{ '--i': Math.min(i, 10) } as CSSProperties}>
      <td className="td !py-0 max-sm:!px-1">
        {/* Guide lines: one for the project a row sits in, and one more for the task a subtask sits under. */}
        <div className="flex min-w-0 items-stretch">
          <span aria-hidden className="ml-3 w-3 shrink-0 border-l border-line sm:ml-6 sm:w-5" />
          {sub && <span aria-hidden className="ml-4 w-3 shrink-0 border-l border-line sm:ml-5 sm:w-6" />}
          <div className={cn('flex min-w-0 flex-1 items-start gap-2', sub ? 'py-3' : 'py-4')}>
          {sub ? null : lead}
          {editable && (
            <button type="button" aria-label={done ? `Reopen ${t.name}` : `Mark ${t.name} done`} title={done ? 'Reopen' : 'Mark done'} onClick={() => moveTask(t, done ? 'In Progress' : 'Completed')}
              className={cn('grid size-9 shrink-0 place-items-center rounded-full transition hover:bg-side active:scale-90', done ? 'text-good' : 'text-silver hover:text-ink')}>
              <span key={flipped} className={cn('grid', flipped > 0 && 'pop')}>{done ? <CircleCheck size={sub ? 17 : 19} /> : <Circle size={sub ? 17 : 19} />}</span>
            </button>
          )}
          <div className="min-w-0 pt-1">
            <p className={cn('break-words transition-colors', sub ? 'text-sm' : 'text-base font-medium', done && 'text-mute')}><span className={cn(done && 'strike')}><Marked text={t.name} mark={mark} /></span></p>
            {t.description && <p title={t.description} className="mt-1 truncate text-sm text-mute">{t.description}</p>}
            {note}
            <span className="mt-2 flex items-center gap-2 text-xs text-mute lg:hidden"><Who name={nameOf.emp(db, t.assigneeId)} mark={mark} small />{nameOf.emp(db, t.assigneeId)}</span>
          </div>
          </div>
        </div>
      </td>
      <td className={cn('td max-lg:hidden', sub ? '!pt-3' : '!pt-4')}><Who name={nameOf.emp(db, t.assigneeId)} mark={mark} small={sub} /></td>
      <td className={cn('td whitespace-nowrap max-sm:!px-2', sub ? '!pt-4' : '!pt-5')}>
        <DueCell t={t} editable={editable}>
          {done && t.completedOn ? <span className="num text-xs text-good">Done {shortDate(t.completedOn)}</span> : <Countdown t={t} />}
        </DueCell>
        {/* On a phone the status sits under the date, so the row keeps name, date and status in view. */}
        <span className="mt-2 block sm:hidden"><StatusCell t={t} editable={editable} /></span>
      </td>
      <td className={cn('td whitespace-nowrap max-sm:hidden', sub ? '!pt-4' : '!pt-5')}><StatusCell t={t} editable={editable} /></td>
      <td className={cn('td max-sm:!px-0', sub ? '!pt-3' : '!pt-4')}>
        {editable && <Menu items={items} label={`Actions for ${t.name}`} />}
      </td>
    </tr>
  )
}

/**
 * The due date, changed where it sits: a click opens a date box with its calendar, and a date can be typed too.
 * Enter or leaving the box saves; Escape puts it back.
 */
function DueCell({ t, editable, children }: { t: Task; editable: boolean; children: ReactNode }) {
  const [editing, setEditing] = useState(false)
  const moved = useBump(t.due)
  const date = <span key={moved} className={cn('num inline-block text-sm', !t.due && 'text-mute', moved > 0 && 'pop')}>{t.due ? shortDate(t.due) : 'None'}</span>
  if (!editable) return <span className="flex items-center gap-2">{date}{children}</span>
  if (editing) {
    const done = (v: string) => { setEditing(false); if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '2000-01-01') setDue(t, v) }
    return (
      <input type="date" autoFocus aria-label={`Due date of ${t.name}`} defaultValue={t.due} className="input num !min-h-8 w-40 !px-2 text-sm"
        ref={(el) => { try { el?.showPicker?.() } catch { /* the calendar opens on click where showPicker is not allowed */ } }}
        onBlur={(e) => done(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); done(e.currentTarget.value) } if (e.key === 'Escape') { e.stopPropagation(); setEditing(false) } }} />
    )
  }
  return (
    <button type="button" onClick={() => setEditing(true)} aria-label={`Change due date of ${t.name}, now ${day(t.due)}`} title="Change due date"
      className="group -mx-2 -my-1 block rounded-box px-2 py-1 text-left hover:bg-side">
      <span className="flex items-center gap-2">{date}{children}<CalendarDays size={13} aria-hidden className="text-mute opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" /></span>
    </button>
  )
}

const MARK: Record<Task['status'], string> = { 'Not Started': 'border-2 border-silver', 'In Progress': 'border-2 border-info bg-info/30', Completed: 'bg-good' }
// One quiet pill for every status. The dot alone carries the color.
const Status = ({ s, pill }: { s: Task['status']; pill?: boolean }) => <span className={cn('inline-flex items-center gap-2 whitespace-nowrap text-sm', pill && 'rounded-full bg-side px-3 text-xs font-medium leading-6', pill && s === 'Not Started' && 'text-mute')}><span aria-hidden className={cn('size-2 shrink-0 rounded-full', MARK[s])} />{s}</span>

/** The status, changed from a small menu of the three steps. */
function StatusCell({ t, editable }: { t: Task; editable: boolean }) {
  const changed = useBump(t.status)
  const face = <span key={changed} className={cn('inline-flex', changed > 0 && 'pop')}><Status s={t.status} pill /></span>
  if (!editable) return face
  return (
    <Menu left label={`Status of ${t.name}: ${t.status}. Change`} trigger={<span className="group inline-flex items-center gap-1 rounded-full transition active:scale-95">{face}<ChevronDown size={13} aria-hidden className="text-mute opacity-0 transition-opacity group-hover:opacity-100" /></span>}
      items={TASK_STATUSES.map((st) => ({ label: st, current: st === t.status, onSelect: () => moveTask(t, st), content: <span className="flex flex-1 items-center justify-between gap-3"><Status s={st} />{st === t.status && <Check size={14} aria-hidden className="text-mute" />}</span> }))} />
  )
}
