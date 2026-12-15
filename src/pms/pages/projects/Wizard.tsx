// The form that creates, edits and shows a project, one step at a time.
import { Check, Pencil } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../../lib'
import { type Db, type Project } from '../../model'
import { today } from '../../clock'
import { docTotal, invoiceStatus, nextWoNumber, paidOn, peso, STEP_FIELDS, sum, validateStep, type Draft, type Errors } from '../../rules'
import { commit, nameOf, toast, uid, useSession } from '../../store'
import { day, Dl, Note, Section, Sheet, Status } from '../../ui'
import { lastEnd, StepProcurement, StepTeam, StepTimeline, StepWork } from './Steps'
import { StepBudget } from './Budget'

const STEPS = ['Work Order', 'Procurement', 'Team and Contacts', 'Timeline', 'Financials']
export type Mode = 'create' | 'edit' | 'view'

const blank = (): Draft => ({
  woDate: today(), name: '', description: '', classification: 'Services', poFile: '', contractFile: '', poNumber: '', poDate: '', customerId: '', subsidiaryId: '', woType: 'EISSS', paymentTerms: 'Net 30',
  managerId: '', proponentId: '', procurementContact: '', endUserContact: '', leadTime: '', leadUnit: '', kickoff: '', phases: [], status: 'Planned', priority: 'Medium', budgets: [],
})

export function Wizard({ mode, id, onClose, onMode }: { mode: Mode; id?: string; onClose: () => void; onMode: (m: Mode) => void }) {
  const { db, can } = useSession()
  const existing = id ? db.projects.find((p) => p.id === id) : undefined
  const [d, setD] = useState<Draft>(() => (existing ? structuredClone(existing) : blank()))
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Errors>({})
  const [banner, setBanner] = useState('')
  const view = mode === 'view'
  const set = (change: Partial<Draft>) => { setD((x) => ({ ...x, ...change })); setErrors((e) => { const n = { ...e }; Object.keys(change).forEach((k) => delete n[k]); return n }) }

  const next = () => {
    const e = validateStep(step, d, db)
    setErrors(e)
    if (Object.keys(e).length === 0) setStep(step + 1)
  }
  const back = () => { setErrors({}); setBanner(''); setStep(step - 1) }
  const save = () => {
    // The same rules run again on save, as the server would.
    for (let s = 0; s < STEPS.length; s++) {
      const e = validateStep(s, d, db)
      if (Object.keys(e).length) { setErrors(e); setStep(s); setBanner('Please correct the highlighted errors and try again.'); return }
    }
    const total = sum(d.budgets, (b) => b.amount)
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
    onClose()
  }

  const title = mode === 'create' ? 'New Project' : `${existing?.woNumber} · ${existing?.name}`
  const stepHas = (s: number) => Object.keys(errors).some((k) => STEP_FIELDS[s]!.includes(k.split('.')[0]!) || (s === 3 && k.startsWith('phase')))
  const pages = view ? [...STEPS, 'Related records'] : STEPS
  return (
    <Sheet open wide title={title} sub={mode === 'view' ? 'Read only' : mode === 'edit' ? 'Editing' : `Step ${step + 1} of 5 · ${STEPS[step]}`} onClose={onClose}
      footer={view ? (
        <>{can('projects.edit') && <button type="button" className="btn" onClick={() => onMode('edit')}><Pencil size={15} aria-hidden />Edit</button>}<button type="button" className="btn-main" onClick={onClose}>Close</button></>
      ) : (
        <>
          <button type="button" className="btn mr-auto" onClick={onClose}>Cancel</button>
          {step > 0 && <button type="button" className="btn" onClick={back}>Back</button>}
          {step < 4 ? <button type="button" className="btn-main" onClick={next}>Next</button> : <button type="button" className="btn-main" onClick={save}><Check size={16} aria-hidden />{mode === 'create' ? 'Create project' : 'Save changes'}</button>}
        </>
      )}>
      <ol className="mb-5 grid grid-cols-5 gap-2" aria-label="Steps">
        {pages.slice(0, 5).map((s, i) => (
          <li key={s}>
            <button type="button" disabled={!view && i > step} onClick={() => { setErrors({}); setStep(i) }} aria-current={i === step ? 'step' : undefined} className="group w-full text-left disabled:cursor-default">
              <span className={cn('block h-1.5 rounded-full transition-colors', i === step ? 'bg-accent' : i < step || view ? 'bg-ink' : 'bg-line', stepHas(i) && 'bg-late')} />
              <span className={cn('mt-2 block truncate text-xs max-sm:hidden', i === step ? 'font-semibold' : 'text-mute group-enabled:group-hover:text-ink')}>{i + 1}. {s}</span>
            </button>
          </li>
        ))}
      </ol>
      {view && <div className="mb-4"><button type="button" onClick={() => setStep(5)} className={cn('btn', step === 5 && '!border-ink font-semibold')}>Related records</button></div>}
      {banner && <div className="mb-4"><Note tone="late">{banner}</Note></div>}
      <fieldset disabled={view} className="min-w-0">
        <legend className="sr-only">{pages[step]}</legend>
        {step === 0 && <StepWork d={d} set={set} e={errors} mode={mode} db={db} wo={existing?.woNumber} />}
        {step === 1 && <StepProcurement d={d} set={set} e={errors} db={db} />}
        {step === 2 && <StepTeam d={d} set={set} e={errors} db={db} />}
        {step === 3 && <StepTimeline d={d} set={set} e={errors} />}
        {step === 4 && <StepBudget d={d} set={set} e={errors} db={db} view={view} projectId={existing?.id} />}
      </fieldset>
      {step === 5 && existing && <Related db={db} p={existing} />}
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
