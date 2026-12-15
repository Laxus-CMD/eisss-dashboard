import { AlertTriangle, Check, Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { addDays, PAYMENT_METHODS, type CostEntry, type CostLine, type PaymentMethod } from '../model'
import { today } from '../clock'
import { actualsByLine, downloadCsv, entryGross, nextNumber, peso, shortPeso, sum } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, CsvButton, day, Dl, Empty, Field, NewButton, Note, PageHead, SearchBox, Section, Select, Sheet, Status, Table, Tabs, Tile, Toolbar, type Col, useDeepLink } from '../ui'
import { IconBtn } from './Projects'
import { axis, ChartTip, GRID } from './chartkit'
import Picker from '../../components/Picker'

const MIN_NOTE = 20

function budgetLabel(db: ReturnType<typeof useSession>['db'], budgetId: string) {
  for (const p of db.projects) {
    const b = p.budgets.find((x) => x.id === budgetId)
    if (b) return `${nameOf.category(db, b.categoryId)} · ${nameOf.cc(db, b.costCenterId)} · ${b.capop}`
  }
  return '—'
}

export function CostEntries() {
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | CostEntry['status']>('')
  const [open, setOpen] = useState<CostEntry | null>(null)
  const [create, setCreate] = useState(false)
  useDeepLink({ new: () => can('manage.expenses') && setCreate(true), open: (id) => setOpen(db.entries.find((e) => e.id === id) ?? null) })
  const needle = q.trim().toLowerCase()
  const rows = db.entries.filter((e) => (!status || e.status === status) && (!needle || `${e.number} ${nameOf.wo(db, e.projectId)} ${nameOf.project(db, e.projectId)} ${e.lines.map((l) => `${l.payee} ${l.reference}`).join(' ')}`.toLowerCase().includes(needle)))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.number.localeCompare(a.number))
  const approved = db.entries.filter((e) => e.status === 'Approved')
  const monthly = useMemo(() => {
    const m = new Map<string, number>()
    for (let k = 5; k >= 0; k--) { const d = new Date(Date.parse(today())); d.setUTCMonth(d.getUTCMonth() - k, 1); m.set(d.toISOString().slice(0, 7), 0) }
    for (const e of approved) { const k = e.submittedAt.slice(0, 7); if (m.has(k)) m.set(k, m.get(k)! + entryGross(e)) }
    return [...m].map(([k, v]) => ({ k, label: new Date(`${k}-01T00:00:00Z`).toLocaleDateString('en-PH', { month: 'short', timeZone: 'UTC' }), v }))
  }, [approved])
  const methods = PAYMENT_METHODS.map((m) => ({ m, n: sum(approved.flatMap((e) => e.lines).filter((l) => l.method === m), (l) => l.gross) }))
  const methodMax = Math.max(...methods.map((x) => x.n), 1)

  const cols: Col<CostEntry>[] = [
    { key: 'no', label: 'Entry', render: (e) => <span className="num whitespace-nowrap">{e.number}</span>, sort: (e) => e.number },
    { key: 'date', label: 'Submitted', render: (e) => <span className="num whitespace-nowrap">{day(e.submittedAt)}</span>, sort: (e) => e.submittedAt },
    { key: 'project', label: 'Project', render: (e) => <span className="block min-w-[160px]"><span className="num text-xs text-mute">{nameOf.wo(db, e.projectId)}</span><span className="block">{nameOf.project(db, e.projectId)}</span></span>, sort: (e) => nameOf.project(db, e.projectId) },
    { key: 'line', label: 'Budget line', render: (e) => <span className="text-sm">{budgetLabel(db, e.budgetId)}</span>, hideBelow: 'lg' },
    { key: 'by', label: 'Submitted by', render: (e) => nameOf.user(db, e.submittedBy), hideBelow: 'md' },
    { key: 'lines', label: 'Lines', align: 'right', render: (e) => e.lines.length, hideBelow: 'md' },
    { key: 'gross', label: 'Gross', align: 'right', render: (e) => peso(entryGross(e), true), sort: entryGross },
    { key: 'status', label: 'Status', render: (e) => <span className="inline-flex items-center gap-1"><Status s={e.status} />{e.overBudgetNote && <AlertTriangle size={13} className="text-soon" aria-label="Over budget" />}</span>, sort: (e) => e.status },
  ]
  return (
    <div>
      <PageHead title="Cost Entries" count={`${db.entries.length} entries · ${sum(db.entries, (e) => e.lines.length).toLocaleString()} lines`}>
        <CsvButton onClick={() => downloadCsv('cost-entries.csv', ['Entry', 'Submitted', 'WO#', 'Project', 'Budget line', 'Submitted by', 'Gross', 'Status'], rows.map((e) => [e.number, e.submittedAt, nameOf.wo(db, e.projectId), nameOf.project(db, e.projectId), budgetLabel(db, e.budgetId), nameOf.user(db, e.submittedBy), entryGross(e), e.status]))} />
        <NewButton onClick={() => setCreate(true)} disabled={!can('manage.expenses')} why="Needs the manage.expenses permission">New cost entry</NewButton>
      </PageHead>
      <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-label="Approved spend by month" className="surface">
          <h2 className="card-title">Approved spend by month</h2>
          <p className="text-xs text-mute">By the date each entry was submitted</p>
          <div className="mt-2 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" {...axis} />
                <YAxis {...axis} width={56} tickFormatter={shortPeso} />
                <Tooltip cursor={{ fill: 'rgb(var(--side))' }} content={({ active, payload }) => active && payload?.[0] ? <ChartTip title={String(payload[0].payload.label)} rows={[['Approved', peso(Number(payload[0].value))]]} /> : null} />
                <Bar dataKey="v" fill="rgb(var(--ink))" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section aria-label="Payment method" className="surface">
          <h2 className="card-title">How it was paid</h2>
          <p className="mb-3 text-xs text-mute">Approved line amounts</p>
          <ul className="grid gap-3">
            {methods.map(({ m, n }) => (
              <li key={m}>
                <div className="flex justify-between text-sm"><span>{m}</span><span className="num font-medium">{shortPeso(n)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-side"><div className="h-full rounded-full bg-ink" style={{ width: `${(n / methodMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search entries, payees, references" />
        <Select label="Status" value={status} onChange={setStatus} options={['Pending', 'Approved', 'Cancelled']} all="All statuses" />
      </Toolbar>
      <Table label="Cost entries" rows={rows} cols={cols} rowKey={(e) => e.id} onOpen={setOpen} />
      {open && <EntrySheet entry={db.entries.find((e) => e.id === open.id) ?? open} onClose={() => setOpen(null)} />}
      {create && <NewEntry onClose={() => setCreate(false)} />}
    </div>
  )
}

function EntrySheet({ entry: e, onClose, actions }: { entry: CostEntry; onClose: () => void; actions?: ReactNode }) {
  const { db } = useSession()
  return (
    <Sheet open wide title={e.number} sub={<><span className="num">{nameOf.wo(db, e.projectId)}</span> · {nameOf.project(db, e.projectId)}</>} onClose={onClose} footer={actions}>
      <div className="grid gap-4">
        <Section title="Entry"><Dl cols={3} rows={[['Status', <Status s={e.status} />], ['Budget line', budgetLabel(db, e.budgetId)], ['Gross total', <span className="num font-semibold">{peso(entryGross(e), true)}</span>], ['Submitted by', nameOf.user(db, e.submittedBy)], ['Submitted', day(e.submittedAt)], [e.status === 'Cancelled' ? 'Cancelled by' : 'Approved by', e.approvedBy ? `${nameOf.user(db, e.approvedBy)} · ${day(e.decidedAt)}` : '—']]} /></Section>
        {e.overBudgetNote && <Note>Over-budget explanation: {e.overBudgetNote}</Note>}
        {e.cancelReason && <Note tone="late">Cancel reason: {e.cancelReason}</Note>}
        <Section title={`Lines (${e.lines.length})`}>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-line"><th className="th !px-2">Date</th><th className="th !px-2">Reference</th><th className="th !px-2">Payee</th><th className="th !px-2">Particulars</th><th className="th !px-2">Method</th><th className="th !px-2 text-right">Net</th><th className="th !px-2 text-right">Tax</th><th className="th !px-2 text-right">Gross</th></tr></thead>
              <tbody>{e.lines.map((l) => <tr key={l.id} className="border-b border-line last:border-0"><td className="td num !px-2">{day(l.date)}</td><td className="td num !px-2">{l.reference}</td><td className="td !px-2">{l.payee}</td><td className="td !px-2">{l.particulars}</td><td className="td !px-2">{l.method}</td><td className="td num !px-2 text-right">{peso(l.net, true)}</td><td className="td num !px-2 text-right">{peso(l.tax, true)}</td><td className="td num !px-2 text-right font-medium">{peso(l.gross, true)}</td></tr>)}</tbody>
            </table>
          </div>
        </Section>
      </div>
    </Sheet>
  )
}

const emptyLine = (): CostLine => ({ id: uid('cl'), date: today(), reference: '', vendorId: '', payee: '', particulars: '', gross: 0, net: 0, tax: 0, method: 'Cash' })

function NewEntry({ onClose }: { onClose: () => void }) {
  const { db, user } = useSession()
  const [projectId, setProjectId] = useState('')
  const [budgetId, setBudgetId] = useState('')
  const [lines, setLines] = useState<(CostLine & { grossText: string; vat: boolean })[]>([{ ...emptyLine(), grossText: '', vat: true }])
  const [note, setNote] = useState('')
  const [e, setE] = useState<Record<string, string>>({})
  const actuals = useMemo(() => actualsByLine(db), [db])
  const project = db.projects.find((p) => p.id === projectId)
  const budget = project?.budgets.find((b) => b.id === budgetId)
  // Pending entries already hold part of the line.
  const pending = sum(db.entries.filter((x) => x.status === 'Pending' && x.budgetId === budgetId), entryGross)
  const remaining = budget ? budget.amount - (actuals.get(budget.id) ?? 0) - pending : 0
  const total = sum(lines, (l) => Number(l.grossText) || 0)
  const over = !!budget && total > remaining
  const eligible = db.projects.filter((p) => !p.archived && p.status !== 'Completed')
  const setLine = (i: number, change: Partial<(typeof lines)[number]>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...change } : l)))

  const save = () => {
    const x: Record<string, string> = {}
    if (!projectId) x.project = 'Pick a project.'
    if (!budgetId) x.budget = 'Pick the budget line this cost posts against.'
    lines.forEach((l, i) => {
      if (!l.date) x[`l${i}.date`] = 'Date is required.'
      else if (l.date < '2000-01-01' || l.date > addDays(today(), 365)) x[`l${i}.date`] = 'Date must be after 2000 and within a year from today.'
      if (!l.payee.trim()) x[`l${i}.payee`] = 'Payee is required.'
      if (!l.particulars.trim()) x[`l${i}.particulars`] = 'Particulars are required.'
      const g = Number(l.grossText)
      if (l.grossText.trim() === '' || isNaN(g)) x[`l${i}.gross`] = 'Enter a valid amount.'
      else if (g <= 0) x[`l${i}.gross`] = 'Amount must be more than zero.'
    })
    if (over && note.trim().length < MIN_NOTE) x.note = `Explain the overrun in at least ${MIN_NOTE} characters.`
    setE(x)
    if (Object.keys(x).length) return
    const id = uid('ce')
    const series = nextNumber(db, 'CE', db.entries.map((k) => k.number))
    const number = series.number
    const final: CostLine[] = lines.map(({ grossText, vat, ...l }) => { const g = Number(grossText); const net = vat ? Math.round((g / 1.12) * 100) / 100 : g; return { ...l, gross: g, net, tax: Math.round((g - net) * 100) / 100 } })
    commit({ action: 'create', type: 'Cost entry', refId: id, ref: number, old: null, new: { project: project!.woNumber, gross: total, approval_status: 'Pending', ...(over ? { explanation_over_budget: note.trim() } : {}) } }, (d) => {
      d.seq[series.key] = series.n
      d.entries.unshift({ id, number, projectId, budgetId, lines: final, status: 'Pending', submittedBy: user.id, submittedAt: today(), approvedBy: '', decidedAt: '', overBudgetNote: over ? note.trim() : '', cancelReason: '' })
    })
    toast(`${number} sent for approval`)
    onClose()
  }

  return (
    <Sheet open wide title="New cost entry" sub="A batch of receipts against one budget line" onClose={onClose} footer={<><span className="num mr-auto font-semibold">Batch total {peso(total, true)}</span><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Submit for approval</button></>}>
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project" required error={e.project} hint="Completed projects take no new costs.">
            {(p) => <Picker {...p} value={projectId} onChange={(ev) => { setProjectId(ev.target.value); setBudgetId('') }} className="input"><option value="">Select…</option>{eligible.map((x) => <option key={x.id} value={x.id}>{x.woNumber} · {x.name}</option>)}</Picker>}
          </Field>
          <Field label="Budget line" required error={e.budget}>
            {(p) => <Picker {...p} disabled={!project} value={budgetId} onChange={(ev) => setBudgetId(ev.target.value)} className="input"><option value="">{project ? 'Select…' : 'Pick a project first'}</option>{project?.budgets.map((b) => <option key={b.id} value={b.id}>{budgetLabel(db, b.id)} · {peso(b.amount)}</option>)}</Picker>}
          </Field>
        </div>
        {budget && (
          <div className="grid grid-cols-3 gap-3">
            <Tile label="Line budget" value={peso(budget.amount)} />
            <Tile label="Approved and pending" value={peso((actuals.get(budget.id) ?? 0) + pending)} />
            <Tile label="Remaining" value={peso(remaining)} tone={remaining < 0 ? 'late' : undefined} />
          </div>
        )}
        {lines.map((l, i) => (
          <section key={l.id} aria-label={`Line ${i + 1}`} className="rounded-box border border-line bg-card p-3">
            <div className="mb-2 flex items-center justify-between"><h3 className="font-semibold">Line {i + 1}</h3>{lines.length > 1 && <IconBtn label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 size={14} /></IconBtn>}</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Transaction date" required error={e[`l${i}.date`]}>{(p) => <input {...p} type="date" value={l.date} onChange={(ev) => setLine(i, { date: ev.target.value })} className="input" />}</Field>
              <Field label="Reference (OR / SI)">{(p) => <input {...p} value={l.reference} onChange={(ev) => setLine(i, { reference: ev.target.value })} className="input" />}</Field>
              <Field label="Vendor">{(p) => <Picker {...p} value={l.vendorId} onChange={(ev) => { const v = db.vendors.find((x) => x.id === ev.target.value); setLine(i, { vendorId: ev.target.value, payee: v?.name ?? l.payee, vat: v ? v.vatRegistered : l.vat }) }} className="input"><option value="">Other payee</option>{db.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Picker>}</Field>
              <Field label="Payee" required error={e[`l${i}.payee`]}>{(p) => <input {...p} value={l.payee} onChange={(ev) => setLine(i, { payee: ev.target.value })} className="input" />}</Field>
              <Field label="Particulars" required error={e[`l${i}.particulars`]} className="sm:col-span-2">{(p) => <input {...p} value={l.particulars} onChange={(ev) => setLine(i, { particulars: ev.target.value })} className="input" />}</Field>
              <Field label="Gross amount" required error={e[`l${i}.gross`]}>{(p) => <input {...p} inputMode="decimal" value={l.grossText} onChange={(ev) => setLine(i, { grossText: ev.target.value })} className="input num" placeholder="0.00" />}</Field>
              <Field label="Payment method">{(p) => <Picker {...p} value={l.method} onChange={(ev) => setLine(i, { method: ev.target.value as PaymentMethod })} className="input">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</Picker>}</Field>
            </div>
            <label className="mt-2 inline-flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={l.vat} onChange={(ev) => setLine(i, { vat: ev.target.checked })} className="size-4 accent-[rgb(var(--ink))]" />VAT inclusive (12%)</label>
          </section>
        ))}
        <button type="button" className="btn w-fit" onClick={() => setLines([...lines, { ...emptyLine(), grossText: '', vat: true }])}><Plus size={15} aria-hidden />Add line</button>
        {over && (
          <Field label="Over-Budget Explanation" required error={e.note} hint={`The batch total (${peso(total, true)}) exceeds the remaining budget balance. Please provide a justification of at least ${MIN_NOTE} characters.`}>
            {(p) => <textarea {...p} rows={3} value={note} onChange={(ev) => setNote(ev.target.value)} className="input py-2" />}
          </Field>
        )}
      </div>
    </Sheet>
  )
}

// ---------- For Approval: Cost Entries ----------

export function ApproveCosts() {
  const { db, user, can } = useSession()
  const [tab, setTab] = useState<'pending' | 'done'>('pending')
  const [open, setOpen] = useState<CostEntry | null>(null)
  const openEntry = open ? db.entries.find((e) => e.id === open.id) : undefined
  const [cancel, setCancel] = useState<CostEntry | null>(null)
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const hit = (e: CostEntry) => !needle || `${e.number} ${nameOf.wo(db, e.projectId)} ${nameOf.project(db, e.projectId)} ${nameOf.user(db, e.submittedBy)}`.toLowerCase().includes(needle)
  const pending = db.entries.filter((e) => e.status === 'Pending' && hit(e)).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
  const decided = db.entries.filter((e) => e.status !== 'Pending' && e.decidedAt && hit(e)).sort((a, b) => b.decidedAt.localeCompare(a.decidedAt)).slice(0, 40)
  const sameHands = db.entries.filter((e) => e.status !== 'Pending' && e.approvedBy && e.approvedBy === e.submittedBy)
  const blocked = (e: CostEntry) => !can('approve.expense') ? 'Needs the approve.expense permission' : db.settings.sod && e.submittedBy === user.id ? 'You submitted this entry. Someone else must approve it.' : ''
  const decide = (e: CostEntry, status: 'Approved' | 'Cancelled', reason = '') => {
    commit({ action: status === 'Approved' ? 'approve' : 'cancel', type: 'Cost entry', refId: e.id, ref: e.number, old: { approval_status: 'Pending' }, new: { approval_status: status, ...(reason ? { cancellation_reason: reason } : {}) } }, (d) => {
      const x = d.entries.find((k) => k.id === e.id)!
      x.status = status
      x.approvedBy = user.id
      x.decidedAt = today()
      x.cancelReason = reason
    })
    toast(`${e.number} ${status.toLowerCase()}`)
    setOpen(null)
  }
  const actions = (e: CostEntry) => {
    const why = blocked(e)
    return (
      <span className="flex flex-wrap items-center justify-end gap-2">
        {why && <span className="text-sm text-mute">{why}</span>}
        <button type="button" className="btn-danger" disabled={!!why} onClick={() => setCancel(e)}><X size={15} aria-hidden />Cancel entry</button>
        <button type="button" className="btn-main" disabled={!!why} onClick={() => decide(e, 'Approved')}><Check size={15} aria-hidden />Approve</button>
      </span>
    )
  }
  const cols: Col<CostEntry>[] = [
    { key: 'no', label: 'Entry', render: (e) => <span className="num">{e.number}</span>, sort: (e) => e.number },
    { key: 'project', label: 'Project', render: (e) => <span className="block min-w-[160px]">{nameOf.project(db, e.projectId)}<span className="num block text-xs text-mute">{nameOf.wo(db, e.projectId)}</span></span> },
    { key: 'by', label: 'Submitted by', render: (e) => <span>{nameOf.user(db, e.submittedBy)}<span className="block text-xs text-mute">{day(e.submittedAt)}</span></span>, sort: (e) => e.submittedAt },
    { key: 'gross', label: 'Gross', align: 'right', render: (e) => peso(entryGross(e), true), sort: entryGross },
    { key: 'flag', label: 'Flags', render: (e) => e.overBudgetNote ? <Status s="Over Budget" /> : <span className="text-mute">—</span> },
    ...(tab === 'done' ? [{ key: 'res', label: 'Decision', render: (e: CostEntry) => <span><Status s={e.status} /><span className="block text-xs text-mute">{nameOf.user(db, e.approvedBy)}</span></span> }] : []),
  ]
  return (
    <div>
      <PageHead title="For Approval: Cost Entries" count={`${pending.length} waiting · ${peso(sum(pending, entryGross))}`} />
      {db.settings.sod && sameHands.length > 0 && can('review.financial') && <div className="mb-3"><Note tone="late">{sameHands.length} past entries were approved by the person who submitted them. Segregation of duties now blocks this.</Note></div>}
      {!can('approve.expense') && <div className="mb-3"><Note tone="info">You can see the queue but cannot approve. Switch "Viewing as" to an approver to try it.</Note></div>}
      <Toolbar><SearchBox value={q} onChange={setQ} label="Search entries, projects, people" /></Toolbar>
      <Tabs label="Queue" value={tab} onChange={setTab} items={[{ id: 'pending', label: 'Waiting', count: pending.length }, { id: 'done', label: 'Recently decided', count: decided.length }]} />
      {tab === 'pending' && pending.length === 0 ? <Empty>Nothing waiting for approval.</Empty> : (
        <Table label="Cost entries for approval" rows={tab === 'pending' ? pending : decided} cols={cols} rowKey={(e) => e.id} onOpen={setOpen} />
      )}
      {openEntry && <EntrySheet entry={openEntry} onClose={() => setOpen(null)} actions={openEntry.status === 'Pending' ? actions(openEntry) : undefined} />}
      <Ask open={!!cancel} title={`Cancel ${cancel?.number}?`} body="The entry stays on record as Cancelled and no longer counts as spend." confirm="Cancel entry" danger needText textLabel="Reason" minLength={5} onClose={() => setCancel(null)} onConfirm={(r) => { if (cancel) decide(cancel, 'Cancelled', r); setCancel(null) }} />
    </div>
  )
}

