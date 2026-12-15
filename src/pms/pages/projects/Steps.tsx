// The first four steps of the project form.
import { AlertTriangle, FileText, X } from 'lucide-react'
import { useState } from 'react'
import { CLASSIFICATIONS, LEAD_UNITS, PAYMENT_TERMS, PHASES, PRIORITIES, PROJECT_STATUSES, WO_TYPES, type Db, type Phase } from '../../model'
import { today } from '../../clock'
import { durationText, nextWoNumber, overlaps, phaseStatus, timelineSummary, type Draft, type Errors } from '../../rules'
import { Chip, Field, Note, Select, Status } from '../../ui'
import Picker from '../../../components/Picker'
import type { Mode } from './Wizard'

export const lastEnd = (phases: Phase[]) => phases.reduce((m, p) => (p.actualEnd > m ? p.actualEnd : m), '')
export type StepProps = { d: Draft; set: (c: Partial<Draft>) => void; e: Errors; db: Db }

function Text({ label, k, d, set, e, required, type = 'text', hint, className, area }: { label: string; k: keyof Draft; required?: boolean; type?: string; hint?: string; className?: string; area?: boolean } & Omit<StepProps, 'db'>) {
  return (
    <Field label={label} required={required} error={e[k as string]} hint={hint} className={className}>
      {(p) => area ? <textarea {...p} rows={3} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input py-2" />
        : <input {...p} type={type} max={type === 'date' ? today() : undefined} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input" />}
    </Field>
  )
}
function Pick({ label, k, d, set, e, required, options, blankText = 'Select…', hint }: { label: string; k: keyof Draft; required?: boolean; options: { value: string; label: string }[]; blankText?: string; hint?: string } & Omit<StepProps, 'db'>) {
  return (
    <Field label={label} required={required} error={e[k as string]} hint={hint}>
      {(p) => <Picker {...p} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input"><option value="">{blankText}</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Picker>}
    </Field>
  )
}
const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }))

export function StepWork({ d, set, e, mode, db, wo }: StepProps & { mode: Mode; wo?: string }) {
  const preview = d.woDate && d.classification ? nextWoNumber(db, d.classification, d.woDate).number : '—'
  const file = (k: 'poFile' | 'contractFile', label: string) => (
    <Field label={label} hint="PDF only">
      {(p) => (
        <div className="flex items-center gap-2">
          <input {...p} type="file" accept="application/pdf" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) set({ [k]: f.name } as Partial<Draft>) }} className="input py-2 file:mr-3 file:rounded-full file:border-0 file:bg-side file:px-3 file:py-1 file:text-ink" />
          {d[k] && <span className="inline-flex shrink-0 items-center gap-1 text-sm"><FileText size={14} aria-hidden />{d[k]}</span>}
        </div>
      )}
    </Field>
  )
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Work Order #" hint={mode === 'create' ? 'Assigned on save from the class and the WO date period.' : 'Set when the project was created.'}>
        {(p) => <input {...p} readOnly value={mode === 'create' ? preview : wo ?? ''} className="input num bg-paper" />}
      </Field>
      <Text label="Work Order Date" k="woDate" type="date" required d={d} set={set} e={e} />
      <Text label="Project Name" k="name" required d={d} set={set} e={e} className="sm:col-span-2" />
      <Text label="Description" k="description" required area d={d} set={set} e={e} className="sm:col-span-2" />
      <Pick label="Project Classification" k="classification" required options={opts(CLASSIFICATIONS)} d={d} set={set} e={e} />
      <div />
      {file('poFile', 'PO Document (PDF)')}
      {file('contractFile', 'Contract Document (PDF)')}
    </div>
  )
}

export function StepProcurement({ d, set, e, db }: StepProps) {
  const customer = db.customers.find((c) => c.id === d.customerId)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Text label="Purchase Order #" k="poNumber" required hint="The customer's PO number." d={d} set={set} e={e} />
      <Text label="Purchase Order Date" k="poDate" type="date" d={d} set={set} e={e} />
      <Field label="Customer" required error={e.customerId}>
        {(p) => <Picker {...p} value={d.customerId} onChange={(ev) => set({ customerId: ev.target.value, subsidiaryId: '' })} className="input"><option value="">Select…</option>{db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Picker>}
      </Field>
      <Pick label="Subsidiary" k="subsidiaryId" blankText={customer?.subsidiaries.length ? 'None' : customer ? 'This customer has none' : 'Pick a customer first'} options={(customer?.subsidiaries ?? []).map((s) => ({ value: s.id, label: s.name }))} d={d} set={set} e={e} />
      <Pick label="Work Order Type" k="woType" required options={opts(WO_TYPES)} d={d} set={set} e={e} />
      <Pick label="Payment Terms" k="paymentTerms" required options={opts(PAYMENT_TERMS)} d={d} set={set} e={e} />
    </div>
  )
}

