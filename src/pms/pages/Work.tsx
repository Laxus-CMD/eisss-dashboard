import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, Check, Clock, GripVertical, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { cn, daysBetween } from '../../lib'
import { PRIORITIES, TASK_STATUSES, type Task, type TaskStatus } from '../model'
import { today } from '../clock'
import { overlaps, phaseStatus, timelineSummary } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, Chip, day, Empty, Field, NewButton, PageHead, SearchBox, Select, Sheet, Status, Table, Tabs, Tile, Tiles, Toolbar, type Col, IconBtn } from '../ui'
import { Card, HUE } from '../../components/Card'
import { Meter } from '../../components/Meter'
import Picker from '../../components/Picker'

const dueText = (t: Task) => {
  if (t.status === 'Completed') return `Done ${day(t.completedOn)}`
  const n = daysBetween(today(), t.due)
  return n === 0 ? 'Due today' : n < 0 ? `${-n} day${n === -1 ? '' : 's'} late` : `Due in ${n} day${n === 1 ? '' : 's'}`
}
const late = (t: Task) => t.status !== 'Completed' && t.due < today()

function moveTask(t: Task, status: TaskStatus) {
  if (t.status === status) return
  commit({ action: 'update', type: 'Task', refId: t.id, ref: t.name, old: { task_status: t.status }, new: { task_status: status } }, (d) => {
    const x = d.tasks.find((k) => k.id === t.id)!
    x.status = status
    x.completedOn = status === 'Completed' ? today() : ''
  })
  toast(`${t.name} moved to ${status}`)
}

// ---------- My Tasks ----------

