import { useMemo, useState, type ReactNode } from 'react'
import { cn } from '../../../lib'
import type { Project, Task } from '../../model'
import { useSession } from '../../store'
import { DEMO_PROJECT, PREFIXES, projectSummary, type ScheduleHealth } from '../../tasks'
import { Ask, Chip, day, NewButton, PageHead, Table, Toolbar, type Col } from '../../ui'
import { HUE } from '../../../components/Card'
import { Meter } from '../../../components/Meter'
import type { Tone } from '../../../components/Pill'
import { deleteTask } from './actions'
import { ProjectSearch } from './ProjectSearch'
import { TaskForm } from './TaskForm'
import { TaskTable } from './TaskTable'

const TONE: Record<ScheduleHealth, Tone> = { Overdue: 'late', 'At risk': 'soon', 'On track': 'good', Complete: 'good', 'No tasks': 'neutral', 'No due dates': 'neutral' }
const RANK: ScheduleHealth[] = ['Overdue', 'At risk', 'On track', 'No due dates', 'No tasks', 'Complete']
export const HealthLabel = ({ h }: { h: ScheduleHealth }) => <Chip tone={TONE[h]}>{h}</Chip>

/** The project from the address, then the demo project. Without either the page opens on the portfolio. */
function startProject(projects: Project[]) {
  const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('project_id') ?? ''
  return projects.find((p) => p.id === fromUrl)?.id ?? projects.find((p) => p.woNumber === DEMO_PROJECT)?.id ?? ''
}

type Form = { task?: Task; parent?: Task; projectId: string }

export function ProjectTasks() {
  const { db, can } = useSession()
  const projects = useMemo(() => db.projects.filter((p) => !p.archived).sort((a, b) => b.woDate.localeCompare(a.woDate)), [db.projects])
  // Clearing the project shows the portfolio.
  const [current, choose] = useState(() => startProject(projects))
  const [form, setForm] = useState<Form | null>(null)
  const [del, setDel] = useState<Task | null>(null)
  const project = projects.find((p) => p.id === current)
  const tasks = project ? db.tasks.filter((t) => t.projectId === project.id) : []
  const s = project ? projectSummary(project, db.tasks) : null
  const editable = can('projects.edit')
  const delSubs = del ? db.tasks.filter((t) => t.parentId === del.id).length : 0
  return (
    <div>
      <PageHead title="Tasks" count={project && s ? `${project.woNumber} · ${s.total} task${s.total === 1 ? '' : 's'}${s.subtasks ? ` · ${s.subtasks} subtask${s.subtasks === 1 ? '' : 's'}` : ''}` : `Portfolio · ${projects.length} projects`}>
        <NewButton onClick={() => setForm({ projectId: project?.id ?? '' })} disabled={!editable} why="Needs the projects.edit permission">New task</NewButton>
      </PageHead>
      <Toolbar><ProjectSearch projects={projects} value={current} onChange={choose} /></Toolbar>
      {project && s ? (
        <>
          <Summary p={project} s={s} />
          <Legend current={project.woNumber.split('-')[0]} />
          <TaskTable tasks={tasks} onAdd={() => setForm({ projectId: project.id })}
            act={{ edit: (t) => setForm({ task: t, projectId: t.projectId }), addSub: (t) => setForm({ parent: t, projectId: t.projectId }), remove: setDel }} />
        </>
      ) : (
        <Portfolio projects={projects} open={choose} add={(p) => setForm({ projectId: p.id })} editable={editable} />
      )}
      {form && <TaskForm task={form.task} parent={form.parent} projectId={form.projectId} onClose={() => setForm(null)} />}
      <Ask open={!!del} title={`Delete "${del?.name}"?`} body={delSubs ? `Its ${delSubs} subtask${delSubs === 1 ? '' : 's'} go with it. This cannot be undone.` : 'This cannot be undone.'} confirm={delSubs ? 'Delete all' : 'Delete'} danger onClose={() => setDel(null)}
        onConfirm={() => { if (del) deleteTask(db.tasks, del); setDel(null) }} />
    </div>
  )
}

type S = ReturnType<typeof projectSummary>

const Fact = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div className={cn('min-w-0 sm:border-l sm:border-line sm:pl-5', className)}><p className="text-xs text-mute">{label}</p><div className="mt-1 text-sm font-medium">{children}</div></div>
)

