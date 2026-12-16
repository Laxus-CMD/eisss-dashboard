import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Folder, FolderOpen, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { cn } from '../../../lib'
import { useSlider } from '../../../components/slider'
import './tasks.css'
import type { Project, Task } from '../../model'
import { nameOf, useSession } from '../../store'
import { byUrgency, completion, inView, keepMatching, matchProject, matchTask, PREFIXES, projectSummary, taskQueue, VIEWS, type QueueItem, type ScheduleHealth, type View } from '../../tasks'
import { Ask, NewButton, PageHead } from '../../ui'
import { deleteTask } from './actions'
import { Find } from './Find'
import { DueChip, OpenStrip, StripKey } from './Marks'
import { Progress } from './Progress'
import { TaskForm } from './TaskForm'
import { COLS, TaskHead, TaskRows, type RowAct } from './TaskTable'

const DOT: Record<ScheduleHealth, string> = { Overdue: 'bg-late', 'At risk': 'bg-soon', 'On track': 'bg-good', Complete: 'bg-good', 'No tasks': 'bg-silver', 'No due dates': 'bg-silver' }
const WORD: Record<ScheduleHealth, string> = { Overdue: 'text-late', 'At risk': 'text-soon', 'On track': 'text-mute', Complete: 'text-mute', 'No tasks': 'text-mute', 'No due dates': 'text-mute' }
const s = (n: number) => (n === 1 ? '' : 's')

export const HealthLabel = ({ h }: { h: ScheduleHealth }) => <span className={cn('inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium', WORD[h])}><span aria-hidden className={cn('size-2 rounded-full', DOT[h])} />{h}</span>

type Form = { task?: Task; parent?: Task; projectId: string }
type Group = { p: Project; s: ReturnType<typeof projectSummary>; open: QueueItem[] }
type Shown = Group & { rows: QueueItem[] }

/**
 * Open work in one list, grouped by project, most urgent project first. With nothing typed, only the first group is
 * open, so the page reads as a short list of projects. Typing finds a task, a person or a project and opens every group
 * that holds a match, showing only the matches. The views (Mine, Overdue, Next 7 days) narrow the same way.
 */