export function MyTasks() {
  const { db, employee, user } = useSession()
  const [tab, setTab] = useState<'open' | 'done'>('open')
  const [text, setText] = useState('')
  const mine = db.tasks.filter((t) => t.assigneeId === employee?.id)
  const open = mine.filter((t) => t.status !== 'Completed').sort((a, b) => a.due.localeCompare(b.due))
  const done = mine.filter((t) => t.status === 'Completed').sort((a, b) => b.completedOn.localeCompare(a.completedOn))
  const personal = db.personal.filter((p) => p.userId === user.id)
  const list = tab === 'open' ? open : done
  return (
    <div>
      <PageHead title="My Tasks" count={employee ? `Assigned to ${employee.firstName} ${employee.lastName}` : 'This account has no employee record'} />
      <Tiles>
        <Tile icon={Clock} hue="projects" label="Late" value={String(open.filter(late).length)} tone={open.some(late) ? 'late' : undefined} note="Past the due date" />
        <Tile icon={CalendarDays} hue="projects" label="Due this week" value={String(open.filter((t) => t.due >= today() && daysBetween(today(), t.due) <= 7).length)} />
      </Tiles>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <Tabs label="Task lists" value={tab} onChange={setTab} items={[{ id: 'open', label: 'To do', count: open.length }, { id: 'done', label: 'Done', count: done.length }]} />
          {!employee ? <Empty>Pick a user with an employee record under "Viewing as" to see assigned tasks.</Empty> : list.length === 0 ? <Empty>{tab === 'open' ? 'Nothing to do. Nice.' : 'Nothing finished yet.'}</Empty> : (
            <ul className="grid gap-2">
              {list.map((t) => (
                <li key={t.id} className="surface flex flex-wrap items-center gap-3 !p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-mute"><span className="num">{nameOf.wo(db, t.projectId)}</span> · {nameOf.project(db, t.projectId)}</p>
                  </div>
                  <span className={cn('num text-sm', late(t) ? 'font-medium text-late' : 'text-mute')}>{dueText(t)}</span>
                  <Status s={t.status} />
                  {t.status === 'Not Started' && <button type="button" className="btn" onClick={() => moveTask(t, 'In Progress')}>Start</button>}
                  {t.status !== 'Completed' && <button type="button" className="btn-main" onClick={() => moveTask(t, 'Completed')}><Check size={15} aria-hidden />Complete</button>}
                  {t.status === 'Completed' && <button type="button" className="btn" onClick={() => moveTask(t, 'In Progress')}>Reopen</button>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Card title="My checklist" note="Only you see these." icon={ListChecks} hue="projects" className="h-fit">
          <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; commit(null, (d) => { d.personal.push({ id: uid('pt'), userId: user.id, text: text.trim(), done: false }) }); setText('') }}>
            <input aria-label="New checklist item" placeholder="Add an item" value={text} onChange={(e) => setText(e.target.value)} className="input" />
            <button type="submit" className="btn" aria-label="Add item"><Plus size={16} /></button>
          </form>
          <ul>
            {personal.map((p) => (
              <li key={p.id} className="group flex items-center gap-2 border-b border-line py-1 last:border-0">
                <label className="flex min-h-10 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={p.done} onChange={() => commit(null, (d) => { const x = d.personal.find((k) => k.id === p.id)!; x.done = !x.done })} className="size-4 accent-[rgb(var(--ink))]" />
                  <span className={cn(p.done && 'text-mute line-through')}>{p.text}</span>
                </label>
                <IconBtn label={`Delete ${p.text}`} onClick={() => commit(null, (d) => { d.personal = d.personal.filter((k) => k.id !== p.id) })}><Trash2 size={14} /></IconBtn>
              </li>
            ))}
            {personal.length === 0 && <li className="py-3 text-center text-mute">No items.</li>}
          </ul>
        </Card>
      </div>
    </div>
  )
}

// ---------- Project Tasks ----------

function TaskForm({ task, projectId, onClose }: { task?: Task; projectId: string; onClose: () => void }) {
  const { db } = useSession()
  const [t, setT] = useState<Task>(task ?? { id: uid('tsk'), projectId, name: '', description: '', status: 'Not Started', assigneeId: '', due: today(), completedOn: '', priority: 'Medium' })
  const [e, setE] = useState<Record<string, string>>({})
  const save = () => {
    const x: Record<string, string> = {}
    if (!t.name.trim()) x.name = 'Task name is required.'
    if (!t.assigneeId) x.assigneeId = 'Assign the task to someone.'
    if (!t.due) x.due = 'Due date is required.'
    setE(x)
    if (Object.keys(x).length) return
    commit({ action: task ? 'update' : 'create', type: 'Task', refId: t.id, ref: t.name, old: task ? { task_status: task.status, due_date: task.due } : null, new: { task_name: t.name, task_status: t.status, due_date: t.due } }, (d) => {
      const fixed = { ...t, completedOn: t.status === 'Completed' ? t.completedOn || today() : '' }
      const i = d.tasks.findIndex((k) => k.id === t.id)
      if (i >= 0) d.tasks[i] = fixed
      else d.tasks.push(fixed)
    })
    toast(task ? 'Task saved' : 'Task added')
    onClose()
  }
  return (
    <Sheet open title={task ? 'Edit task' : 'New task'} sub={nameOf.project(db, projectId)} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Save task</button></>}>
      <div className="grid gap-4">
        <Field label="Task name" required error={e.name}>{(p) => <input {...p} value={t.name} onChange={(ev) => setT({ ...t, name: ev.target.value })} className="input" />}</Field>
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

/** Fix for finding F6: the page picks a project itself instead of a broken link parameter. */
function useProjectPick() {
  const { db } = useSession()
  const list = db.projects.filter((p) => !p.archived).sort((a, b) => b.woDate.localeCompare(a.woDate))
  const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('project_id') ?? ''
  const [id, setId] = useState(list.some((p) => p.id === fromUrl) ? fromUrl : list.find((p) => p.status === 'In Progress')?.id ?? list[0]?.id ?? '')
  return { id, setId, list }
}

export function ProjectTasks() {
  const { db, can } = useSession()
  const { id, setId, list } = useProjectPick()
  const [edit, setEdit] = useState<{ task?: Task } | null>(null)
  const [del, setDel] = useState<Task | null>(null)
  const tasks = db.tasks.filter((t) => t.projectId === id)
  const project = db.projects.find((p) => p.id === id)
  const doneN = tasks.filter((t) => t.status === 'Completed').length
  const cols: Col<Task>[] = [
    { key: 'name', label: 'Task', render: (t) => <span className="block min-w-[160px]">{t.name}{t.description && <span className="block text-xs text-mute">{t.description}</span>}</span>, sort: (t) => t.name },
    { key: 'who', label: 'Assigned to', render: (t) => nameOf.emp(db, t.assigneeId), sort: (t) => nameOf.emp(db, t.assigneeId) },
    { key: 'due', label: 'Due', render: (t) => <span className={cn('num whitespace-nowrap', late(t) && 'font-medium text-late')}>{day(t.due)}<span className="block text-xs font-normal text-mute">{dueText(t)}</span></span>, sort: (t) => t.due },
    { key: 'pri', label: 'Priority', render: (t) => <Status s={t.priority} />, sort: (t) => PRIORITIES.indexOf(t.priority), hideBelow: 'md' },
    { key: 'status', label: 'Status', render: (t) => <Status s={t.status} />, sort: (t) => TASK_STATUSES.indexOf(t.status) },
    { key: 'act', label: 'Actions', render: (t) => can('projects.edit') ? <span className="flex gap-1"><IconBtn label={`Edit ${t.name}`} onClick={() => setEdit({ task: t })}><Pencil size={15} /></IconBtn><IconBtn label={`Delete ${t.name}`} onClick={() => setDel(t)}><Trash2 size={15} /></IconBtn></span> : null },
  ]
  return (
    <div>
      <PageHead title="Project Tasks" count={project ? `${project.woNumber} · ${tasks.length} tasks` : undefined}>
        <NewButton onClick={() => setEdit({})} disabled={!can('projects.edit') || !id} why="Needs the projects.edit permission">New task</NewButton>
      </PageHead>
      <Toolbar>
        <Select label="Project" value={id} onChange={(v) => setId(v)} options={list.map((p) => ({ value: p.id, label: `${p.woNumber} · ${p.name}` }))} className="min-w-[260px] flex-1 sm:max-w-md" />
      </Toolbar>
      <Tiles>
        <Tile icon={ListChecks} hue="projects" label="Progress" value={`${tasks.length ? Math.round((doneN / tasks.length) * 100) : 0}%`} note={`${doneN} of ${tasks.length} done`}><div className="mt-3"><Meter value={tasks.length ? doneN / tasks.length : 0} color={HUE.projects} label={`${doneN} of ${tasks.length} done`} /></div></Tile>
        <Tile icon={Clock} hue="projects" label="Late" value={String(tasks.filter(late).length)} tone={tasks.some(late) ? 'late' : undefined} />
      </Tiles>
      <Table label="Tasks" rows={tasks} cols={cols} rowKey={(t) => t.id} initialSort={{ key: 'due', down: false }} empty="No tasks for this project yet." />
      {edit && <TaskForm task={edit.task} projectId={id} onClose={() => setEdit(null)} />}
      <Ask open={!!del} title={`Delete "${del?.name}"?`} body="This cannot be undone." confirm="Delete task" danger onClose={() => setDel(null)} onConfirm={() => {
        if (del) { commit({ action: 'delete', type: 'Task', refId: del.id, ref: del.name, old: { task_name: del.name }, new: null }, (d) => { d.tasks = d.tasks.filter((k) => k.id !== del.id) }); toast('Task deleted') }
        setDel(null)
      }} />
    </div>
  )
}

// ---------- Kanban ----------

export function Kanban() {
  const { db, can } = useSession()
  const [project, setProject] = useState('')
  const [who, setWho] = useState('')
  const [q, setQ] = useState('')
  const [over, setOver] = useState<TaskStatus | null>(null)
  const needle = q.trim().toLowerCase()
  const active = db.projects.filter((p) => !p.archived && p.status !== 'Completed')
  const tasks = db.tasks.filter((t) => active.some((p) => p.id === t.projectId) && (!project || t.projectId === project) && (!who || t.assigneeId === who) && (!needle || t.name.toLowerCase().includes(needle)))
  const editable = can('projects.edit')
  const drop = (status: TaskStatus) => (e: DragEvent) => {
    e.preventDefault()
    setOver(null)
    const t = db.tasks.find((k) => k.id === e.dataTransfer.getData('text/plain'))
    if (t && editable) moveTask(t, status)
  }
  return (
    <div>
      <PageHead title="Kanban" count={`${tasks.length} tasks on active projects`} />
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search tasks" />
        <Select label="Project" value={project} onChange={setProject} options={active.map((p) => ({ value: p.id, label: `${p.woNumber} · ${p.name}` }))} all="All active projects" className="min-w-[220px]" />
        <Select label="Assignee" value={who} onChange={setWho} options={db.employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} all="Everyone" />
      </Toolbar>
      <div className="grid gap-3 md:grid-cols-3">
        {TASK_STATUSES.map((s, si) => {
          const col = tasks.filter((t) => t.status === s).sort((a, b) => a.due.localeCompare(b.due))
          return (
            <section key={s} aria-label={s} onDragOver={(e) => { if (editable) { e.preventDefault(); setOver(s) } }} onDragLeave={() => setOver(null)} onDrop={drop(s)} className={cn('min-w-0 rounded-box border bg-paper p-3 transition-colors', over === s ? 'border-ink' : 'border-line')}>
              <h2 className="flex items-center justify-between px-2 pb-2 pt-1 font-semibold">{s}<span className="num rounded-full bg-side px-2 text-xs font-medium text-mute">{col.length}</span></h2>
              <ul className="grid max-h-[70vh] grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto">
                {col.slice(0, 60).map((t) => (
                  <li key={t.id} draggable={editable} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className="group rounded-box border border-line bg-card p-3">
                    <div className="flex items-start gap-2">
                      <GripVertical size={15} aria-hidden className="mt-1 shrink-0 cursor-grab text-silver max-md:hidden" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug">{t.name}</p>
                        <p className="mt-1 truncate text-xs text-mute"><span className="num">{nameOf.wo(db, t.projectId)}</span> · {nameOf.project(db, t.projectId)}</p>
                      </div>
                      {t.priority === 'High' && <Chip tone="late">High</Chip>}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-mute">{nameOf.emp(db, t.assigneeId)}</span>
                      <span className={cn('num inline-flex items-center gap-1', late(t) ? 'font-medium text-late' : 'text-mute')}><CalendarDays size={12} aria-hidden />{day(t.due)}</span>
                    </div>
                    {editable && (
                      <div className="mt-2 flex justify-between gap-1 border-t border-line pt-2">
                        <button type="button" disabled={si === 0} onClick={() => moveTask(t, TASK_STATUSES[si - 1]!)} aria-label={`Move ${t.name} to ${TASK_STATUSES[si - 1] ?? ''}`} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs text-mute hover:bg-side hover:text-ink disabled:invisible"><ArrowLeft size={13} aria-hidden />{TASK_STATUSES[si - 1]}</button>
                        <button type="button" disabled={si === 2} onClick={() => moveTask(t, TASK_STATUSES[si + 1]!)} aria-label={`Move ${t.name} to ${TASK_STATUSES[si + 1] ?? ''}`} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs text-mute hover:bg-side hover:text-ink disabled:invisible">{TASK_STATUSES[si + 1]}<ArrowRight size={13} aria-hidden /></button>
                      </div>
                    )}
                  </li>
                ))}
                {col.length > 60 && <li className="px-2 py-1 text-center text-xs text-mute">{col.length - 60} more. Filter to see them.</li>}
                {col.length === 0 && <li className="rounded-box border border-dashed border-silver px-3 py-6 text-center text-sm text-mute">Drop a task here</li>}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Gantt ----------

const LANES = 'grid grid-cols-[144px_1fr] sm:grid-cols-[220px_1fr]'
/** Names stay in view while the dates scroll under them. */
const PINNED = 'sticky left-0 z-[1] border-r border-line'

export function Gantt() {
  const { db } = useSession()
  const [status, setStatus] = useState<'' | 'Planned' | 'In Progress' | 'Completed'>('In Progress')
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  // Rebuilt only when the projects or the filters change, so the scale below stays put while nothing moves.
  const { all, withTimeline, rows } = useMemo(() => {
    const all = db.projects.filter((p) => !p.archived)
    const withTimeline = all.filter((p) => p.phases.length)
    const rows = withTimeline.filter((p) => (!status || p.status === status) && (!needle || `${p.woNumber} ${p.name}`.toLowerCase().includes(needle))).sort((a, b) => a.phases[0]!.plannedStart.localeCompare(b.phases[0]!.plannedStart))
    return { all, withTimeline, rows }
  }, [db.projects, status, needle])
  const scale = useMemo(() => {
    const dates = rows.flatMap((p) => p.phases.flatMap((ph) => [ph.plannedStart, ph.plannedEnd, ph.actualStart, ph.actualEnd])).filter(Boolean).concat(today()).sort()
    const first = new Date(Date.parse(dates[0]!)), last = new Date(Date.parse(dates[dates.length - 1]!))
    const start = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1), end = Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 1)
    const at = (iso: string) => ((Date.parse(iso) - start) / (end - start)) * 100
    const months: { label: string; left: number }[] = []
    for (let d = new Date(start); d.getTime() < end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) months.push({ label: d.toLocaleDateString('en-PH', { month: 'short', year: d.getUTCMonth() === 0 ? '2-digit' : undefined, timeZone: 'UTC' }), left: at(d.toISOString().slice(0, 10)) })
    const width = (a: string, b: string) => Math.max(0.6, at(b) - at(a) + (86_400_000 / (end - start)) * 100)
    return { at, months, width, span: (end - start) / 86_400_000 }
  }, [rows])
  const minWidth = Math.max(720, scale.span * 4)
  // Open with today in view, a little right of the middle.
  const scroller = useRef<HTMLDivElement>(null)
  const placed = useRef(false)
  useEffect(() => {
    const el = scroller.current
    if (!el || placed.current) return
    placed.current = true
    const names = el.querySelector<HTMLElement>('[data-name]')?.offsetWidth ?? 0
    el.scrollLeft = Math.max(0, names + ((el.scrollWidth - names) * scale.at(today())) / 100 - el.clientWidth * 0.65)
  }, [scale])
  return (
    <div>
      <PageHead title="Gantt" count={`${withTimeline.length} of ${all.length} projects have a timeline`} />
      {withTimeline.length < all.length && <div className="mb-3 flex items-start gap-2 rounded-box bg-soon-bg px-4 py-3 text-sm text-soon"><AlertTriangle size={15} aria-hidden className="mt-1 shrink-0" />{all.length - withTimeline.length} projects have no timeline, so they are not drawn. New non-internal projects need one before work starts.</div>}
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search projects" />
        <Select label="Status" value={status} onChange={setStatus} options={['Planned', 'In Progress', 'Completed']} all="All statuses" />
        <span className="ml-auto flex flex-wrap gap-4 text-xs text-mute">
          <span className="flex items-center gap-2"><span className="h-2 w-5 rounded-full bg-silver" />Planned</span>
          <span className="flex items-center gap-2"><span className="h-2 w-5 rounded-full bg-ink" />Actual</span>
          <span className="flex items-center gap-2"><span className="h-2 w-5 rounded-full bg-accent" />Actual, still open</span>
          <span className="flex items-center gap-2"><span className="h-3 w-0.5 bg-accent" />Today</span>
        </span>
      </Toolbar>
      {rows.length === 0 ? <Empty>No timelines match.</Empty> : (
        <div ref={scroller} className="surface relative overflow-x-auto !p-0">
          <div style={{ minWidth }}>
            <div className={cn(LANES, 'border-b border-line bg-card')}>
              <div data-name className={cn('th bg-card', PINNED)}>Project and phase</div>
              <div className="relative h-9">{scale.months.map((m) => <span key={m.left} className="absolute top-2.5 border-l border-line pl-2 text-xs text-mute" style={{ left: `${m.left}%` }}>{m.label}</span>)}</div>
            </div>
            {rows.map((p) => {
              const s = timelineSummary(p.phases)
              return (
                <div key={p.id} className="border-b border-line last:border-0">
                  <div className={cn(LANES, 'bg-paper')}>
                    <div data-name title={p.name} className={cn('min-w-0 bg-paper px-3 py-2', PINNED)}><p className="truncate font-semibold">{p.name}</p><p className="num text-xs text-mute">{p.woNumber} · {s.percent}% done</p></div>
                    <div className="relative">
                      {scale.months.map((m) => <span key={m.left} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${m.left}%` }} />)}
                      <span className="absolute inset-y-0 w-0.5 bg-accent" style={{ left: `${scale.at(today())}%` }} />
                    </div>
                  </div>
                  {p.phases.map((ph, i) => (
                    <div key={ph.phaseId} className={cn(LANES, 'text-sm')}>
                      <div data-name className={cn('flex min-w-0 items-center gap-2 bg-card py-2 pl-3 pr-3 text-mute sm:pl-6', PINNED)}><span className="truncate">{nameOf.phase(ph.phaseId)}</span>{overlaps(p.phases, i) && <AlertTriangle size={12} className="shrink-0 text-soon" aria-label="Overlaps the previous phase" />}</div>
                      <div className="relative" title={`${nameOf.phase(ph.phaseId)}: planned ${day(ph.plannedStart)} to ${day(ph.plannedEnd)}${ph.actualStart ? `, actual from ${day(ph.actualStart)}${ph.actualEnd ? ` to ${day(ph.actualEnd)}` : ''}` : ''}`}>
                        {scale.months.map((m) => <span key={m.left} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${m.left}%` }} />)}
                        <span className="absolute inset-y-0 w-0.5 bg-accent/60" style={{ left: `${scale.at(today())}%` }} />
                        <span className="absolute top-1.5 h-2 rounded-full bg-silver" style={{ left: `${scale.at(ph.plannedStart)}%`, width: `${scale.width(ph.plannedStart, ph.plannedEnd)}%` }} />
                        {ph.actualStart && <span className={cn('absolute top-[18px] h-2 rounded-full', ph.actualEnd ? 'bg-ink' : 'bg-accent')} style={{ left: `${scale.at(ph.actualStart)}%`, width: `${scale.width(ph.actualStart, ph.actualEnd || today())}%` }} />}
                        <span className="sr-only">{phaseStatus(ph)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
