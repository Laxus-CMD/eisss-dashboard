import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '../../../lib'
import type { Project, Task } from '../../model'
import { useSession } from '../../store'
import { byUrgency, matchProject, PREFIXES, projectSummary, taskQueue, type QueueItem, type ScheduleHealth } from '../../tasks'
import { Ask, Chip, day, NewButton, PageHead, Toolbar } from '../../ui'
import type { Tone } from '../../../components/Pill'
import { deleteTask } from './actions'
import { ProjectSearch } from './ProjectSearch'
import { TaskForm } from './TaskForm'
import { COLS, TaskHead, TaskRows, type RowAct } from './TaskTable'

const TONE: Record<ScheduleHealth, Tone> = { Overdue: 'late', 'At risk': 'soon', 'On track': 'good', Complete: 'good', 'No tasks': 'neutral', 'No due dates': 'neutral' }
const FILTERS = ['Overdue', 'At risk', 'On track'] as const
type Filter = (typeof FILTERS)[number]
const TEXT: Record<Filter, string> = { 'On track': 'text-good', 'At risk': 'text-soon', Overdue: 'text-late' }
const s = (n: number) => (n === 1 ? '' : 's')

export const HealthLabel = ({ h }: { h: ScheduleHealth }) => <Chip tone={TONE[h]}>{h}</Chip>

type Form = { task?: Task; parent?: Task; projectId: string }
type Group = { p: Project; s: ReturnType<typeof projectSummary>; open: QueueItem[] }

/**
 * Every project with open work in one list, grouped under compact headers: Overdue first, then At risk, then On track,
 * the nearest project deadline first in each. The first group opens; the rest stay shut so health and deadlines scan
 * at a glance. Projects with no open work appear only when searched for.
 */
export function ProjectTasks() {
  const { db, can } = useSession()
  const editable = can('projects.edit')
  const groups = useMemo(() => db.projects.filter((p) => !p.archived)
    .map((p): Group => { const s = projectSummary(p, db.tasks); return { p, s, open: taskQueue(db.tasks.filter((t) => t.projectId === p.id)) } })
    .sort((a, b) => byUrgency({ name: a.p.name, ...a.s }, { name: b.p.name, ...b.s })), [db.projects, db.tasks])
  // A link to one project (?project_id=) opens the list searched to it. Otherwise the first group with open work opens.
  const [linked] = useState(() => groups.find((g) => g.p.id === new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('project_id'))?.p)
  const [query, setQuery] = useState(linked?.woNumber ?? '')
  const [filter, setFilter] = useState<Filter | null>(null)
  // Until someone opens or shuts a group, the first one with open work is open, read from the data as it is now.
  const [touched, setExpanded] = useState<Set<string> | null>(() => (linked ? new Set([linked.id]) : null))
  const [form, setForm] = useState<Form | null>(null)
  const [del, setDel] = useState<Task | null>(null)
  const active = groups.filter((g) => g.open.length)
  const expanded = touched ?? new Set(active[0] ? [active[0].p.id] : [])
  // Search reaches every project, even one with no tasks; without it the list is the open work.
  const shown = (query.trim() ? groups.filter((g) => matchProject(g.p, query)) : active).filter((g) => !filter || g.s.health === filter)
  const toggle = (id: string) => { const n = new Set(expanded); if (n.has(id)) n.delete(id); else n.add(id); setExpanded(n) }
  const act: RowAct = { edit: (t) => setForm({ task: t, projectId: t.projectId }), addSub: (t) => setForm({ parent: t, projectId: t.projectId }), remove: setDel }
  const delSubs = del ? db.tasks.filter((t) => t.parentId === del.id).length : 0
  const openCount = active.reduce((n, g) => n + g.s.open, 0)
  return (
    <div>
      <PageHead title="Tasks" count={`${openCount} open task${s(openCount)} across ${active.length} project${s(active.length)}`} />
      <Toolbar>
        <ProjectSearch projects={groups.map((g) => g.p)} query={query} onQuery={setQuery} onPick={(p) => setExpanded(new Set(expanded).add(p.id))} />
        <HealthLine groups={active} value={filter} onChange={setFilter} />
        <span className="ml-auto"><NewButton onClick={() => setForm({ projectId: '' })} disabled={!editable} why="Needs the projects.edit permission">New task</NewButton></span>
      </Toolbar>
      <Legend />
      <div className="surface overflow-x-auto !p-0">
        <table className="w-full border-collapse">
          <caption className="sr-only">Open tasks by project</caption>
          <TaskHead />
          {shown.map((g) => {
            const open = expanded.has(g.p.id)
            return (
              <tbody key={g.p.id} className="border-t border-line first-of-type:border-0">
                <Header g={g} open={open} toggle={() => toggle(g.p.id)} add={editable ? () => setForm({ projectId: g.p.id }) : undefined} />
                {open && (g.open.length ? <TaskRows nodes={g.open} act={act} /> : (
                  <tr><td colSpan={COLS} className="px-6 py-4 text-sm text-mute">
                    {g.s.total ? 'Every task here is done.' : 'No tasks yet.'}
                    {editable && !g.s.total && <button type="button" onClick={() => setForm({ projectId: g.p.id })} className="btn ml-3"><Plus size={15} aria-hidden />Add first task</button>}
                  </td></tr>
                ))}
              </tbody>
            )
          })}
          {shown.length === 0 && <tbody><tr><td colSpan={COLS} className="px-3 py-12 text-center text-mute">{query ? 'No project matches.' : filter ? `No ${filter.toLowerCase()} projects.` : 'No open work. Every task is done.'}</td></tr></tbody>}
        </table>
      </div>
      {form && <TaskForm task={form.task} parent={form.parent} projectId={form.projectId} onClose={() => setForm(null)} />}
      <Ask open={!!del} title={`Delete "${del?.name}"?`} body={delSubs ? `Its ${delSubs} subtask${s(delSubs)} go with it. This cannot be undone.` : 'This cannot be undone.'} confirm={delSubs ? 'Delete all' : 'Delete'} danger onClose={() => setDel(null)}
        onConfirm={() => { if (del) deleteTask(db.tasks, del); setDel(null) }} />
    </div>
  )
}