export function ProjectTasks() {
  const { db, can, employee } = useSession()
  const editable = can('projects.edit')
  const groups = useMemo(() => db.projects.filter((p) => !p.archived)
    .map((p): Group => ({ p, s: projectSummary(p, db.tasks), open: taskQueue(db.tasks.filter((t) => t.projectId === p.id)) }))
    .sort((a, b) => byUrgency({ name: a.p.name, ...a.s }, { name: b.p.name, ...b.s })), [db.projects, db.tasks])
  // A link to one project (?project_id=) opens the list found to it.
  const [query, setQueryRaw] = useState(() => groups.find((g) => g.p.id === new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('project_id'))?.p.woNumber ?? '')
  const [view, setViewRaw] = useState<View>('all')
  // Which groups someone opened or shut by hand. Until then the list decides, and a new search or view starts over.
  const [touched, setTouched] = useState<Set<string> | null>(null)
  const setQuery = (q: string) => { setQueryRaw(q); setTouched(null) }
  const setView = (v: View) => { setViewRaw(v); setTouched(null) }
  const [form, setForm] = useState<Form | null>(null)
  const [del, setDel] = useState<Task | null>(null)
  const me = employee?.id ?? ''
  const q = query.trim()
  const narrowed = !!q || view !== 'all'
  const shown: Shown[] = groups.flatMap((g) => {
    const byView = view === 'all' ? g.open : keepMatching(g.open, (t) => inView(t, view, me))
    // A project that matches shows all its work; otherwise only the tasks that match.
    const projectHit = !!q && matchProject(g.p, q)
    const rows = !q || projectHit ? byView : keepMatching(byView, (t) => matchTask(t, q, nameOf.emp(db, t.assigneeId)))
    const keep = rows.length > 0 || (projectHit && view === 'all')
    return keep ? [{ ...g, rows }] : []
  })
  // Dividers by project ID prefix, in the legend's order. Inside each, the most urgent project comes first.
  const sections = [...PREFIXES, { prefix: '', meaning: 'Other' }]
    .map((x) => ({ ...x, list: shown.filter((g) => (x.prefix ? g.p.woNumber.startsWith(`${x.prefix}-`) : !PREFIXES.some((y) => g.p.woNumber.startsWith(`${y.prefix}-`)))) }))
    .filter((x) => x.list.length)
  // The group that opens by itself stays the same while its work changes, so editing a date never shuts it. It moves
  // on only when that project leaves the list.
  const first = useRef('')
  const pills = useRef<HTMLDivElement>(null)
  const pill = useSlider('tasks:views', pills, view)
  if (!narrowed && !shown.some((g) => g.p.id === first.current)) first.current = shown[0]?.p.id ?? ''
  const expanded = touched ?? new Set(narrowed ? shown.map((g) => g.p.id) : first.current ? [first.current] : [])
  const toggle = (id: string) => { const n = new Set(expanded); if (n.has(id)) n.delete(id); else n.add(id); setTouched(n) }
  const allOpen = shown.length > 0 && shown.every((g) => expanded.has(g.p.id))
  const act: RowAct = { edit: (t) => setForm({ task: t, projectId: t.projectId }), addSub: (t) => setForm({ parent: t, projectId: t.projectId }), remove: setDel }
  const delSubs = del ? db.tasks.filter((t) => t.parentId === del.id).length : 0
  const openTasks = db.tasks.filter((t) => t.status !== 'Completed' && groups.some((g) => g.p.id === t.projectId))
  // Over every active project, before any search or view, so the totals hold still while finding work.
  const progress = useMemo(() => completion(db.tasks, new Set(groups.map((g) => g.p.id))), [db.tasks, groups])
  const found = shown.reduce((n, g) => n + g.rows.length, 0)
  return (
    <div>
      <PageHead title="Tasks" lead={<Progress c={progress} onOverdue={() => setView('overdue')} />} count={narrowed ? `${found} match${found === 1 ? '' : 'es'} in ${shown.length} project${s(shown.length)}` : `${openTasks.length} open tasks across ${shown.length} projects`} />
      <div className="no-print mb-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Find value={query} onChange={setQuery} />
        <div ref={pills} role="group" aria-label="Views" className="relative flex flex-wrap gap-1 rounded-full bg-side p-1">
          <span aria-hidden className="pointer-events-none absolute inset-y-1 rounded-full bg-card shadow-rest transition-[left,width] duration-300" style={pill} />
          {VIEWS.map((v) => {
            const n = openTasks.filter((t) => inView(t, v.id, me)).length
            return (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}
                className={cn('relative inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-sm transition active:scale-95', view === v.id ? 'font-medium text-ink' : 'text-mute hover:text-ink')}>
                {v.label}<span className={cn('num', view === v.id ? 'text-mute' : v.id === 'overdue' && n ? 'text-late' : '')}>{n}</span>
              </button>
            )
          })}
        </div>
        <span className="ml-auto flex items-center gap-2">
          {shown.length > 1 && (
            <button type="button" onClick={() => setTouched(allOpen ? new Set() : new Set(shown.map((g) => g.p.id)))} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm text-mute transition hover:bg-side hover:text-ink active:scale-95">
            {allOpen ? <ChevronsDownUp size={13} aria-hidden /> : <ChevronsUpDown size={13} aria-hidden />}{allOpen ? 'Collapse all' : 'Expand all'}
          </button>
          )}
          <NewButton onClick={() => setForm({ projectId: '' })} disabled={!editable} why="Needs the projects.edit permission">New task</NewButton>
        </span>
      </div>
      <div className="no-print -mt-2 mb-3 flex justify-end max-sm:hidden"><StripKey /></div>
      <div className="surface overflow-x-auto !p-0">
        <table className="w-full border-collapse">
          <caption className="sr-only">Open tasks by project</caption>
          <TaskHead />
          {sections.flatMap(({ prefix, meaning, list }) => [
            // A divider for each project ID prefix, with what it stands for.
            <tbody key={`div-${prefix}`}>
              <tr className="border-t border-line">
                <th scope="rowgroup" colSpan={COLS} className="px-5 pb-3 pt-8 text-left text-sm font-normal text-mute">
                  <span className="num font-semibold text-ink">{prefix}</span> <span className="ml-1">{meaning}</span> <span className="num ml-3">{list.length} project{s(list.length)}</span>
                </th>
              </tr>
            </tbody>,
            ...list.map((g) => {
            const open = expanded.has(g.p.id)
            return (
              <tbody key={g.p.id} className="border-t border-line">
                <Header g={g} open={open} toggle={() => toggle(g.p.id)} add={editable ? () => setForm({ projectId: g.p.id }) : undefined} />
                {open && (g.rows.length ? <TaskRows nodes={g.rows} act={act} mark={q} unfold={narrowed} /> : (
                  <tr><td colSpan={COLS} className="px-12 py-5 text-sm text-mute">
                    {g.s.total ? 'Every task here is done.' : 'No tasks yet.'}
                    {editable && !g.s.total && <button type="button" onClick={() => setForm({ projectId: g.p.id })} className="btn ml-3"><Plus size={15} aria-hidden />Add first task</button>}
                  </td></tr>
                ))}
              </tbody>
            )
          })])}
          {shown.length === 0 && <tbody><tr><td colSpan={COLS} className="px-3 py-12 text-center text-mute">{q ? `Nothing matches "${q}".` : view === 'mine' ? 'Nothing open is assigned to you.' : view === 'overdue' ? 'Nothing is overdue.' : view === 'week' ? 'Nothing is due in the next 7 days.' : 'No open work. Every task is done.'}</td></tr></tbody>}
        </table>
      </div>
      {form && <TaskForm task={form.task} parent={form.parent} projectId={form.projectId} onClose={() => setForm(null)} />}
      <Ask open={!!del} title={`Delete "${del?.name}"?`} body={delSubs ? `Its ${delSubs} subtask${s(delSubs)} go with it. This cannot be undone.` : 'This cannot be undone.'} confirm={delSubs ? 'Delete all' : 'Delete'} danger onClose={() => setDel(null)}
        onConfirm={() => { if (del) deleteTask(db.tasks, del); setDel(null) }} />
    </div>
  )
}

