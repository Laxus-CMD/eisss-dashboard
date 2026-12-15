import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { addDays, PAYMENT_METHODS, type Invoice, type Milestone, type MilestoneStatus, type PaymentMethod } from '../model'
import { today } from '../clock'
import { invoiceStatus, paidOn, peso, shortPeso, sum } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { day, Empty, Field, NewButton, Note, PageHead, Select, Sheet, Status, Tile, Tiles, Toolbar, useDeepLink } from '../ui'
import { axis, ChartTip, GRID, legendText } from './chartkit'
import { Receivables } from '../../components/dashboard/panels'
import Picker from '../../components/Picker'

// ---------- Project milestones ----------

export function Milestones() {
  const { db, can } = useSession()
  const active = db.projects.filter((p) => !p.archived)
  const billed = active.filter((p) => db.milestones.some((m) => m.projectId === p.id))
  const [projectId, setProjectId] = useState(billed.find((p) => p.status === 'In Progress')?.id ?? billed[0]?.id ?? active[0]?.id ?? '')
  const [ask, setAsk] = useState<null | { kind: 'milestone' } | { kind: 'invoice'; m: Milestone } | { kind: 'payment'; inv: Invoice; m: Milestone }>(null)
  useDeepLink({ open: (id) => (active.some((p) => p.id === id) ? setProjectId(id) : toast('That project no longer exists.')) })
  const list = db.milestones.filter((m) => m.projectId === projectId).sort((a, b) => a.due.localeCompare(b.due))
  const allInv = db.milestones.flatMap((m) => m.invoices)
  const outstanding = sum(allInv.filter((i) => i.stored !== 'Cancelled' && i.stored !== 'Draft'), (i) => i.amount - paidOn(i))
  const overdue = allInv.filter((i) => ['Unpaid', 'Partially Paid', 'Sent'].includes(invoiceStatus(i)) && i.due < today())
  const chart = list.map((m) => ({ name: m.name, Due: m.amountDue, Invoiced: sum(m.invoices.filter((i) => i.stored !== 'Cancelled'), (i) => i.amount), Paid: sum(m.invoices, paidOn) }))
  const edit = can('milestones.edit')
  return (
    <div>
      <PageHead title="Project Milestones" count={`${db.milestones.length} milestones · ${allInv.length} invoices`}>
        <NewButton onClick={() => setAsk({ kind: 'milestone' })} disabled={!can('milestones.create') || !projectId} why="Needs the milestones.create permission">New milestone</NewButton>
      </PageHead>
      <Tiles>
        <Tile label="Outstanding" value={shortPeso(outstanding)} />
        <Tile label="Overdue invoices" value={String(overdue.length)} tone={overdue.length ? 'late' : undefined} note={overdue.length ? shortPeso(sum(overdue, (i) => i.amount - paidOn(i))) : 'None'} />
      </Tiles>
      <Receivables />
      <Toolbar>
        <Select label="Project" value={projectId} onChange={(v) => setProjectId(v)} options={active.map((p) => ({ value: p.id, label: `${p.woNumber} · ${p.name}` }))} className="min-w-[260px] flex-1 sm:max-w-md" />
      </Toolbar>
      {list.length === 0 ? <Empty>No milestones for this project.</Empty> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section aria-label="Billing by milestone" className="surface">
            <h2 className="card-title">Billing by milestone</h2>
            <p className="text-xs text-mute">Due, invoiced and paid for each milestone</p>
            <div className="mt-2 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="name" {...axis} interval={0} tickFormatter={(s: string) => (s.length > 14 ? `${s.slice(0, 13)}…` : s)} />
                  <YAxis {...axis} width={56} tickFormatter={shortPeso} />
                  <Tooltip cursor={{ fill: 'rgb(var(--side))' }} content={({ active, payload, label }) => active && payload?.length ? <ChartTip title={String(label)} rows={payload.map((p) => [String(p.name), peso(Number(p.value)), String(p.color)])} /> : null} />
                  <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
                  <Bar dataKey="Due" fill="rgb(var(--silver))" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Bar dataKey="Invoiced" fill="rgb(var(--tl2))" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Bar dataKey="Paid" fill="rgb(var(--tl1))" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <div className="grid gap-3">
            {list.map((m) => {
              const inv = sum(m.invoices.filter((i) => i.stored !== 'Cancelled'), (i) => i.amount)
              const paid = sum(m.invoices, paidOn)
              return (
                <section key={m.id} aria-label={m.name} className="surface !p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h3 className="font-semibold">{m.name}</h3><p className="num text-xs text-mute">Due {day(m.due)} · {peso(m.amountDue)}</p></div>
                    <span className="flex items-center gap-2">
                      {edit ? <Picker aria-label={`Status of ${m.name}`} value={m.status} onChange={(e) => commit({ action: 'update', type: 'Milestone', refId: m.id, ref: m.name, old: { status: m.status }, new: { status: e.target.value } }, (d) => { d.milestones.find((x) => x.id === m.id)!.status = e.target.value as MilestoneStatus })} className="input !min-h-8 w-auto py-0 text-sm">{(['Pending', 'In Progress', 'Completed'] as MilestoneStatus[]).map((s) => <option key={s}>{s}</option>)}</Picker> : <Status s={m.status} />}
                    </span>
                  </div>
                  <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-side" role="img" aria-label={`Invoiced ${peso(inv)}, paid ${peso(paid)} of ${peso(m.amountDue)}`}>
                    <div className="h-full bg-[rgb(var(--tl1))]" style={{ width: `${Math.min(100, (paid / m.amountDue) * 100)}%` }} />
                    <div className="h-full bg-[rgb(var(--tl2))]" style={{ width: `${Math.max(0, Math.min(100, ((inv - paid) / m.amountDue) * 100))}%` }} />
                  </div>
                  <ul className="mt-3 grid gap-2">
                    {m.invoices.map((i) => {
                      const st = invoiceStatus(i)
                      return (
                        <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-box bg-paper px-3 py-2 text-sm">
                          <span className="num font-medium">{i.number}</span>
                          <span className="num text-mute">Issued {day(i.issued)} · due {day(i.due)}</span>
                          <span className="ml-auto num">{peso(i.amount)}</span>
                          <Status s={st} />
                          {st !== 'Paid' && st !== 'Cancelled' && st !== 'Draft' && edit && <button type="button" className="btn !min-h-8 !px-3 text-sm" onClick={() => setAsk({ kind: 'payment', inv: i, m })}>Log payment</button>}
                          {i.payments.length > 0 && <span className="w-full text-xs text-mute">Paid {peso(paidOn(i))} · balance {peso(Math.max(0, i.amount - paidOn(i)))} · {i.payments.map((p) => `${p.reference} on ${day(p.date)}`).join(', ')}</span>}
                        </li>
                      )
                    })}
                    {m.invoices.length === 0 && <li className="text-sm text-mute">No invoice yet.</li>}
                  </ul>
                  {edit && inv < m.amountDue && <button type="button" className="btn mt-3" onClick={() => setAsk({ kind: 'invoice', m })}><Plus size={15} aria-hidden />Issue invoice</button>}
                </section>
              )
            })}
          </div>
        </div>
      )}
      {ask?.kind === 'milestone' && <MilestoneForm projectId={projectId} onClose={() => setAsk(null)} />}
      {ask?.kind === 'invoice' && <InvoiceForm m={ask.m} onClose={() => setAsk(null)} />}
      {ask?.kind === 'payment' && <PaymentForm m={ask.m} inv={ask.inv} onClose={() => setAsk(null)} />}
    </div>
  )
}

