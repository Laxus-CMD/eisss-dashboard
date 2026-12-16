import { ArrowLeft, Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn } from '../../../lib'
import type { Project, Task } from '../../model'
import { useSession } from '../../store'
import { PREFIXES, projectSummary, taskQueue, taskTree, type ScheduleHealth } from '../../tasks'
import { Ask, Chip, day, NewButton, PageHead, Toolbar } from '../../ui'
import { HUE } from '../../../components/Card'
import { Meter } from '../../../components/Meter'
import type { Tone } from '../../../components/Pill'
import { deleteTask } from './actions'
import { ProjectSearch } from './ProjectSearch'
import { TaskForm } from './TaskForm'
import { TaskTable } from './TaskTable'

const TONE: Record<ScheduleHealth, Tone> = { Overdue: 'late', 'At risk': 'soon', 'On track': 'good', Complete: 'good', 'No tasks': 'neutral', 'No due dates': 'neutral' }
const FILTERS = ['On track', 'At risk', 'Overdue'] as const
type Filter = (typeof FILTERS)[number]
const TEXT: Record<Filter, string> = { 'On track': 'text-good', 'At risk': 'text-soon', Overdue: 'text-late' }
const s = (n: number) => (n === 1 ? '' : 's')

export const HealthLabel = ({ h }: { h: ScheduleHealth }) => <Chip tone={TONE[h]}>{h}</Chip>

/** A project named in the address opens on its own. Otherwise the page starts on the queue. */
const fromAddress = (projects: Project[]) => {
  const id = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('project_id') ?? ''
  return projects.some((p) => p.id === id) ? id : ''
}

type Form = { task?: Task; parent?: Task; projectId: string }
type Summary = ReturnType<typeof projectSummary>

/**
 * Tasks opens on one queue of open work across every project, most overdue first. The health line above it filters by
 * how projects are doing and says why. Picking a project shows its deadline, health and progress with all its tasks.
 */
export function ProjectTasks() {
  const { db, can } = useSession()
  const projects = useMemo(() => db.projects.filter((p) => !p.archived).sort((a, b) => b.woDate.localeCompare(a.woDate)), [db.projects])
  const summaries = useMemo(() => new Map(projects.map((p) => [p.id, projectSummary(p, db.tasks)])), [projects, db.tasks])
  const [current, setCurrent] = useState(() => fromAddress(projects))
  const [filter, setFilter] = useState<Filter | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [del, setDel] = useState<Task | null>(null)
  const project = projects.find((p) => p.id === current)
  const sum = project && summaries.get(project.id)
  const editable = can('projects.edit')
  const act = { edit: (t: Task) => setForm({ task: t, projectId: t.projectId }), addSub: (t: Task) => setForm({ parent: t, projectId: t.projectId }), remove: setDel }
  const inFilter = projects.filter((p) => !filter || summaries.get(p.id)!.health === filter)
  const scope = new Set(inFilter.map((p) => p.id))
  const queue = taskQueue(db.tasks.filter((t) => scope.has(t.projectId)))
  const delSubs = del ? db.tasks.filter((t) => t.parentId === del.id).length : 0
  return (
    <div>
      <PageHead title="Tasks" count={project && sum ? `${project.woNumber} · ${sum.total} task${s(sum.total)}${sum.subtasks ? ` · ${sum.subtasks} subtask${s(sum.subtasks)}` : ''}` : `${queue.length} open task${s(queue.length)} across ${new Set(queue.map((q) => q.task.projectId)).size} projects`} />
      <Toolbar>
        <ProjectSearch projects={projects} value={current} onChange={setCurrent} />
        {!project && <HealthLine summaries={[...summaries.values()]} value={filter} onChange={setFilter} />}
        <span className="ml-auto"><NewButton onClick={() => setForm({ projectId: project?.id ?? '' })} disabled={!editable} why="Needs the projects.edit permission">New task</NewButton></span>
      </Toolbar>
      {project && sum ? (
        <>
          <button type="button" onClick={() => setCurrent('')} className="mb-3 inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-sm text-mute hover:bg-side hover:text-ink"><ArrowLeft size={14} aria-hidden />All projects</button>
          <ProjectPanel p={project} s={sum} />
          <Legend current={project.woNumber.split('-')[0]} />
          <TaskTable nodes={taskTree(db.tasks.filter((t) => t.projectId === project.id))} act={act}
            empty={<><p>No tasks for this project yet.</p>{editable && <button type="button" onClick={() => setForm({ projectId: project.id })} className="btn mt-3"><Plus size={15} aria-hidden />Add first task</button>}</>} />
        </>
      ) : (
        <>
          {filter && filter !== 'On track' && <Reasons projects={inFilter} summaries={summaries} health={filter} open={setCurrent} />}
          <Legend />
          <TaskTable nodes={queue} act={act} onProject={setCurrent} empty={filter ? `No open work on ${filter.toLowerCase()} projects.` : 'No open work. Every task is done.'} />
        </>
      )}
      {form && <TaskForm task={form.task} parent={form.parent} projectId={form.projectId} onClose={() => setForm(null)} />}
      <Ask open={!!del} title={`Delete "${del?.name}"?`} body={delSubs ? `Its ${delSubs} subtask${s(delSubs)} go with it. This cannot be undone.` : 'This cannot be undone.'} confirm={delSubs ? 'Delete all' : 'Delete'} danger onClose={() => setDel(null)}
        onConfirm={() => { if (del) deleteTask(db.tasks, del); setDel(null) }} />
    </div>
  )
}

