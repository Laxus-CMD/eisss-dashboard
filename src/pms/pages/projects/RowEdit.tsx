// Editing a project from its row in the list: phase dates, priority, status and manager.
// Each change passes the same checks as the project form and is written to the audit log.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnchor } from '../../../components/anchor'
import Picker from '../../../components/Picker'
import { Avatar, HealthTag, PhaseSteps } from '../../../components/project/Signals'
import type { Facts } from '../../health'
import { phaseName } from '../../health'
import { today } from '../../clock'
import { PRIORITIES, PROJECT_STATUSES, type Db, type Project } from '../../model'
import { validateStep, type Draft, type Errors } from '../../rules'
import { commit, nameOf, toast, useSession } from '../../store'
import { day, Status } from '../../ui'
import { lastEnd } from './Steps'

const check = (d: Draft, db: Db): Errors => ({ ...validateStep(2, d, db), ...validateStep(3, d, db) })

/**
 * Saves `next` onto the project, or returns why it cannot. Only a problem the change creates blocks it,
 * so an older gap elsewhere in the record does not stop a quick edit.
 */
export function saveProject(db: Db, p: Project, next: Partial<Project>, done: string): string | null {
  const d = { ...p, ...next } as Draft
  const before = check(p as Draft, db)
  const fresh = Object.entries(check(d, db)).find(([k, msg]) => before[k] !== msg)
  if (fresh) return fresh[1]
  const words = (x: Partial<Project>) => Object.fromEntries(Object.keys(next).map((k) => [k,
    k === 'managerId' ? nameOf.emp(db, x.managerId!) : k === 'phases' ? x.phases!.map((ph) => `${phaseName(ph)} ${ph.actualStart || 'not started'} to ${ph.actualEnd || 'open'}`) : x[k as keyof Project]]))
  commit({ action: 'update', type: 'Project', refId: p.id, ref: p.woNumber, old: words(p), new: words(d) }, (x) => {
    const i = x.projects.findIndex((y) => y.id === p.id)
    x.projects[i] = { ...x.projects[i]!, ...next, closedOn: d.status === 'Completed' ? lastEnd(d.phases) : '' }
  })
  toast(`${p.woNumber}: ${done}`)
  return null
}

const above = 'relative z-10'

/** A badge that opens a short list of choices when the person may edit. */
function Choice({ label, value, options, face, onPick, edit, className }: { label: string; value: string; options: { value: string; label: string }[]; face: ReactNode; onPick: (v: string) => void; edit: boolean; className?: string }) {
  if (!edit) return <span className={className}>{face}</span>
  return (
    <span className={className}>
      <Picker aria-label={label} value={value} face={face} onChange={(e) => onPick(e.target.value)} className={`${above} -m-1 p-1 hover:bg-side`}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Picker>
    </span>
  )
}

export function PriorityCell({ p, edit, className }: { p: Project; edit: boolean; className?: string }) {
  const { db } = useSession()
  return <Choice label={`Priority for ${p.name}: ${p.priority}`} value={p.priority} edit={edit} className={className} face={<Status s={p.priority} />}
    options={PRIORITIES.map((x) => ({ value: x, label: x }))} onPick={(v) => { const why = saveProject(db, p, { priority: v as Project['priority'] }, `priority set to ${v}`); if (why) toast(why) }} />
}

export function StatusCell({ p, f, edit, className }: { p: Project; f: Facts; edit: boolean; className?: string }) {
  const { db } = useSession()
  return <Choice label={`Status for ${p.name}: ${p.status}`} value={p.status} edit={edit} className={className} face={<HealthTag p={p} f={f} />}
    options={PROJECT_STATUSES.map((x) => ({ value: x, label: x }))} onPick={(v) => { const why = saveProject(db, p, { status: v as Project['status'] }, `status set to ${v}`); if (why) toast(why) }} />
}