export function StepTeam({ d, set, e, db }: StepProps) {
  const people = (f: (x: Db['employees'][number]) => boolean) => db.employees.filter((x) => !x.archived && f(x)).map((x) => ({ value: x.id, label: `${x.firstName} ${x.lastName} · ${x.position}` }))
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Pick label="Project Manager" k="managerId" required hint="Employees marked as project managers." options={people((x) => x.isProjectManager)} d={d} set={set} e={e} />
      <Pick label="Proponent (Project Lead)" k="proponentId" required options={people((x) => x.isProponent)} d={d} set={set} e={e} />
      <Text label="Procurement Contact" k="procurementContact" d={d} set={set} e={e} />
      <Text label="End User Contact" k="endUserContact" d={d} set={set} e={e} />
      <Text label="Lead Time" k="leadTime" type="number" d={d} set={set} e={e} />
      <Pick label="Lead Time Unit" k="leadUnit" blankText="None" options={opts(LEAD_UNITS)} d={d} set={set} e={e} />
    </div>
  )
}

export function StepTimeline({ d, set, e }: Omit<StepProps, 'db'>) {
  const [add, setAdd] = useState('')
  const free = PHASES.filter((p) => !d.phases.some((x) => x.phaseId === p.id))
  const setPhase = (i: number, change: Partial<Phase>) => set({ phases: d.phases.map((p, k) => (k === i ? { ...p, ...change } : p)) })
  const sumUp = timelineSummary(d.phases)
  const dates = d.phases.flatMap((p) => [p.plannedStart, p.plannedEnd, p.actualStart, p.actualEnd]).filter(Boolean).sort()
  const lo = dates[0] ? Date.parse(dates[0]) : 0, hi = dates.length ? Date.parse(dates[dates.length - 1]!) + 86_400_000 : 1
  const pos = (a: string, b: string) => ({ left: `${((Date.parse(a) - lo) / (hi - lo)) * 100}%`, width: `${Math.max(1, ((Date.parse(b) + 86_400_000 - Date.parse(a)) / (hi - lo)) * 100)}%` })
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Project Kickoff Date" error={e.kickoff} hint="Copied onto every phase.">
          {(p) => <input {...p} type="date" value={d.kickoff} onChange={(ev) => set({ kickoff: ev.target.value })} className="input" />}
        </Field>
        <Pick label="Project Status" k="status" required options={opts(PROJECT_STATUSES)} hint="Completed needs every phase to have an actual end." d={d} set={set} e={e} />
        <Pick label="Priority" k="priority" required options={opts(PRIORITIES)} d={d} set={set} e={e} />
      </div>
      {e.phases && <Note tone="late">{e.phases}</Note>}
      <div className="grid gap-3">
        {d.phases.map((p, i) => {
          const st = phaseStatus(p)
          const err = (k: string) => e[`phase.${i}.${k}`]
          return (
            <div key={p.phaseId} className="rounded-box border border-line bg-card p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{PHASES.find((x) => x.id === p.phaseId)!.name}</p>
                <span className="flex items-center gap-2">
                  {overlaps(d.phases, i) && <Chip tone="soon" title="Actual work started before the previous phase's planned end"><AlertTriangle size={12} aria-hidden />Overlap</Chip>}
                  <Status s={st} />
                  <button type="button" aria-label={`Remove ${PHASES.find((x) => x.id === p.phaseId)!.name}`} onClick={() => set({ phases: d.phases.filter((_, k) => k !== i) })} className="grid size-8 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><X size={15} /></button>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {([['plannedStart', 'Planned start'], ['plannedEnd', 'Planned end'], ['actualStart', 'Actual start'], ['actualEnd', 'Actual end']] as const).map(([k, label]) => (
                  <Field key={k} label={label} error={err(k)}>{(fp) => <input {...fp} type="date" value={p[k]} onChange={(ev) => setPhase(i, { [k]: ev.target.value })} className="input" />}</Field>
                ))}
              </div>
              <p className="num mt-2 text-xs text-mute">Planned {durationText(p.plannedStart, p.plannedEnd)} · Actual {durationText(p.actualStart, p.actualEnd)}</p>
            </div>
          )
        })}
        {free.length > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <Select label="Add a phase" hideLabel={false} value={add} onChange={setAdd} options={free.map((p) => ({ value: p.id, label: p.name }))} all="Pick a phase" className="min-w-[220px]" />
            <button type="button" className="btn" disabled={!add} onClick={() => { set({ phases: [...d.phases, { phaseId: add, plannedStart: d.kickoff, plannedEnd: '', actualStart: '', actualEnd: '' }] }); setAdd('') }}>Add phase</button>
          </div>
        )}
      </div>
      {dates.length > 1 && (
        <section aria-label="Timeline preview" className="rounded-box border border-line bg-card p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="font-semibold">Preview</p>
            <p className="num text-mute">{sumUp.done} of {sumUp.total} phases done · {sumUp.percent}% complete</p>
          </div>
          {d.phases.filter((p) => p.plannedStart && p.plannedEnd).map((p) => (
            <div key={p.phaseId} className="grid grid-cols-[110px_1fr] items-center gap-2 py-1 text-xs">
              <span className="truncate text-mute">{PHASES.find((x) => x.id === p.phaseId)!.name}</span>
              <div className="relative h-5">
                <div className="absolute top-0 h-2 rounded-full bg-silver" style={pos(p.plannedStart, p.plannedEnd)} title="Planned" />
                {p.actualStart && <div className="absolute top-2.5 h-2 rounded-full bg-accent" style={pos(p.actualStart, p.actualEnd || today())} title="Actual" />}
              </div>
            </div>
          ))}
          <p className="mt-1 flex gap-4 text-xs text-mute"><span className="flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-silver" />Planned</span><span className="flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-accent" />Actual</span></p>
        </section>
      )}
    </div>
  )
}