// Only trouble gets a color: a small dot on the folder. A project on track stays plain.
const FLAG: Partial<Record<ScheduleHealth, string>> = { Overdue: 'bg-late', 'At risk': 'bg-soon' }

/**
 * One project's line, read at a glance: the folder's color is its health, the strip is its open work by urgency, the
 * chip is its deadline. The words behind each are there for screen readers and on hover.
 */
function Header({ g, open, toggle, add }: { g: Shown; open: boolean; toggle: () => void; add?: () => void }) {
  const { p, s: x } = g
  const Icon = open ? FolderOpen : Folder
  const why = [x.health, ...x.reasons].join('. ')
  return (
    <tr className={cn('transition-colors hover:bg-paper/40', open && 'bg-paper/50')}>
      <th scope="rowgroup" colSpan={COLS} className="px-3 py-3 text-left font-normal sm:px-5">
        <div className="flex items-center gap-3 sm:gap-5">
          <button type="button" aria-expanded={open} onClick={toggle} className="flex min-w-0 flex-1 items-center gap-3 rounded-box text-left">
            <span className="flex shrink-0 items-center gap-2">
              <ChevronRight size={16} aria-hidden className={cn('text-mute transition-transform duration-200', open && 'rotate-90')} />
              <span className="relative">
                <Icon size={20} aria-hidden className={cn('transition-colors', open ? 'text-ink' : 'text-mute')} strokeWidth={1.75} />
                {FLAG[x.health] && <span aria-hidden className={cn('absolute -right-1 -top-1 size-2 rounded-full ring-2 ring-card', FLAG[x.health])} />}
              </span>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold">{p.name}</span>
              <span className="num block text-xs text-mute">{p.woNumber}</span>
            </span>
            <span className="sr-only">{x.health}</span>
          </button>
          <span title={why} className="max-sm:hidden"><OpenStrip tasks={g.open.flatMap((n) => [n.task, ...n.subs])} /></span>
          <span className="flex w-28 shrink-0 justify-end"><DueChip due={x.due} /></span>
          {add ? <button type="button" onClick={add} aria-label={`Add task to ${p.name}`} title="Add task" className="grid size-9 shrink-0 place-items-center rounded-full text-mute transition hover:bg-side hover:text-ink active:scale-90"><Plus size={16} aria-hidden /></button> : <span className="size-9 shrink-0" />}
        </div>
      </th>
    </tr>
  )
}