export function ManagerCell({ p, edit, className }: { p: Project; edit: boolean; className?: string }) {
  const { db } = useSession()
  const name = nameOf.emp(db, p.managerId)
  const people = db.employees.filter((x) => !x.archived && (x.isProjectManager || x.id === p.managerId)).map((x) => ({ value: x.id, label: `${x.firstName} ${x.lastName}` }))
  return <Choice label={`Project manager for ${p.name}: ${name}`} value={p.managerId} edit={edit} className={className} face={<Avatar name={name} />}
    options={people} onPick={(v) => { const why = saveProject(db, p, { managerId: v }, `manager set to ${nameOf.emp(db, v)}`); if (why) toast(why) }} />
}

/** The phase dots. When the person may edit, each dot opens its actual start and end dates. */
export function PhaseCell({ p, edit, className }: { p: Project; edit: boolean; className?: string }) {
  return <PhaseSteps phases={p.phases} className={className} dot={edit ? (_, i, node) => <PhaseEdit p={p} i={i}>{node}</PhaseEdit> : undefined} />
}

function PhaseEdit({ p, i, children }: { p: Project; i: number; children: ReactNode }) {
  const { db } = useSession()
  const ph = p.phases[i]!
  const name = phaseName(ph)
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState(ph.actualStart)
  const [end, setEnd] = useState(ph.actualEnd)
  const [why, setWhy] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const style = useAnchor(open, trigger, pop, { width: 288 })
  const head = useId()

  const show = () => { setStart(ph.actualStart); setEnd(ph.actualEnd); setWhy(''); setOpen(true) }
  const close = (refocus = true) => { setOpen(false); if (refocus) trigger.current?.focus({ preventScroll: true }) }
  const save = () => {
    if (start === ph.actualStart && end === ph.actualEnd) return close()
    const phases = p.phases.map((x, k) => (k === i ? { ...x, actualStart: start, actualEnd: end } : x))
    const no = saveProject(db, p, { phases }, `${name} dates saved`)
    if (no) setWhy(no)
    else close()
  }

  // Focus goes into the panel; a press outside it or a scroll closes it.
  useEffect(() => {
    if (!open) return
    const el = pop.current
    el?.querySelector('input')?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => { if (!el?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close(false) }
    const moved = (e: Event) => { if (!el?.contains(e.target as Node)) close(false) }
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('scroll', moved, true)
    window.addEventListener('resize', moved)
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('scroll', moved, true); window.removeEventListener('resize', moved) }
  }, [open])

  const planned = ph.plannedStart && ph.plannedEnd ? `Planned ${day(ph.plannedStart)} to ${day(ph.plannedEnd)}` : 'No planned dates'
  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`${name}: change its dates`} title={name} onClick={() => (open ? close() : show())}
        className={`${above} press rounded-full transition hover:scale-110 ${open ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : ''}`}>
        {children}
      </button>
      {open && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape inside the panel closes it
        <div ref={pop} {...{ popover: 'manual' }} role="dialog" aria-labelledby={head} style={style}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); save() } }}
          className="z-50 animate-fade rounded-box border border-line bg-card p-4 text-ink shadow-raised">
          <p id={head} className="font-medium">{name}</p>
          <p className="num mt-1 text-xs text-mute">{planned}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-mute">Started
              <input type="date" className="input num mt-1 text-sm text-ink" value={start} max={today()} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="text-xs font-medium text-mute">Finished
              <input type="date" className="input num mt-1 text-sm text-ink" value={end} min={start || undefined} max={today()} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {!start && <button type="button" className="text-mute underline-offset-4 hover:text-ink hover:underline" onClick={() => setStart(today())}>Started today</button>}
            {start && !end && <button type="button" className="text-mute underline-offset-4 hover:text-ink hover:underline" onClick={() => setEnd(today())}>Finished today</button>}
            {(start || end) && <button type="button" className="text-mute underline-offset-4 hover:text-ink hover:underline" onClick={() => { setStart(''); setEnd('') }}>Clear dates</button>}
          </div>
          {why && <p role="alert" className="mt-3 text-sm text-late">{why}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => close()}>Cancel</button>
            <button type="button" className="btn-main" onClick={save}>Save</button>
          </div>
        </div>
      )}
    </>
  )
}
