import { ChartColumn, ChevronDown, ChevronRight, FileText, Flag, HandCoins, Landmark, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { addDays, PAYMENT_METHODS, type Invoice, type Milestone, type MilestoneStatus, type PaymentMethod } from '../model'
import { today } from '../clock'
import { invoiceStatus, paidOn, peso, sum } from '../rules'
import { bucketById, bucketOf } from '../aging'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, day, Empty, Field, NewButton, Note, PageHead, Select, Sheet, Status, useDeepLink } from '../ui'
import { Card, HUE, Kpi } from '../../components/Card'
import { Parts, Ring } from '../../components/Meter'
import { AgingReport, PriorityText } from './billing/Aging'
import Picker from '../../components/Picker'

// ---------- Project milestones ----------

export function Milestones() {
  const { db, can } = useSession()
  const active = db.projects.filter((p) => !p.archived)
  const billed = active.filter((p) => db.milestones.some((m) => m.projectId === p.id))
  const [projectId, setProjectId] = useState(billed.find((p) => p.status === 'In Progress')?.id ?? billed[0]?.id ?? active[0]?.id ?? '')
  const [ask, setAsk] = useState<null | { kind: 'milestone'; m?: Milestone } | { kind: 'invoice'; m: Milestone } | { kind: 'payment'; inv: Invoice; m: Milestone } | { kind: 'delete'; m: Milestone }>(null)
  const [folded, setFolded] = useState<Set<string>>(new Set())
  useDeepLink({ open: (id) => (active.some((p) => p.id === id) ? setProjectId(id) : toast('That project no longer exists.')) })
  const list = db.milestones.filter((m) => m.projectId === projectId).sort((a, b) => a.due.localeCompare(b.due))
  const project = active.find((p) => p.id === projectId)
  const live = (i: Invoice) => i.stored !== 'Cancelled'
  const value = sum(list, (m) => m.amountDue)
  const invoiced = sum(list.flatMap((m) => m.invoices.filter(live)), (i) => i.amount)
  const collected = sum(list.flatMap((m) => m.invoices), paidOn)
  const outstanding = sum(list.flatMap((m) => m.invoices.filter((i) => live(i) && i.stored !== 'Draft')), (i) => Math.max(0, i.amount - paidOn(i)))
  const late = sum(list.flatMap((m) => m.invoices.filter((i) => live(i) && i.stored !== 'Draft' && i.due < today())), (i) => Math.max(0, i.amount - paidOn(i)))
  const done = list.filter((m) => m.status === 'Completed').length
  const edit = can('milestones.edit')
  const pct = (n: number) => `${Math.round(n * 100)}%`
  const toggle = (id: string) => setFolded((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <div>
      <PageHead title="Project Milestones" count={`${db.milestones.length} milestones · ${db.milestones.flatMap((m) => m.invoices).length} invoices`}>
        <NewButton onClick={() => setAsk({ kind: 'milestone' })} disabled={!can('milestones.create') || !projectId} why="Needs the milestones.create permission">New milestone</NewButton>
      </PageHead>

      <section aria-label="Select project" className="surface mb-5">
        <Select label="Project" hideLabel={false} value={projectId} onChange={(v) => setProjectId(v)} options={active.map((p) => ({ value: p.id, label: `${p.name} (${p.woNumber})` }))} />
      </section>

      <ul aria-label="Project billing figures" className="mb-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <li><Kpi icon={Landmark} hue="billing" label="Project value" value={peso(value)} note={`Across ${list.length} milestone${list.length === 1 ? '' : 's'}`} /></li>
        <li><Kpi icon={FileText} hue="billing" label="Total invoiced" value={peso(invoiced)} note={value ? `${pct(invoiced / value)} of the value` : undefined} /></li>
        <li><Kpi icon={HandCoins} hue="billing" label="Total collected" value={peso(collected)} note={invoiced ? `${pct(collected / invoiced)} of what was invoiced` : undefined} /></li>
        <li><Kpi icon={Wallet} hue="billing" label="Outstanding" value={peso(outstanding)} tone={late ? 'late' : undefined} note={late ? `${peso(late)} past due` : outstanding ? 'Nothing past due' : 'Nothing owed'} /></li>
      </ul>

      <div className="mb-8 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Completion" icon={Flag} hue="billing">
          <div className="flex items-center gap-5">
            <Ring value={list.length ? pct(done / list.length) : '–'} caption="milestones" parts={[{ name: 'Done', value: done, text: String(done), color: HUE.billing }, { name: 'Not done', value: list.length - done, text: String(list.length - done), color: 'rgb(var(--line))' }]} />
            <p className="text-sm text-mute"><span className="num text-xl font-medium text-ink">{done} of {list.length}</span><span className="mt-1 block">milestones done</span></p>
          </div>
        </Card>
        <Card title="Collection progress" icon={ChartColumn} hue="billing" note="Collected and invoiced against the project value">
          <p className="num mb-3 text-sm"><span className="text-xl font-medium">{peso(collected)}</span> <span className="text-mute">of {peso(value)} collected</span></p>
          <Parts parts={[
            { name: 'Collected', value: collected, text: peso(collected), color: HUE.billing },
            { name: 'Invoiced, not collected', value: Math.max(0, invoiced - collected), text: peso(Math.max(0, invoiced - collected)), color: 'rgb(var(--ink))' },
            { name: 'Not yet invoiced', value: Math.max(0, value - invoiced), text: peso(Math.max(0, value - invoiced)), color: 'rgb(var(--line))' },
          ]} />
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-mute">
            <li className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-billing" />Collected</li>
            <li className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-ink" />Invoiced, not collected</li>
            <li className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-line" />Not yet invoiced</li>
          </ul>
        </Card>
      </div>

      <h2 className="mb-4 flex items-center gap-2 text-base font-medium">Milestones<span className="num rounded-full bg-side px-2 text-xs text-mute">{list.length}</span>{project && <span className="text-sm font-normal text-mute">· {project.name}</span>}</h2>
      {list.length === 0 ? <Empty>No milestones for this project.</Empty> : (
        <div className="grid gap-4">
          {list.map((m) => {
            const inv = sum(m.invoices.filter(live), (i) => i.amount)
            const paid = sum(m.invoices, paidOn)
            const open = !folded.has(m.id)
            return (
              <section key={m.id} aria-label={m.name} className="surface !p-0">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-5 py-4">
                  <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} invoices of ${m.name}`} onClick={() => toggle(m.id)} className="-ml-2 grid size-9 shrink-0 place-items-center rounded-full text-mute hover:bg-side hover:text-ink">{open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>
                  <div className="min-w-0 flex-1 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-base font-semibold">{m.name}</h3>
                      {edit ? <Picker aria-label={`Status of ${m.name}`} value={m.status} onChange={(e) => commit({ action: 'update', type: 'Milestone', refId: m.id, ref: m.name, old: { status: m.status }, new: { status: e.target.value } }, (d) => { d.milestones.find((x) => x.id === m.id)!.status = e.target.value as MilestoneStatus })} className="input !min-h-8 w-auto py-0 text-sm">{(['Pending', 'In Progress', 'Completed'] as MilestoneStatus[]).map((st) => <option key={st}>{st}</option>)}</Picker> : <Status s={m.status} />}
                    </div>
                    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                      {([['Amount due', peso(m.amountDue)], ['Due', day(m.due)], ['Invoiced', peso(inv)], ['Collected', peso(paid)], ['Balance', peso(Math.max(0, inv - paid))]] as const).map(([k, v]) => (
                        <div key={k} className="flex gap-1"><dt className="text-mute">{k}</dt><dd className="num font-medium">{v}</dd></div>
                      ))}
                    </dl>
                  </div>
                  <span className="flex items-center gap-1">
                    {edit && <button type="button" aria-label={`Edit ${m.name}`} title="Edit milestone" onClick={() => setAsk({ kind: 'milestone', m })} className="grid size-9 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><Pencil size={15} /></button>}
                    {can('milestones.delete') && <button type="button" aria-label={`Delete ${m.name}`} title={m.invoices.length ? 'Has invoices, so it cannot be deleted' : 'Delete milestone'} disabled={m.invoices.length > 0} onClick={() => setAsk({ kind: 'delete', m })} className="grid size-9 place-items-center rounded-full text-mute hover:bg-side hover:text-late disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-mute"><Trash2 size={15} /></button>}
                    {edit && inv < m.amountDue && <button type="button" className="btn ml-1" onClick={() => setAsk({ kind: 'invoice', m })}><Plus size={15} aria-hidden />Invoice</button>}
                  </span>
                </div>
                {open && (
                  <ul className="border-t border-line">
                    {m.invoices.map((i) => {
                      const st = invoiceStatus(i)
                      const bal = Math.max(0, i.amount - paidOn(i))
                      const aged = st !== 'Draft' && st !== 'Cancelled' && bal > 0 ? bucketOf(i.due) : null
                      const b = aged && bucketById(aged.bucket)
                      return (
                        <li key={i.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-line px-5 py-4 first:border-0 sm:pl-16">
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-3"><span className="num font-medium">#{i.number}</span><Status s={st} /></p>
                            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                              {([['Amount', peso(i.amount)], ['Paid', peso(paidOn(i))], ['Balance', peso(bal)], ['Due', day(i.due)]] as const).map(([k, v]) => (
                                <div key={k} className="flex gap-1"><dt className="text-mute">{k}</dt><dd className="num">{v}</dd></div>
                              ))}
                            </dl>
                            {b && <p className="mt-2 text-sm"><span className="num font-medium text-late">{aged.days} days late</span><span className="text-mute"> · </span><PriorityText p={b.priority} /><span className="text-mute"> · {b.action}</span></p>}
                            {i.payments.length > 0 && <p className="mt-1 text-xs text-mute">{i.payments.map((p) => `${p.reference} on ${day(p.date)}`).join(', ')}</p>}
                          </div>
                          {st !== 'Paid' && st !== 'Cancelled' && st !== 'Draft' && edit && <button type="button" className="btn !min-h-9 text-sm" onClick={() => setAsk({ kind: 'payment', inv: i, m })}>Log payment</button>}
                        </li>
                      )
                    })}
                    {m.invoices.length === 0 && <li className="px-5 py-4 text-sm text-mute sm:pl-16">No invoice yet.</li>}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <AgingReport />

      {ask?.kind === 'milestone' && <MilestoneForm projectId={projectId} m={ask.m} onClose={() => setAsk(null)} />}
      {ask?.kind === 'invoice' && <InvoiceForm m={ask.m} onClose={() => setAsk(null)} />}
      {ask?.kind === 'payment' && <PaymentForm m={ask.m} inv={ask.inv} onClose={() => setAsk(null)} />}
      <Ask open={ask?.kind === 'delete'} title={`Delete "${ask?.kind === 'delete' ? ask.m.name : ''}"?`} body="This cannot be undone." confirm="Delete" danger onClose={() => setAsk(null)}
        onConfirm={() => { if (ask?.kind === 'delete') { const m = ask.m; commit({ action: 'delete', type: 'Milestone', refId: m.id, ref: m.name, old: { name: m.name, amount_due: m.amountDue }, new: null }, (d) => { d.milestones = d.milestones.filter((x) => x.id !== m.id) }); toast('Milestone deleted') } setAsk(null) }} />
    </div>
  )
}

function MiniForm({ title, onClose, onSave, children }: { title: string; onClose: () => void; onSave: () => void; children: ReactNode }) {
  return <Sheet open title={title} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={onSave}>Save</button></>}><div className="grid gap-4">{children}</div></Sheet>
}

function MilestoneForm({ projectId, m, onClose }: { projectId: string; m?: Milestone; onClose: () => void }) {
  const { db } = useSession()
  const [d, setD] = useState(m ? { name: m.name, description: m.description, amount: String(m.amountDue), due: m.due } : { name: '', description: '', amount: '', due: addDays(today(), 30) })
  const billed = m ? sum(m.invoices.filter((i) => i.stored !== 'Cancelled'), (i) => i.amount) : 0
  const [e, setE] = useState<Record<string, string>>({})
  return (
    <MiniForm title={m ? `Edit ${m.name}` : 'New milestone'} onClose={onClose} onSave={() => {
      const x: Record<string, string> = {}
      if (!d.name.trim()) x.name = 'Name is required.'
      if (!(Number(d.amount) > 0)) x.amount = 'Enter the amount due.'
      else if (Number(d.amount) < billed - 0.005) x.amount = `${peso(billed, true)} is already invoiced, so the amount cannot be lower.`
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.due)) x.due = 'Pick a due date.'
      setE(x)
      if (Object.keys(x).length) return
      if (m) {
        const next = { name: d.name.trim(), description: d.description, amountDue: Number(d.amount), due: d.due }
        commit({ action: 'update', type: 'Milestone', refId: m.id, ref: next.name, old: { name: m.name, amount_due: m.amountDue, due: m.due }, new: { name: next.name, amount_due: next.amountDue, due: next.due } }, (db2) => { Object.assign(db2.milestones.find((k) => k.id === m.id)!, next) })
        toast('Milestone saved')
        onClose()
        return
      }
      const id = uid('ms')
      commit({ action: 'create', type: 'Milestone', refId: id, ref: d.name, old: null, new: { name: d.name, amount_due: Number(d.amount) } }, (db2) => { db2.milestones.push({ id, projectId, name: d.name.trim(), description: d.description, amountDue: Number(d.amount), due: d.due, status: 'Pending', invoices: [] }) })
      toast('Milestone added')
      onClose()
    }}>
      <p className="text-mute">{nameOf.project(db, projectId)}</p>
      <Field label="Name" required error={e.name}>{(p) => <input {...p} value={d.name} onChange={(ev) => setD({ ...d, name: ev.target.value })} className="input" />}</Field>
      <Field label="Description">{(p) => <textarea {...p} rows={2} value={d.description} onChange={(ev) => setD({ ...d, description: ev.target.value })} className="input py-2" />}</Field>
      <Field label="Amount due" required error={e.amount}>{(p) => <input {...p} inputMode="decimal" value={d.amount} onChange={(ev) => setD({ ...d, amount: ev.target.value })} className="input num" />}</Field>
      <Field label="Due date" error={e.due}>{(p) => <input {...p} type="date" value={d.due} onChange={(ev) => setD({ ...d, due: ev.target.value })} className="input" />}</Field>
    </MiniForm>
  )
}

function InvoiceForm({ m, onClose }: { m: Milestone; onClose: () => void }) {
  const { db } = useSession()
  const allNumbers = db.milestones.flatMap((k) => k.invoices.map((i) => i.number.toLowerCase()))
  const left = m.amountDue - sum(m.invoices.filter((i) => i.stored !== 'Cancelled'), (i) => i.amount)
  const [d, setD] = useState({ number: '', amount: String(left), issued: today(), due: addDays(today(), 30), stored: 'Sent' as Invoice['stored'] })
  const [e, setE] = useState<Record<string, string>>({})
  return (
    <MiniForm title={`Issue invoice · ${m.name}`} onClose={onClose} onSave={() => {
      const x: Record<string, string> = {}
      if (!d.number.trim()) x.number = 'Invoice number is required.'
      else if (allNumbers.includes(d.number.trim().toLowerCase())) x.number = 'Another invoice has this number.'
      const a = Number(d.amount)
      if (!(a > 0)) x.amount = 'Enter the invoice amount.'
      else if (a > left + 0.005) x.amount = `Only ${peso(left, true)} is left to bill on this milestone.`
      setE(x)
      if (Object.keys(x).length) return
      const id = uid('inv')
      commit({ action: 'create', type: 'Milestone invoice', refId: id, ref: d.number, old: null, new: { invoice_amount: a, status: d.stored } }, (db2) => { db2.milestones.find((k) => k.id === m.id)!.invoices.push({ id, number: d.number.trim(), amount: a, issued: d.issued, due: d.due, stored: d.stored, payments: [] }) })
      toast(`${d.number} issued`)
      onClose()
    }}>
      <Field label="Invoice number" required error={e.number}>{(p) => <input {...p} value={d.number} onChange={(ev) => setD({ ...d, number: ev.target.value })} className="input" />}</Field>
      <Field label="Amount" required error={e.amount} hint={`Left to bill: ${peso(left, true)}`}>{(p) => <input {...p} inputMode="decimal" value={d.amount} onChange={(ev) => setD({ ...d, amount: ev.target.value })} className="input num" />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Issued">{(p) => <input {...p} type="date" value={d.issued} onChange={(ev) => setD({ ...d, issued: ev.target.value })} className="input" />}</Field>
        <Field label="Due">{(p) => <input {...p} type="date" value={d.due} onChange={(ev) => setD({ ...d, due: ev.target.value })} className="input" />}</Field>
      </div>
      <Field label="Status" hint="Without a stored status, the screen works it out from payments.">{(p) => <Picker {...p} value={d.stored} onChange={(ev) => setD({ ...d, stored: ev.target.value as Invoice['stored'] })} className="input"><option value="Sent">Sent</option><option value="Draft">Draft</option><option value="">From payments</option></Picker>}</Field>
    </MiniForm>
  )
}

function PaymentForm({ m, inv, onClose }: { m: Milestone; inv: Invoice; onClose: () => void }) {
  const bal = inv.amount - paidOn(inv)
  const [d, setD] = useState({ reference: '', amount: String(bal), date: today(), method: 'Bank Transfer' as PaymentMethod, notes: '' })
  const [e, setE] = useState<Record<string, string>>({})
  return (
    <MiniForm title={`Log payment · ${inv.number}`} onClose={onClose} onSave={() => {
      const x: Record<string, string> = {}
      if (!d.reference.trim()) x.reference = 'Reference is required.'
      const a = Number(d.amount)
      if (!(a > 0)) x.amount = 'Enter the amount paid.'
      else if (a > bal + 0.005) x.amount = `The balance is only ${peso(bal, true)}.`
      if (d.date > today()) x.date = 'Payment date cannot be in the future.'
      if (inv.stored === 'Draft' || inv.stored === 'Cancelled') x.amount = 'Send the invoice before logging a payment on it.'
      setE(x)
      if (Object.keys(x).length) return
      const id = uid('pay')
      commit({ action: 'create', type: 'Milestone payment', refId: id, ref: d.reference, old: null, new: { invoice: inv.number, amount_paid: a } }, (db2) => {
        const i = db2.milestones.find((k) => k.id === m.id)!.invoices.find((k) => k.id === inv.id)!
        i.payments.push({ id, reference: d.reference.trim(), amount: a, date: d.date, method: d.method, notes: d.notes })
        // A sent invoice that receives money follows its payments from now on.
        if (i.stored === 'Sent') i.stored = ''
      })
      toast('Payment logged')
      onClose()
    }}>
      <Note tone="info">Payments cannot be edited or deleted once logged, as in the live system. Check the figures first.</Note>
      <Field label="Reference" required error={e.reference}>{(p) => <input {...p} value={d.reference} onChange={(ev) => setD({ ...d, reference: ev.target.value })} className="input" />}</Field>
      <Field label="Amount paid" required error={e.amount} hint={`Balance: ${peso(bal, true)}`}>{(p) => <input {...p} inputMode="decimal" value={d.amount} onChange={(ev) => setD({ ...d, amount: ev.target.value })} className="input num" />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Payment date" error={e.date}>{(p) => <input {...p} type="date" max={today()} value={d.date} onChange={(ev) => setD({ ...d, date: ev.target.value })} className="input" />}</Field>
        <Field label="Method">{(p) => <Picker {...p} value={d.method} onChange={(ev) => setD({ ...d, method: ev.target.value as PaymentMethod })} className="input">{PAYMENT_METHODS.map((x) => <option key={x}>{x}</option>)}</Picker>}</Field>
      </div>
      <Field label="Notes">{(p) => <input {...p} value={d.notes} onChange={(ev) => setD({ ...d, notes: ev.target.value })} className="input" />}</Field>
    </MiniForm>
  )
}

