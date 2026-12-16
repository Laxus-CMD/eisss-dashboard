import { HandCoins, Plus, Receipt, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { type LiqLine, type LiqStatus, type Liquidation } from '../model'
import { today } from '../clock'
import { amountOf, liquidationTotals, nextNumber, submitAllowed, SUBMIT_WHY, peso, signers, sum } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, day, Dl, Field, History, MoneyInput, NewButton, Note, PageHead, SearchBox, Section, Sheet, Status, Table, Tile, Tiles, Toolbar, type Col, IconBtn } from '../ui'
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
        <Tile icon={Undo2} hue="billing" label="To return" value={peso(sum(totals, (x) => x.t.balance))} />
        <Tile icon={HandCoins} hue="billing" label="To reimburse" value={peso(sum(totals, (x) => x.t.reimburse))} tone={totals.some((x) => x.t.reimburse) ? 'late' : undefined} />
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
  const draft: Liquidation = { id: '', number: '', projectId, liquidatedFor: user.id, advance: amountOf(advance) || 0, lines, status: 'Draft', createdBy: user.id, history: [], rejectReason: '' }
  const t = liquidationTotals(draft)
  const up = (i: number, c: Partial<LiqLine>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...c } : l)))
  const save = (submit: boolean) => {
    const x: Record<string, string> = {}
    if (!projectId) x.project = 'Project is required.'
    if (!(amountOf(advance) > 0)) x.advance = 'Enter the cash advance amount.'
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
