import { Plus, Receipt, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { addDays, PAYMENT_METHODS, type Invoice, type LiqLine, type LiqStatus, type Liquidation, type Milestone, type MilestoneStatus, type PaymentMethod } from '../model'
import { today } from '../clock'
import { invoiceStatus, liquidationTotals, nextNumber, submitAllowed, SUBMIT_WHY, paidOn, peso, shortPeso, signers, sum } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, day, Dl, Empty, Field, History, MoneyInput, NewButton, Note, PageHead, SearchBox, Section, Select, Sheet, Status, Table, Tile, Tiles, Toolbar, type Col, useDeepLink } from '../ui'
import { axis, ChartTip, GRID, legendText } from './chartkit'
import { Receivables } from '../../components/dashboard/panels'
import { IconBtn } from './Projects'
import Picker from '../../components/Picker'

// ---------- Cash advances and liquidations ----------

const LIQ_MOVES: Record<string, { label: string; from: LiqStatus[]; to: LiqStatus; perm: string; done: string }> = {
  submit: { label: 'Submit', from: ['Draft'], to: 'Submitted', perm: 'liquidation.create', done: 'Submitted' },
  check: { label: 'Mark checked', from: ['Submitted'], to: 'Checked', perm: 'review.financial', done: 'Checked' },
  approve: { label: 'Approve', from: ['Checked'], to: 'Approved', perm: 'approve.expense', done: 'Approved' },
  reject: { label: 'Reject', from: ['Submitted', 'Checked'], to: 'Rejected', perm: 'review.financial', done: 'Rejected' },
}

export function CashAdvances() {
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [create, setCreate] = useState(false)
  const needle = q.trim().toLowerCase()
  const rows = db.liqs.filter((l) => !needle || `${l.number} ${nameOf.user(db, l.liquidatedFor)} ${nameOf.project(db, l.projectId)}`.toLowerCase().includes(needle))
  const totals = db.liqs.map((l) => ({ l, t: liquidationTotals(l) }))
  const cols: Col<Liquidation>[] = [
    { key: 'no', label: 'Liquidation', render: (l) => <span className="num">{l.number}</span>, sort: (l) => l.number },
    { key: 'for', label: 'Liquidated for', render: (l) => nameOf.user(db, l.liquidatedFor), sort: (l) => nameOf.user(db, l.liquidatedFor) },
    { key: 'project', label: 'Project', render: (l) => <span className="block min-w-[150px]">{nameOf.project(db, l.projectId)}<span className="num block text-xs text-mute">{nameOf.wo(db, l.projectId)}</span></span>, hideBelow: 'md' },
    { key: 'adv', label: 'Advance', align: 'right', render: (l) => peso(l.advance, true), sort: (l) => l.advance },
    { key: 'spent', label: 'Receipts', align: 'right', render: (l) => peso(liquidationTotals(l).gross, true), sort: (l) => liquidationTotals(l).gross },
    { key: 'bal', label: 'Return or reimburse', align: 'right', render: (l) => { const t = liquidationTotals(l); return t.reimburse ? <span className="text-late">Reimburse {peso(t.reimburse, true)}</span> : <span>Return {peso(t.balance, true)}</span> }, hideBelow: 'lg' },
    { key: 'status', label: 'Status', render: (l) => <Status s={l.status} />, sort: (l) => l.status },
  ]
  return (
    <div>
      <PageHead title="Cash Advances and Liquidations" count={`${db.liqs.length} liquidations`}>
        <NewButton onClick={() => setCreate(true)} disabled={!can('liquidation.create')} why="Needs the liquidation.create permission">New liquidation</NewButton>
      </PageHead>
      <Tiles>
        <Tile label="To return" value={peso(sum(totals, (x) => x.t.balance))} />
        <Tile label="To reimburse" value={peso(sum(totals, (x) => x.t.reimburse))} tone={totals.some((x) => x.t.reimburse) ? 'late' : undefined} />
      </Tiles>
      <Toolbar><SearchBox value={q} onChange={setQ} label="Search liquidations" /></Toolbar>
      <Table label="Liquidations" rows={rows} cols={cols} rowKey={(l) => l.id} onOpen={(l) => setOpen(l.id)} />
      {open && <LiqSheet id={open} onClose={() => setOpen(null)} />}
      {create && <LiqForm onClose={() => setCreate(false)} />}
    </div>
  )
}

function LiqSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, user, can } = useSession()
  const [reject, setReject] = useState(false)
  const l = db.liqs.find((x) => x.id === id)
  if (!l) return null
  const t = liquidationTotals(l)
  const s = signers(l.history)
  const run = (a: string, reason = '') => {
    const mv = LIQ_MOVES[a]!
    commit({ action: a, type: 'Liquidation', refId: l.id, ref: l.number, old: { status: l.status }, new: { status: mv.to, ...(reason ? { rejected_reason: reason } : {}) } }, (d) => {
      const x = d.liqs.find((k) => k.id === l.id)!
      x.status = mv.to
      x.rejectReason = reason
      x.history.push({ action: mv.done, by: user.id, at: today(), ...(reason ? { remarks: reason } : {}) })
    })
    toast(`${l.number} ${mv.done.toLowerCase()}`)
  }
  const moves = Object.entries(LIQ_MOVES).filter(([, m]) => m.from.includes(l.status)).map(([a, m]) => {
    let why = can(m.perm) ? '' : `Needs the ${m.perm} permission`
    if (!why && a === 'submit' && !submitAllowed(l.history, user.id, can)) why = SUBMIT_WHY
    if (!why && db.settings.sod && a === 'check' && (s.preparer === user.id || s.submitter === user.id)) why = 'You prepared this. Someone else must check it.'
    if (!why && db.settings.sod && a === 'approve' && (s.endorser === user.id || s.preparer === user.id || s.submitter === user.id)) why = 'You prepared or checked this. Someone else must approve it.'
    return { a, m, why }
  })
  return (
    <Sheet open wide title={l.number} sub={<><Status s={l.status} /> · {nameOf.project(db, l.projectId)}</>} onClose={onClose}
      footer={<>{moves.map(({ a, m, why }) => <button key={a} type="button" title={why} disabled={!!why} onClick={() => (a === 'reject' ? setReject(true) : run(a))} className={a === 'reject' ? 'btn-danger' : 'btn-main'}>{m.label}</button>)}</>}>
      <div className="grid gap-4">
        {moves.some((x) => x.why) && <Note tone="info">{moves.filter((x) => x.why).map((x) => `${x.m.label}: ${x.why}`).join(' ')}</Note>}
        {l.rejectReason && <Note tone="late">Rejected: {l.rejectReason}</Note>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile label="Advance" value={peso(l.advance, true)} />
          <Tile label="Receipts" value={peso(t.gross, true)} />
          <Tile label="Input tax" value={peso(t.inputTax, true)} />
          <Tile label={t.reimburse ? 'Reimbursement due' : 'Balance to return'} value={peso(t.reimburse || t.balance, true)} tone={t.reimburse ? 'late' : undefined} />
        </div>
        <Section title={`Receipts (${l.lines.length})`}>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-line"><th className="th !px-2">Date</th><th className="th !px-2">Payee</th><th className="th !px-2">OR / SI</th><th className="th !px-2">Particulars</th><th className="th !px-2">VAT</th><th className="th !px-2">Account</th><th className="th !px-2 text-right">EWT</th><th className="th !px-2 text-right">Gross</th></tr></thead>
              <tbody>{l.lines.map((x) => <tr key={x.id} className="border-b border-line last:border-0"><td className="td num !px-2">{day(x.date)}</td><td className="td !px-2">{x.payee}<span className="num block text-xs text-mute">TIN {x.tin || '—'}</span></td><td className="td num !px-2">{x.receipt}</td><td className="td !px-2">{x.particulars}</td><td className="td !px-2">{x.vatable ? 'VAT' : 'Non-VAT'}</td><td className="td !px-2 text-xs">{nameOf.account(db, x.accountId)}<span className="block text-mute">{nameOf.cc(db, x.costCenterId)}</span></td><td className="td num !px-2 text-right">{x.ewtRate ? `${x.ewtRate * 100}%` : '—'}</td><td className="td num !px-2 text-right">{peso(x.gross, true)}</td></tr>)}</tbody>
              <tfoot><tr><td colSpan={6} className="td !px-2 text-right text-mute">EWT withheld</td><td colSpan={2} className="td num !px-2 text-right">{peso(t.ewt, true)}</td></tr></tfoot>
            </table>
          </div>
        </Section>
        <Section title="Sign-offs"><Dl cols={3} rows={[['Liquidated by', nameOf.user(db, l.liquidatedFor)], ['Checked by', s.endorser ? nameOf.user(db, s.endorser) : '—'], ['Approved by', nameOf.user(db, [...l.history].reverse().find((h) => h.action === 'Approved')?.by ?? '')]]} /></Section>
        <Section title="History"><History steps={l.history} name={(u) => nameOf.user(db, u)} /></Section>
      </div>
      <Ask open={reject} title={`Reject ${l.number}?`} confirm="Reject" danger needText textLabel="Reason" minLength={5} onClose={() => setReject(false)} onConfirm={(r) => { run('reject', r); setReject(false) }} />
    </Sheet>
  )
}

