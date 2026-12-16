// The form that creates, edits and shows a project, in three sections people can move between in any order:
// Project Details, Delivery Plan and Budget. The draft lives here, so nothing typed is lost when the section changes.
// On Create every rule runs, as the save has always done, and the person is taken to the first field that needs them.
import { Check, Pencil } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../../../lib'
import { type Db, type Project } from '../../model'
import { today } from '../../clock'
import { docTotal, invoiceStatus, nextWoNumber, paidOn, peso, sum, type Draft, type Errors } from '../../rules'
import { commit, nameOf, toast, uid, useSession } from '../../store'
import { day, Dl, Note, Section, Sheet, Status } from '../../ui'
import { Details, lastEnd } from './Steps'
import { Plan } from './Plan'
import { Budget } from './Budget'
import { countBySection, SECTIONS, validateAll, type SectionId } from './sections'

export type Mode = 'create' | 'edit' | 'view'
type Place = SectionId | 'related'

const blank = (): Draft => ({
  woDate: today(), name: '', description: '', classification: 'Services', poFile: '', contractFile: '', poNumber: '', poDate: '', customerId: '', subsidiaryId: '', woType: 'EISSS', paymentTerms: 'Net 30',
  managerId: '', proponentId: '', procurementContact: '', endUserContact: '', leadTime: '', leadUnit: '', kickoff: '', phases: [], status: 'Planned', priority: 'Medium', budgets: [],
})
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function Wizard({ mode, id, onClose, onMode }: { mode: Mode; id?: string; onClose: () => void; onMode: (m: Mode) => void }) {
  const { db, can } = useSession()
  const existing = id ? db.projects.find((p) => p.id === id) : undefined
  const [d, setD] = useState<Draft>(() => (existing ? structuredClone(existing) : blank()))
  const [place, setPlace] = useState<Place>('details')
  const [errors, setErrors] = useState<Errors>({})
  const [tried, setTried] = useState(false)
  const [banner, setBanner] = useState('')
  const [seek, setSeek] = useState(0)
  const body = useRef<HTMLDivElement>(null)
  const view = mode === 'view'
  const set = (change: Partial<Draft>) => { setD((x) => ({ ...x, ...change })); if (!tried) setErrors((e) => { const n = { ...e }; Object.keys(change).forEach((k) => delete n[k]); return n }) }
  // After a first try, the errors follow the draft, so a fixed field clears at once and the counts stay true.
  useEffect(() => { if (tried) setErrors(validateAll(d, db)) }, [d, db, tried])
  const counts = countBySection(errors)

  // Take the person to the first field that needs them, once the section showing it is on screen.
  useEffect(() => {
    if (!seek) return
    const el = body.current?.querySelector<HTMLElement>(`[data-section="${place}"] [aria-invalid="true"], [data-section="${place}"] [data-error]`)
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
  }, [seek, place])

  const save = () => {
    const e = validateAll(d, db)
    setErrors(e)
    setTried(true)
    const n = countBySection(e)
    const bad = SECTIONS.filter((s) => n[s.id])
    if (bad.length) {
      const [first, ...rest] = bad
      setPlace(first!.id)
      setBanner(`${plural(n[first!.id], 'field')} in ${first!.label} need${n[first!.id] === 1 ? 's' : ''} attention.${rest.length ? ` ${rest.map((s) => s.label).join(' and ')} also need${rest.length === 1 ? 's' : ''} a look.` : ''}`)
      setSeek((k) => k + 1)
      return
    }
    const total = sum(d.budgets, (b) => b.amount)
    try {
      if (mode === 'create') {
        const wo = nextWoNumber(db, d.classification, d.woDate)
        const pid = uid('prj')
        commit({ action: 'create', type: 'Project', refId: pid, ref: wo.number, old: null, new: { project_name: d.name, project_status: d.status, total_budget: total } }, (x) => {
          x.seq[wo.key] = (x.seq[wo.key] ?? 0) + 1
          x.projects.unshift({ ...(d as Project), id: pid, woNumber: wo.number, createdAt: today(), closedOn: d.status === 'Completed' ? lastEnd(d.phases) : '' })
        })
        toast(`${wo.number} created`)
      } else if (existing) {
        const before = existing as unknown as Record<string, unknown>
        const changed = Object.fromEntries(Object.entries(d).filter(([k, v]) => (typeof v === 'object' ? JSON.stringify(v) !== JSON.stringify(before[k]) : before[k] !== v)))
        const shown = (p: Record<string, unknown>) => Object.fromEntries(Object.keys(changed).map((k) => [k, k === 'budgets' ? (p.budgets as Project['budgets']).map((b) => `${nameOf.category(db, b.categoryId)} ${b.amount}`) : k === 'phases' ? (p.phases as Project['phases']).map((ph) => `${nameOf.phase(ph.phaseId)} ${ph.plannedStart}..${ph.plannedEnd} actual ${ph.actualStart || '-'}..${ph.actualEnd || '-'}`) : p[k]]))
        commit({ action: 'update', type: 'Project', refId: existing.id, ref: existing.woNumber, old: { ...shown(before), total_budget: sum(existing.budgets, (b) => b.amount) }, new: { ...shown(d as unknown as Record<string, unknown>), total_budget: total } }, (x) => {
          const i = x.projects.findIndex((p) => p.id === existing.id)
          x.projects[i] = { ...x.projects[i]!, ...(d as Project), closedOn: d.status === 'Completed' ? lastEnd(d.phases) : '' }
        })
        toast(`${existing.woNumber} saved`)
      }
    } catch {
      // Nothing was stored. The draft stays as it is, so the person can try again.
      setBanner('The project could not be saved. Everything you entered is still here. Try again.')
      return
    }
    onClose()
  }

  const title = mode === 'create' ? 'New project' : `${existing?.woNumber} · ${existing?.name}`
  const places: { id: Place; label: string; hint: string }[] = [...SECTIONS, ...(view && existing ? [{ id: 'related' as const, label: 'Related records', hint: 'Purchasing, billing and materials' }] : [])]
  const at = SECTIONS.findIndex((s) => s.id === place)
  const next = at >= 0 && at < SECTIONS.length - 1 ? SECTIONS[at + 1]! : null
  const go = (p: Place) => { setPlace(p); const pane = body.current?.closest('.overflow-y-auto'); if (pane) pane.scrollTop = 0 }
  const badge = (p: Place) => p !== 'related' && counts[p] > 0 && <span className="num ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-late-bg px-1 text-xs font-semibold text-late" title={`${plural(counts[p], 'field')} need attention`}>{counts[p]}</span>

  return (
    <Sheet open wide title={title} sub={view ? 'Read only' : mode === 'edit' ? 'Editing. Changes save when you press Save changes.' : 'Nothing is saved until you press Create project.'} onClose={onClose}
      footer={view ? (
        <>{can('projects.edit') && <button type="button" className="btn" onClick={() => onMode('edit')}><Pencil size={15} aria-hidden />Edit</button>}<button type="button" className="btn-main" onClick={onClose}>Close</button></>
      ) : (
        <>
          <button type="button" className="btn mr-auto" onClick={onClose}>Cancel</button>
          {next && <button type="button" className="btn max-sm:hidden" onClick={() => go(next.id)}>Next: {next.label}</button>}
          <button type="button" className="btn-main" onClick={save}><Check size={16} aria-hidden />{mode === 'create' ? 'Create project' : 'Save changes'}</button>
        </>
      )}>
      <div ref={body} className="md:grid md:grid-cols-[168px_minmax(0,1fr)] md:gap-10">
        <nav aria-label="Sections" className="no-print max-md:mb-6">
          <ol className="flex rounded-box bg-side p-1 md:sticky md:top-0 md:flex-col md:gap-1 md:bg-transparent md:p-0">
            {places.map((s, i) => (
              <li key={s.id} className="min-w-0 flex-1 md:flex-none">
                <button type="button" aria-current={place === s.id ? 'step' : undefined} onClick={() => go(s.id)}
                  className={cn('flex min-h-11 w-full items-center gap-2 rounded-inset px-2 text-left text-sm transition-colors md:gap-3 md:px-3 md:py-2',
                    place === s.id ? 'bg-card font-semibold text-ink shadow-rest md:bg-side md:shadow-none' : 'text-mute hover:text-ink md:hover:bg-side/60')}>
                  <span aria-hidden className={cn('num hidden size-6 shrink-0 place-items-center rounded-full border text-xs md:grid', place === s.id ? 'border-ink' : 'border-line')}>{i + 1}</span>
                  <span className="min-w-0 flex-1 max-md:text-center">
                    <span className="block truncate">{s.label}</span>
                    <span className="hidden truncate text-xs font-normal text-mute md:block">{s.hint}</span>
                  </span>
                  {badge(s.id)}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="min-w-0">
          {banner && <div className="mb-6" role="alert"><Note tone="late">{banner}</Note></div>}
          <fieldset disabled={view} className="min-w-0">
            <legend className="sr-only">{places.find((p) => p.id === place)?.label}</legend>
            <div data-section="details" hidden={place !== 'details'}><Details d={d} set={set} e={errors} mode={mode} db={db} wo={existing?.woNumber} /></div>
            <div data-section="plan" hidden={place !== 'plan'}><Plan d={d} set={set} e={errors} view={view} /></div>
            <div data-section="budget" hidden={place !== 'budget'}><Budget d={d} set={set} e={errors} db={db} view={view} projectId={existing?.id} /></div>
          </fieldset>
          {place === 'related' && existing && <Related db={db} p={existing} />}
        </div>
      </div>
    </Sheet>
  )
}

function Related({ db, p }: { db: Db; p: Project }) {
  const prs = db.prs.filter((x) => x.projectId === p.id)
  const pos = db.pos.filter((x) => x.projectId === p.id)
  const ms = db.milestones.filter((x) => x.projectId === p.id)
  const mats = db.materials.filter((x) => x.projectId === p.id)
  const tasks = db.tasks.filter((x) => x.projectId === p.id)
  return (
    <div className="grid gap-4">
      <Section title="Project">
        <Dl rows={[['Customer', nameOf.customer(db, p.customerId)], ['Customer PO', p.poNumber], ['Manager', nameOf.emp(db, p.managerId)], ['Lead', nameOf.emp(db, p.proponentId)], ['Payment terms', p.paymentTerms], ['Tasks', `${tasks.filter((t) => t.status === 'Completed').length} of ${tasks.length} done`]]} />
      </Section>
      <Section title="Procurement">
        {prs.length + pos.length === 0 ? <p className="text-mute">No purchase documents.</p> : (
          <ul className="grid gap-2">{[...prs, ...pos].map((x) => <li key={x.id} className="flex items-center justify-between gap-3"><span><span className="num font-medium">{x.number}</span> <span className="text-mute">{nameOf.vendor(db, x.vendorId)}</span></span><span className="flex items-center gap-2"><span className="num">{peso(docTotal(x.lines))}</span><Status s={x.status} /></span></li>)}</ul>
        )}
      </Section>
      <Section title="Milestones and billing">
        {ms.length === 0 ? <p className="text-mute">No milestones.</p> : (
          <ul className="grid gap-2">{ms.map((m) => <li key={m.id} className="flex flex-wrap items-center justify-between gap-2"><span>{m.name} <span className="text-xs text-mute">due {day(m.due)}</span></span><span className="flex items-center gap-2"><span className="num">{peso(m.amountDue)}</span>{m.invoices.map((i) => <Status key={i.id} s={invoiceStatus(i)} />)}<span className="num text-xs text-mute">Paid {peso(sum(m.invoices, paidOn))}</span></span></li>)}</ul>
        )}
      </Section>
      <Section title="Materials">
        {mats.length === 0 ? <p className="text-mute">No material requests.</p> : (
          <ul className="grid gap-2">{mats.map((m) => <li key={m.id} className="flex items-center justify-between"><span className="num font-medium">{m.number}</span><span className="flex items-center gap-2 text-sm text-mute">{m.items.length} items <Status s={m.status} /></span></li>)}</ul>
        )}
      </Section>
    </div>
  )
}
