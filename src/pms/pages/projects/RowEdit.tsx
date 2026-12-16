// Editing a project from its row in the list: priority, status and manager.
// Each change passes the same checks as the project form and is written to the audit log.
import { type ReactNode } from 'react'
import Picker from '../../../components/Picker'
import { Avatar, HealthTag } from '../../../components/project/Signals'
import type { Facts } from '../../health'
import { phaseName } from '../../health'
import { PRIORITIES, PROJECT_STATUSES, type Db, type Project } from '../../model'
import { validateStep, type Draft, type Errors } from '../../rules'
import { commit, nameOf, toast, useSession } from '../../store'
import { Status } from '../../ui'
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