/** One project's line: name and ID, health, its deadline, open, overdue and due-soon counts, and Add task. */
function Header({ g, open, toggle, add }: { g: Group; open: boolean; toggle: () => void; add?: () => void }) {
  const { p, s: x } = g
  const deadline = x.reasons.find((r) => r.startsWith('Project'))
  return (
    <tr className="bg-paper/70">
      <th scope="rowgroup" colSpan={COLS} className="px-2 py-2 text-left font-normal sm:px-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" aria-expanded={open} onClick={toggle} className="flex min-w-0 items-center gap-2 rounded-box py-1 pr-2 text-left hover:text-ink">
            {open ? <ChevronDown size={16} aria-hidden className="shrink-0 text-mute" /> : <ChevronRight size={16} aria-hidden className="shrink-0 text-mute" />}
            <span className="min-w-0"><span className="font-semibold">{p.name}</span> <span className="num text-xs text-mute">{p.woNumber}</span></span>
          </button>
          <HealthLabel h={x.health} />
          <span className="text-xs text-mute">Project due <span className="num font-medium text-ink">{x.due ? day(x.due) : 'not set'}</span></span>
          <span className="num text-xs text-mute">{x.open} open{x.overdue > 0 && <span className="font-medium text-late"> · {x.overdue} overdue</span>}{x.dueSoon > 0 && <span className="font-medium text-soon"> · {x.dueSoon} due soon</span>}</span>
          {/* The counts already cover the tasks, so only the project's own deadline needs words. */}
          {deadline && <span className={cn('text-xs', x.health === 'Overdue' ? 'text-late' : 'text-soon')}>{deadline}</span>}
          {add && <button type="button" onClick={add} aria-label={`Add task to ${p.name}`} className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs text-mute hover:bg-side hover:text-ink"><Plus size={13} aria-hidden />Add task</button>}
        </div>
      </th>
    </tr>
  )
}

/** Project counts by schedule health. Each count filters the list; a second click clears it. */
function HealthLine({ groups, value, onChange }: { groups: Group[]; value: Filter | null; onChange: (f: Filter | null) => void }) {
  return (
    <div role="group" aria-label="Filter by project health" className="flex flex-wrap items-center gap-1 text-sm">
      {FILTERS.map((f) => {
        const n = groups.filter((g) => g.s.health === f).length
        return (
          <button key={f} type="button" aria-pressed={value === f} onClick={() => onChange(value === f ? null : f)}
            className={cn('inline-flex min-h-9 items-center gap-2 rounded-full border px-3 transition-colors', value === f ? 'border-ink bg-card text-ink' : 'border-transparent text-mute hover:bg-side hover:text-ink')}>
            <span className={cn('num font-semibold', n > 0 && TEXT[f])}>{n}</span>{f}
          </button>
        )
      })}
    </div>
  )
}

/** What each work order prefix means, right above the list. */
function Legend() {
  return (
    <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs text-mute">
      <span className="mr-2">Project ID</span>
      {PREFIXES.map((x, i) => <span key={x.prefix}>{i > 0 && <span aria-hidden className="mr-2">·</span>}<span className="num font-semibold">{x.prefix}</span> {x.meaning}</span>)}
    </p>
  )
}