function LiqForm({ onClose }: { onClose: () => void }) {
  const { db, user } = useSession()
  const [projectId, setProjectId] = useState('')
  const [advance, setAdvance] = useState('')
  const [lines, setLines] = useState<LiqLine[]>([])
  const [e, setE] = useState<Record<string, string>>({})
  const project = db.projects.find((p) => p.id === projectId)
  const draft: Liquidation = { id: '', number: '', projectId, liquidatedFor: user.id, advance: Number(advance) || 0, lines, status: 'Draft', createdBy: user.id, history: [], rejectReason: '' }
  const t = liquidationTotals(draft)
  const up = (i: number, c: Partial<LiqLine>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...c } : l)))
  const save = (submit: boolean) => {
    const x: Record<string, string> = {}
    if (!projectId) x.project = 'Project is required.'
    if (!(Number(advance) > 0)) x.advance = 'Enter the cash advance amount.'
    if (!lines.length) x.lines = 'Add at least one receipt.'
    else if (lines.some((l) => !l.payee.trim() || !(l.gross > 0) || !l.date)) x.lines = 'Every receipt needs a date, a payee and an amount.'
    setE(x)
    if (Object.keys(x).length) return
    const id = uid('liq')
    const series = nextNumber(db, `LIQ-${today().slice(0, 4)}`, db.liqs.map((k) => k.number))
    const number = series.number
    commit({ action: 'create', type: 'Liquidation', refId: id, ref: number, old: null, new: { status: submit ? 'Submitted' : 'Draft', total_gross: t.gross } }, (d) => {
      d.seq[series.key] = series.n
      d.liqs.unshift({ ...draft, id, number, status: submit ? 'Submitted' : 'Draft', history: [{ action: 'Created', by: user.id, at: today() }, ...(submit ? [{ action: 'Submitted', by: user.id, at: today() }] : [])] })
    })
    toast(`${number} ${submit ? 'submitted' : 'saved'}`)
    onClose()
  }
  return (
    <Sheet open wide title="New liquidation" onClose={onClose} footer={<><span className="num mr-auto font-semibold">{t.reimburse ? `Reimburse ${peso(t.reimburse, true)}` : `Return ${peso(t.balance, true)}`}</span><button type="button" className="btn" onClick={() => save(false)}>Save draft</button><button type="button" className="btn-main" onClick={() => save(true)}>Submit</button></>}>
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project" required error={e.project}>{(p) => <Picker {...p} value={projectId} onChange={(ev) => setProjectId(ev.target.value)} className="input"><option value="">Select…</option>{db.projects.filter((x) => !x.archived && x.status !== 'Completed').map((x) => <option key={x.id} value={x.id}>{x.woNumber} · {x.name}</option>)}</Picker>}</Field>
          <Field label="Cash advance received" required error={e.advance}>{(p) => <input {...p} inputMode="decimal" value={advance} onChange={(ev) => setAdvance(ev.target.value)} className="input num" />}</Field>
        </div>
        {lines.map((l, i) => (
          <section key={l.id} aria-label={`Receipt ${i + 1}`} className="rounded-box border border-line bg-card p-3">
            <div className="mb-2 flex items-center justify-between"><h3 className="inline-flex items-center gap-2 font-semibold"><Receipt size={15} aria-hidden />Receipt {i + 1}</h3><IconBtn label={`Remove receipt ${i + 1}`} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 size={14} /></IconBtn></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Date">{(p) => <input {...p} type="date" max={today()} value={l.date} onChange={(ev) => up(i, { date: ev.target.value })} className="input" />}</Field>
              <Field label="Payee">{(p) => <input {...p} value={l.payee} onChange={(ev) => up(i, { payee: ev.target.value })} className="input" />}</Field>
              <Field label="TIN">{(p) => <input {...p} value={l.tin} onChange={(ev) => up(i, { tin: ev.target.value })} className="input num" />}</Field>
              <Field label="OR / SI #">{(p) => <input {...p} value={l.receipt} onChange={(ev) => up(i, { receipt: ev.target.value })} className="input" />}</Field>
              <Field label="Particulars" className="sm:col-span-2">{(p) => <input {...p} value={l.particulars} onChange={(ev) => up(i, { particulars: ev.target.value })} className="input" />}</Field>
              <Field label="Budget line">{(p) => <Picker {...p} value={`${l.accountId}|${l.costCenterId}`} onChange={(ev) => { const [a, c] = ev.target.value.split('|'); up(i, { accountId: a!, costCenterId: c! }) }} className="input"><option value="|">Select…</option>{project?.budgets.map((b) => <option key={b.id} value={`${b.accountId}|${b.costCenterId}`}>{nameOf.account(db, b.accountId)} · {nameOf.cc(db, b.costCenterId)}</option>)}</Picker>}</Field>
              <Field label="Gross amount">{(p) => <MoneyInput {...p} value={l.gross} onChange={(n) => up(i, { gross: n })} />}</Field>
              <Field label="EWT rate">{(p) => <Picker {...p} value={l.ewtRate} onChange={(ev) => up(i, { ewtRate: Number(ev.target.value) })} className="input">{[0, 0.01, 0.02].map((r) => <option key={r} value={r}>{r * 100}%</option>)}</Picker>}</Field>
              <label className="inline-flex min-h-9 items-center gap-2 self-end text-sm"><input type="checkbox" checked={l.vatable} onChange={(ev) => up(i, { vatable: ev.target.checked })} className="size-4 accent-[rgb(var(--ink))]" />VAT receipt</label>
            </div>
          </section>
        ))}
        {e.lines && <Note tone="late">{e.lines}</Note>}
        <button type="button" className="btn w-fit" disabled={!project} onClick={() => setLines([...lines, { id: uid('ll'), date: today(), payee: '', tin: '', receipt: '', vatable: true, gross: 0, ewtRate: 0, particulars: '', costCenterId: project?.budgets[0]?.costCenterId ?? '', accountId: project?.budgets[0]?.accountId ?? '' }])}><Plus size={15} aria-hidden />Add receipt</button>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile label="Receipts" value={peso(t.gross, true)} /><Tile label="Input tax" value={peso(t.inputTax, true)} /><Tile label="EWT" value={peso(t.ewt, true)} /><Tile label={t.reimburse ? 'Reimburse' : 'Return'} value={peso(t.reimburse || t.balance, true)} />
        </div>
      </div>
    </Sheet>
  )
}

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

