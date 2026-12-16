import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, FolderOpen, Folder, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { cn } from '../../../lib'
import type { Project, Task } from '../../model'
import { nameOf, useSession } from '../../store'
import { byUrgency, inView, keepMatching, matchProject, matchTask, PREFIXES, projectSummary, taskQueue, VIEWS, type QueueItem, type ScheduleHealth, type View } from '../../tasks'
import { Ask, Chip, day, NewButton, PageHead, Toolbar } from '../../ui'
import type { Tone } from '../../../components/Pill'
import { deleteTask } from './actions'
import { Find } from './Find'
import { TaskForm } from './TaskForm'
import { COLS, TaskHead, TaskRows, type RowAct } from './TaskTable'

const TONE: Record<ScheduleHealth, Tone> = { Overdue: 'late', 'At risk': 'soon', 'On track': 'good', Complete: 'good', 'No tasks': 'neutral', 'No due dates': 'neutral' }
const s = (n: number) => (n === 1 ? '' : 's')

export const HealthLabel = ({ h }: { h: ScheduleHealth }) => <Chip tone={TONE[h]}>{h}</Chip>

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
  if (!narrowed && !shown.some((g) => g.p.id === first.current)) first.current = shown[0]?.p.id ?? ''
  const expanded = touched ?? new Set(narrowed ? shown.map((g) => g.p.id) : first.current ? [first.current] : [])
  const toggle = (id: string) => { const n = new Set(expanded); if (n.has(id)) n.delete(id); else n.add(id); setTouched(n) }
  const allOpen = shown.length > 0 && shown.every((g) => expanded.has(g.p.id))
  const act: RowAct = { edit: (t) => setForm({ task: t, projectId: t.projectId }), addSub: (t) => setForm({ parent: t, projectId: t.projectId }), remove: setDel }
  const delSubs = del ? db.tasks.filter((t) => t.parentId === del.id).length : 0
  const openTasks = db.tasks.filter((t) => t.status !== 'Completed' && groups.some((g) => g.p.id === t.projectId))
  const found = shown.reduce((n, g) => n + g.rows.length, 0)
  return (
    <div>
      <PageHead title="Tasks" count={narrowed ? `${found} match${found === 1 ? '' : 'es'} in ${shown.length} project${s(shown.length)}` : `${openTasks.length} open tasks across ${shown.length} projects`} />
      <Toolbar>
        <Find value={query} onChange={setQuery} />
        <div role="group" aria-label="Views" className="flex flex-wrap gap-1">
          {VIEWS.map((v) => {
            const n = openTasks.filter((t) => inView(t, v.id, me)).length
            return (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}
                className={cn('inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-sm transition-colors', view === v.id ? 'bg-ink text-paper' : 'text-mute hover:bg-side hover:text-ink')}>
                {v.label}<span className={cn('num text-xs', view === v.id ? 'opacity-80' : v.id === 'overdue' && n ? 'font-semibold text-late' : '')}>{n}</span>
              </button>
            )
          })}
        </div>
        <span className="ml-auto flex items-center gap-2">
          {shown.length > 1 && (
            <button type="button" onClick={() => setTouched(allOpen ? new Set() : new Set(shown.map((g) => g.p.id)))} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm text-mute hover:bg-side hover:text-ink">
            {allOpen ? <ChevronsDownUp size={13} aria-hidden /> : <ChevronsUpDown size={13} aria-hidden />}{allOpen ? 'Collapse all' : 'Expand all'}
          </button>
          )}
          <NewButton onClick={() => setForm({ projectId: '' })} disabled={!editable} why="Needs the projects.edit permission">New task</NewButton>
        </span>
      </Toolbar>
      <div className="surface overflow-x-auto !p-0">
        <table className="w-full border-collapse">
          <caption className="sr-only">Open tasks by project</caption>
          <TaskHead />
          {sections.flatMap(({ prefix, meaning, list }) => [
            // A divider for each project ID prefix, with what it stands for.
            <tbody key={`div-${prefix}`}>
              <tr className="border-t border-line bg-side">
                <th scope="rowgroup" colSpan={COLS} className="px-3 py-1 text-left text-xs font-medium text-mute">
                  <span className="num font-semibold text-ink">{prefix}</span> · {meaning} <span className="num ml-2">{list.length} project{s(list.length)}</span>
                </th>
              </tr>
            </tbody>,
            ...list.map((g) => {
            const open = expanded.has(g.p.id)
            return (
              <tbody key={g.p.id} className="border-t border-line">
                <Header g={g} open={open} toggle={() => toggle(g.p.id)} add={editable ? () => setForm({ projectId: g.p.id }) : undefined} />
                {open && (g.rows.length ? <TaskRows nodes={g.rows} act={act} mark={q} unfold={narrowed} /> : (
                  <tr><td colSpan={COLS} className="px-6 py-4 text-sm text-mute">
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

/** One project's line: name and ID, health, its deadline, open and overdue counts, and Add task. */
function Header({ g, open, toggle, add }: { g: Shown; open: boolean; toggle: () => void; add?: () => void }) {
  const { p, s: x } = g
  return (
    <tr className="bg-paper/70">
      <th scope="rowgroup" colSpan={COLS} className="px-2 py-2 text-left font-normal sm:px-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" aria-expanded={open} onClick={toggle} className="flex min-w-0 items-center gap-2 rounded-box py-1 pr-2 text-left hover:text-ink">
            {open ? <ChevronDown size={16} aria-hidden className="shrink-0 text-mute" /> : <ChevronRight size={16} aria-hidden className="shrink-0 text-mute" />}
            {open ? <FolderOpen size={16} aria-hidden className="shrink-0 text-mute" /> : <Folder size={16} aria-hidden className="shrink-0 text-mute" />}
            <span className="min-w-0"><span className="font-semibold">{p.name}</span> <span className="num text-xs text-mute">{p.woNumber}</span></span>
          </button>
          <HealthLabel h={x.health} />
          <span className="text-xs text-mute">Project due <span className="num font-medium text-ink">{x.due ? day(x.due) : 'not set'}</span></span>
          <span className="num text-xs text-mute">{g.rows.length} open task{s(g.rows.length)}{x.overdue > 0 && <span className="font-medium text-late"> · {x.overdue} overdue</span>}</span>
          {add && <button type="button" onClick={add} aria-label={`Add task to ${p.name}`} className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs text-mute hover:bg-side hover:text-ink"><Plus size={13} aria-hidden />Add task</button>}
        </div>
      </th>
    </tr>
  )
}