/** Project counts by schedule health. Each count filters the queue; a second click clears it. */
function HealthLine({ summaries, value, onChange }: { summaries: Summary[]; value: Filter | null; onChange: (f: Filter | null) => void }) {
  return (
    <div role="group" aria-label="Filter by project health" className="flex flex-wrap items-center gap-1 text-sm">
      <span className="mr-1 text-mute">Projects</span>
      {FILTERS.map((f) => {
        const n = summaries.filter((x) => x.health === f).length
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

/** Why each project in the filter needs attention: its deadline, overdue work and work due soon. */
function Reasons({ projects, summaries, health, open }: { projects: Project[]; summaries: Map<string, Summary>; health: Filter; open: (id: string) => void }) {
  const rows = projects.map((p) => ({ p, s: summaries.get(p.id)! })).sort((a, b) => (a.s.due || '9999').localeCompare(b.s.due || '9999'))
  return (
    <section aria-label={`Why projects are ${health.toLowerCase()}`} className="surface mb-4 !p-0">
      <h2 className="border-b border-line px-5 py-3 text-sm font-semibold">{rows.length} project{s(rows.length)} {health === 'Overdue' ? 'past the project deadline' : 'need attention'}</h2>
      <ul>
        {rows.map(({ p, s: x }) => (
          <li key={p.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line px-5 py-3 text-sm last:border-0">
            <button type="button" onClick={() => open(p.id)} className="min-w-0 text-left font-medium hover:underline">{p.name} <span className="num text-xs font-normal text-mute">{p.woNumber}</span></button>
            <span className="text-mute">Project due <span className="num text-ink">{x.due ? day(x.due) : 'not set'}</span></span>
            <span className={cn('ml-auto font-medium', health === 'Overdue' ? 'text-late' : 'text-soon')}>{x.reasons.join(' · ')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const Fact = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div className={cn('min-w-0 sm:border-l sm:border-line sm:pl-5', className)}><p className="text-xs text-mute">{label}</p><div className="mt-1 text-sm font-medium">{children}</div></div>
)

/** One compact row: which project, when it is due, how it is doing and what needs attention. */
function ProjectPanel({ p, s: x }: { p: Project; s: Summary }) {
  return (
    <section aria-label="Project summary" className="surface mb-4 grid grid-cols-2 gap-x-5 gap-y-3 !px-5 !py-4 sm:flex sm:flex-wrap sm:items-center">
      <div className="col-span-2 min-w-0 sm:mr-auto sm:max-w-sm">
        <h2 className="truncate font-semibold" title={p.name}>{p.name}</h2>
        <p className="num text-xs text-mute">{p.woNumber}</p>
        {x.reasons.length > 0 && <p className={cn('mt-1 text-xs font-medium', x.health === 'Overdue' ? 'text-late' : 'text-soon')}>{x.reasons.join(' · ')}</p>}
      </div>
      <Fact label="Project due">{x.due ? <span className="num">{day(x.due)}</span> : <span className="font-normal text-mute">No project due date</span>}</Fact>
      <Fact label="Health"><HealthLabel h={x.health} /></Fact>
      <Fact label="Progress" className="sm:w-40">
        <span className="num">{x.done} of {x.total} done</span>
        <span className="mt-2 block"><Meter value={x.total ? x.done / x.total : 0} color={HUE.projects} label={`${x.done} of ${x.total} tasks done`} /></span>
      </Fact>
      <Fact label="Due soon"><span className={cn('num', x.dueSoon > 0 && 'text-soon')}>{x.dueSoon}</span></Fact>
      <Fact label="Overdue"><span className={cn('num', x.overdue > 0 && 'text-late')}>{x.overdue}</span></Fact>
    </section>
  )
}

/** What each work order prefix means, right above the table. */
function Legend({ current }: { current?: string }) {
  return (
    <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs text-mute">
      <span className="mr-2">Project ID</span>
      {PREFIXES.map((x, i) => <span key={x.prefix} className={cn(x.prefix === current && 'text-ink')}>{i > 0 && <span aria-hidden className="mr-2">·</span>}<span className="num font-semibold">{x.prefix}</span> {x.meaning}</span>)}
    </p>
  )
}