function MiniForm({ title, onClose, onSave, children }: { title: string; onClose: () => void; onSave: () => void; children: ReactNode }) {
  return <Sheet open title={title} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={onSave}>Save</button></>}><div className="grid gap-4">{children}</div></Sheet>
}

function MilestoneForm({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const { db } = useSession()
  const [d, setD] = useState({ name: '', description: '', amount: '', due: addDays(today(), 30) })
  const [e, setE] = useState<Record<string, string>>({})
  return (
    <MiniForm title="New milestone" onClose={onClose} onSave={() => {
      const x: Record<string, string> = {}
      if (!d.name.trim()) x.name = 'Name is required.'
      if (!(Number(d.amount) > 0)) x.amount = 'Enter the amount due.'
      setE(x)
      if (Object.keys(x).length) return
      const id = uid('ms')
      commit({ action: 'create', type: 'Milestone', refId: id, ref: d.name, old: null, new: { name: d.name, amount_due: Number(d.amount) } }, (db2) => { db2.milestones.push({ id, projectId, name: d.name.trim(), description: d.description, amountDue: Number(d.amount), due: d.due, status: 'Pending', invoices: [] }) })
      toast('Milestone added')
      onClose()
    }}>
      <p className="text-mute">{nameOf.project(db, projectId)}</p>
      <Field label="Name" required error={e.name}>{(p) => <input {...p} value={d.name} onChange={(ev) => setD({ ...d, name: ev.target.value })} className="input" />}</Field>
      <Field label="Description">{(p) => <textarea {...p} rows={2} value={d.description} onChange={(ev) => setD({ ...d, description: ev.target.value })} className="input py-2" />}</Field>
      <Field label="Amount due" required error={e.amount}>{(p) => <input {...p} inputMode="decimal" value={d.amount} onChange={(ev) => setD({ ...d, amount: ev.target.value })} className="input num" />}</Field>
      <Field label="Due date">{(p) => <input {...p} type="date" value={d.due} onChange={(ev) => setD({ ...d, due: ev.target.value })} className="input" />}</Field>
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

