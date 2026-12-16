// Project Details: the work order, the customer and PO, who owns it and its documents, in one view.
// The fields, defaults and checks are the ones the old Work Order, Procurement and Team steps had.
import { ChevronRight, FileText, Paperclip } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { cn } from '../../../lib'
import { CLASSIFICATIONS, PAYMENT_TERMS, WO_TYPES, type Db, type Phase } from '../../model'
import { today } from '../../clock'
import { nextWoNumber, type Draft, type Errors } from '../../rules'
import { Field } from '../../ui'
import Picker from '../../../components/Picker'
import type { Mode } from './Wizard'

export const lastEnd = (phases: Phase[]) => phases.reduce((m, p) => (p.actualEnd > m ? p.actualEnd : m), '')
export type StepProps = { d: Draft; set: (c: Partial<Draft>) => void; e: Errors; db: Db }

export function Text({ label, k, d, set, e, required, type = 'text', hint, className, area }: { label: string; k: keyof Draft; required?: boolean; type?: string; hint?: ReactNode; className?: string; area?: boolean } & Omit<StepProps, 'db'>) {
  return (
    <Field label={label} required={required} error={e[k as string]} hint={hint as string} className={className}>
      {(p) => area ? <textarea {...p} rows={3} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input py-2" />
        : <input {...p} type={type} max={type === 'date' ? today() : undefined} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input" />}
    </Field>
  )
}
export function Pick({ label, k, d, set, e, required, options, blankText = 'Select…', hint, className }: { label: string; k: keyof Draft; required?: boolean; options: { value: string; label: string }[]; blankText?: string; hint?: string; className?: string } & Omit<StepProps, 'db'>) {
  return (
    <Field label={label} required={required} error={e[k as string]} hint={hint} className={className}>
      {(p) => <Picker {...p} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input"><option value="">{blankText}</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Picker>}
    </Field>
  )
}
export const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }))

/** A titled group of fields. Groups are divided by a rule and space, not boxed. */
export function Group({ title, note, children, action }: { title: string; note?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section aria-label={title} className="border-t border-line pt-6 first:border-t-0 first:pt-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div><h3 className="text-base font-semibold">{title}</h3>{note && <p className="mt-1 text-sm text-mute">{note}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** One PDF slot: a button to choose it, then its name and Remove. Only the file name is kept with the project. */
function Attachment({ label, k, d, set, view }: { label: string; k: 'poFile' | 'contractFile'; view: boolean } & Pick<StepProps, 'd' | 'set'>) {
  const name = d[k]
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-box bg-side text-mute"><FileText size={16} /></span>
        <span className="min-w-0"><span className="block text-sm font-medium">{label}</span><span className={cn('block truncate text-xs', name ? 'text-ink' : 'text-mute')} title={name || undefined}>{name || 'PDF only. None chosen.'}</span></span>
      </span>
      {view ? null : name ? (
        <button type="button" className="btn" aria-label={`Remove ${label}`} onClick={() => set({ [k]: '' })}>Remove</button>
      ) : (
        <label className="btn cursor-pointer focus-within:border-ink focus-within:ring-2 focus-within:ring-ink">
          <Paperclip size={15} aria-hidden />Choose PDF
          <input type="file" accept="application/pdf" aria-label={label} className="sr-only" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) set({ [k]: f.name }); ev.target.value = '' }} />
        </label>
      )}
    </li>
  )
}

export function Details({ d, set, e, db, mode, wo }: StepProps & { mode: Mode; wo?: string }) {
  const customer = db.customers.find((c) => c.id === d.customerId)
  const people = (f: (x: Db['employees'][number]) => boolean) => db.employees.filter((x) => !x.archived && f(x)).map((x) => ({ value: x.id, label: `${x.firstName} ${x.lastName} · ${x.position}` }))
  const preview = d.woDate && d.classification ? nextWoNumber(db, d.classification, d.woDate).number : 'Pick a class and date'
  const contactErrors = !!(e.procurementContact || e.endUserContact)
  const [contacts, setContacts] = useState(!!(d.procurementContact || d.endUserContact))
  const showContacts = contacts || contactErrors
  const filled = [d.procurementContact, d.endUserContact].filter(Boolean).length
  const view = mode === 'view'
  return (
    <div className="grid gap-8">
      <Group title="Work Order">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label="Work Order #" hint={mode === 'create' ? 'A preview. The final number is assigned when you create the project.' : 'Set when the project was created.'}>
            {(p) => <input {...p} readOnly value={mode === 'create' ? preview : wo ?? ''} className="input num bg-paper text-mute" />}
          </Field>
          <Text label="Work Order Date" k="woDate" type="date" required d={d} set={set} e={e} />
          <Text label="Project Name" k="name" required d={d} set={set} e={e} />
          <Pick label="Project Classification" k="classification" required options={opts(CLASSIFICATIONS)} d={d} set={set} e={e} hint="Sets the work order prefix." />
          <Text label="Description" k="description" required area d={d} set={set} e={e} className="sm:col-span-2" />
        </div>
      </Group>

      <Group title="Customer & PO">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label="Customer" required error={e.customerId}>
            {(p) => <Picker {...p} value={d.customerId} onChange={(ev) => set({ customerId: ev.target.value, subsidiaryId: '' })} className="input"><option value="">Select…</option>{db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Picker>}
          </Field>
          <Pick label="Subsidiary" k="subsidiaryId" blankText={customer?.subsidiaries.length ? 'None' : customer ? 'This customer has none' : 'Pick a customer first'} options={(customer?.subsidiaries ?? []).map((s) => ({ value: s.id, label: s.name }))} d={d} set={set} e={e} />
          <Text label="Customer PO #" k="poNumber" required hint="The customer's purchase order number." d={d} set={set} e={e} />
          <Text label="Customer PO Date" k="poDate" type="date" d={d} set={set} e={e} />
          <Pick label="Work Order Type" k="woType" required options={opts(WO_TYPES)} d={d} set={set} e={e} />
          <Pick label="Payment Terms" k="paymentTerms" required options={opts(PAYMENT_TERMS)} d={d} set={set} e={e} />
        </div>
      </Group>

      <Group title="Ownership">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Pick label="Project Manager" k="managerId" required hint="Employees marked as project managers." options={people((x) => x.isProjectManager)} d={d} set={set} e={e} />
          <Pick label="Proponent (Project Lead)" k="proponentId" required options={people((x) => x.isProponent)} d={d} set={set} e={e} />
        </div>
        <button type="button" aria-expanded={showContacts} onClick={() => setContacts(!showContacts)} className="mt-5 inline-flex min-h-9 items-center gap-2 rounded-box text-sm font-medium text-mute transition-colors hover:text-ink">
          <ChevronRight size={16} aria-hidden className={cn('transition-transform', showContacts && 'rotate-90')} />Procurement and end user contacts
          <span className="font-normal">{filled ? `${filled} added` : 'Optional'}</span>
        </button>
        {showContacts && (
          <div className="mt-4 grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <Text label="Procurement Contact" k="procurementContact" d={d} set={set} e={e} />
            <Text label="End User Contact" k="endUserContact" d={d} set={set} e={e} />
          </div>
        )}
      </Group>

      <Group title="Attachments">
        <ul className="divide-y divide-line">
          <Attachment label="PO document" k="poFile" d={d} set={set} view={view} />
          <Attachment label="Contract document" k="contractFile" d={d} set={set} view={view} />
        </ul>
      </Group>
    </div>
  )
}