/** One compact row: which project, when it is due, how it is doing and what needs attention. */
function Summary({ p, s }: { p: Project; s: S }) {
  return (
    <section aria-label="Project summary" className="surface mb-4 grid grid-cols-2 gap-x-5 gap-y-3 !px-5 !py-4 sm:flex sm:flex-wrap sm:items-center">
      <div className="col-span-2 min-w-0 sm:mr-auto sm:max-w-sm">
        <h2 className="truncate font-semibold" title={p.name}>{p.name}</h2>
        <p className="num text-xs text-mute">{p.woNumber}</p>
      </div>
      <Fact label="Project due">{s.due ? <span className="num">{day(s.due)}</span> : <span className="font-normal text-mute">No project due date</span>}</Fact>
      <Fact label="Health"><HealthLabel h={s.health} /></Fact>
      <Fact label="Progress" className="sm:w-40">
        <span className="num">{s.done} of {s.total} done</span>
        <span className="mt-2 block"><Meter value={s.total ? s.done / s.total : 0} color={HUE.projects} label={`${s.done} of ${s.total} tasks done`} /></span>
      </Fact>
      <Fact label="Due soon"><span className={cn('num', s.dueSoon > 0 && 'text-soon')}>{s.dueSoon}</span></Fact>
      <Fact label="Overdue"><span className={cn('num', s.overdue > 0 && 'text-late')}>{s.overdue}</span></Fact>
    </section>
  )
}

/** What each work order prefix means, right above the table. */
function Legend({ current }: { current?: string }) {
  return (
    <p className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-mute">
      <span>Project ID</span>
      {PREFIXES.map((x) => <span key={x.prefix} className={cn(x.prefix === current && 'text-ink')}><span className="num font-semibold">{x.prefix}</span> {x.meaning}</span>)}
    </p>
  )
}

/** Every project, with or without tasks, most urgent first. */
function Portfolio({ projects, open, add, editable }: { projects: Project[]; open: (id: string) => void; add: (p: Project) => void; editable: boolean }) {
  const { db } = useSession()
  const rows = useMemo(() => projects.map((p) => ({ p, s: projectSummary(p, db.tasks) })), [projects, db.tasks])
  type R = (typeof rows)[number]
  const cols: Col<R>[] = [
    { key: 'name', label: 'Project', render: ({ p }) => <span className="block min-w-[160px]">{p.name}<span className="num block text-xs font-normal text-mute">{p.woNumber}</span></span>, sort: ({ p }) => p.name },
    { key: 'due', label: 'Due', render: ({ s }) => s.due ? <span className="num whitespace-nowrap">{day(s.due)}</span> : <span className="text-mute">None</span>, sort: ({ s }) => s.due || '9999', hideBelow: 'md' },
    { key: 'health', label: 'Health', render: ({ s }) => <HealthLabel h={s.health} />, sort: ({ s }) => RANK.indexOf(s.health) },
    { key: 'progress', label: 'Progress', render: ({ s }) => s.total ? <span className="num whitespace-nowrap text-sm">{s.done} of {s.total} done</span> : null, sort: ({ s }) => (s.total ? s.done / s.total : -1), hideBelow: 'sm' },
    { key: 'soon', label: 'Due soon', render: ({ s }) => <span className={cn('num', s.dueSoon ? 'text-soon' : 'text-mute')}>{s.dueSoon}</span>, sort: ({ s }) => s.dueSoon, align: 'right', hideBelow: 'lg' },
    { key: 'late', label: 'Overdue', render: ({ s }) => <span className={cn('num', s.overdue ? 'text-late' : 'text-mute')}>{s.overdue}</span>, sort: ({ s }) => s.overdue, align: 'right', hideBelow: 'lg' },
    { key: 'add', label: '', render: ({ p, s }) => s.total === 0 && editable && p.status !== 'Completed' ? <button type="button" onClick={() => add(p)} className="btn whitespace-nowrap">Add first task</button> : null },
  ]
  return <Table label="Projects and their tasks" rows={rows} cols={cols} rowKey={({ p }) => p.id} onOpen={({ p }) => open(p.id)} initialSort={{ key: 'health', down: false }} />
}
