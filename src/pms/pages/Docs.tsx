import { Lock, Pencil, Plus, Printer, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { addDays, PAYMENT_METHODS, PAYMENT_TERMS, PRIORITIES, type Db, type DocLine, type DocStatus, type PaymentMethod, type PaymentRequest, type PurchaseOrder, type PurchaseRequest } from '../model'
import { today } from '../clock'
import { canMove, docTotal, downloadCsv, journal, locked, MOVES, nextNumber, peso, poRoom, rfpFigures, signers, SUBMIT_WHY, submitAllowed, sum, type DocKind } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, CsvButton, day, Dl, Empty, Field, History, MoneyInput, NewButton, Note, PageHead, SearchBox, Section, Select, Sheet, Status, Table, Tabs, Tile, Tiles, Toolbar, type Col, useDeepLink } from '../ui'
import { IconBtn } from './Projects'
import Picker from '../../components/Picker'

type AnyDoc = PurchaseRequest | PurchaseOrder | PaymentRequest
const META: Record<DocKind, { title: string; one: string; list: (d: Db) => AnyDoc[]; key: 'prs' | 'pos' | 'rfps'; type: string; view: string; create: string }> = {
  pr: { title: 'Purchase Requisitions', one: 'purchase requisition', list: (d) => d.prs, key: 'prs', type: 'Purchase request', view: 'procurement.view', create: 'procurement.create' },
  po: { title: 'Purchase Orders', one: 'purchase order', list: (d) => d.pos, key: 'pos', type: 'Purchase order', view: 'procurement.view', create: 'procurement.create' },
  rfp: { title: 'Request for Payment', one: 'payment request', list: (d) => d.rfps, key: 'rfps', type: 'Request for payment', view: 'rfp.view', create: 'rfp.create' },
}
const amount = (k: DocKind, d: AnyDoc) => (k === 'rfp' ? rfpFigures(d as PaymentRequest).payable : docTotal((d as PurchaseRequest).lines))
const party = (db: Db, k: DocKind, d: AnyDoc) => (k === 'rfp' ? (d as PaymentRequest).payee : nameOf.vendor(db, (d as PurchaseRequest).vendorId))
const dated = (k: DocKind, d: AnyDoc) => (k === 'pr' ? (d as PurchaseRequest).requested : k === 'po' ? (d as PurchaseOrder).issued : (d as PaymentRequest).requested)
const STATUSES: DocStatus[] = ['Draft', 'Pending Endorsement', 'Pending Approval', 'Approved', 'Completed', 'Returned', 'Rejected']

export function DocList({ kind }: { kind: DocKind }) {
  const { db, can } = useSession()
  const m = META[kind]
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | DocStatus>('')
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState<{ id?: string } | null>(null)
  useDeepLink({ new: () => can(m.create) && setForm({}), open: setOpen })
  const all = m.list(db)
  const needle = q.trim().toLowerCase()
  const rows = all.filter((d) => (!status || d.status === status) && (!needle || `${d.number} ${party(db, kind, d)} ${nameOf.project(db, d.projectId)} ${nameOf.wo(db, d.projectId)}`.toLowerCase().includes(needle))).sort((a, b) => dated(kind, b).localeCompare(dated(kind, a)))
  const waiting = all.filter((d) => d.status === 'Pending Endorsement' || d.status === 'Pending Approval')
  const cols: Col<AnyDoc>[] = [
    { key: 'no', label: kind === 'pr' ? 'PRF #' : kind === 'po' ? 'PO #' : 'RFP #', render: (d) => <span className="num whitespace-nowrap">{d.number}</span>, sort: (d) => d.number },
    { key: 'date', label: 'Date', render: (d) => <span className="num whitespace-nowrap">{day(dated(kind, d))}</span>, sort: (d) => dated(kind, d) },
    { key: 'project', label: 'Project', render: (d) => <span className="block min-w-[150px]">{nameOf.project(db, d.projectId)}<span className="num block text-xs text-mute">{nameOf.wo(db, d.projectId)}</span></span>, sort: (d) => nameOf.project(db, d.projectId) },
    { key: 'party', label: kind === 'rfp' ? 'Payee' : 'Vendor', render: (d) => party(db, kind, d), sort: (d) => party(db, kind, d), hideBelow: 'md' },
    ...(kind === 'po' ? [{ key: 'pr', label: 'Linked PR', render: (d: AnyDoc) => <span className="num">{db.prs.find((p) => p.id === (d as PurchaseOrder).prId)?.number ?? '—'}</span>, hideBelow: 'lg' as const }] : []),
    { key: 'amt', label: kind === 'rfp' ? 'Net payable' : 'Amount', align: 'right', render: (d) => peso(amount(kind, d), true), sort: (d) => amount(kind, d) },
    { key: 'status', label: 'Status', render: (d) => <span className="inline-flex items-center gap-1"><Status s={d.status} />{locked(d.status) && <Lock size={12} className="text-mute" aria-label="Locked" />}</span>, sort: (d) => STATUSES.indexOf(d.status) },
  ]
  return (
    <div>
      <PageHead title={m.title} count={`${all.length} documents`}>
        <CsvButton onClick={() => downloadCsv(`${m.key}.csv`, ['Number', 'Date', 'WO#', 'Project', kind === 'rfp' ? 'Payee' : 'Vendor', 'Amount', 'Status'], rows.map((d) => [d.number, dated(kind, d), nameOf.wo(db, d.projectId), nameOf.project(db, d.projectId), party(db, kind, d), amount(kind, d), d.status]))} />
        <NewButton onClick={() => setForm({})} disabled={!can(m.create)} why={`Needs the ${m.create} permission`}>New {kind === 'po' ? 'PO' : kind === 'pr' ? 'PR' : 'RFP'}</NewButton>
      </PageHead>
      <Tiles>
        <Tile label="Waiting on someone" value={String(waiting.length)} tone={waiting.length ? 'soon' : undefined} note={peso(sum(waiting, (d) => amount(kind, d)))} />
        <Tile label="Returned or rejected" value={String(all.filter((d) => d.status === 'Returned' || d.status === 'Rejected').length)} tone={all.some((d) => d.status === 'Returned') ? 'late' : undefined} />
      </Tiles>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label={`Search ${m.title.toLowerCase()}`} />
        <Select label="Status" value={status} onChange={setStatus} options={STATUSES} all="All statuses" />
      </Toolbar>
      <Table label={m.title} rows={rows} cols={cols} rowKey={(d) => d.id} onOpen={(d) => setOpen(d.id)} empty={all.length ? 'Nothing matches.' : 'No documents yet.'} />
      {open && <DocSheet kind={kind} id={open} onClose={() => setOpen(null)} onEdit={() => { setForm({ id: open }); setOpen(null) }} />}
      {form && (kind === 'rfp' ? <RfpForm id={form.id} onClose={() => setForm(null)} /> : <PurchaseForm kind={kind} id={form.id} onClose={() => setForm(null)} />)}
    </div>
  )
}

// ---------- Detail with workflow ----------

export function DocSheet({ kind, id, onClose, onEdit }: { kind: DocKind; id: string; onClose: () => void; onEdit?: () => void }) {
  const { db, user, can } = useSession()
  const doc = META[kind].list(db).find((d) => d.id === id)
  const [ask, setAsk] = useState<string | null>(null)
  if (!doc) return null
  const run = (action: string, remarks = '') => {
    const mv = MOVES[kind][action]!
    commit({ action, type: META[kind].type, refId: doc.id, ref: doc.number, old: { status: doc.status }, new: { status: mv.to, ...(remarks ? { remarks } : {}) } }, (d) => {
      const x = META[kind].list(d).find((k) => k.id === doc.id)!
      x.status = mv.to
      x.history.push({ action: mv.done, by: user.id, at: today(), ...(remarks ? { remarks } : {}) })
    })
    toast(`${doc.number} ${mv.done.toLowerCase()}`)
  }
  const moves = Object.entries(MOVES[kind]).filter(([, mv]) => mv.from.includes(doc.status))
  const checks = moves.map(([a, mv]) => ({ a, mv, ...canMove(kind, a, doc, user.id, can, db.settings.sod) }))
  const blockedWhy = checks.filter((c) => !c.ok && c.why && !c.why.startsWith('Only')).map((c) => `${c.mv.label}: ${c.why}`)
  const s = signers(doc.history)
  const editable = (doc.status === 'Draft' || doc.status === 'Returned') && (doc.createdBy === user.id || can('super.users'))
  const pr = kind === 'pr' ? (doc as PurchaseRequest) : null
  const po = kind === 'po' ? (doc as PurchaseOrder) : null
  const rfp = kind === 'rfp' ? (doc as PaymentRequest) : null
  const lines = (pr ?? po)?.lines
  const f = rfp ? rfpFigures(rfp) : null
  const askMove = ask ? MOVES[kind][ask] : null
  return (
    <Sheet open wide title={doc.number} sub={<span className="inline-flex flex-wrap items-center gap-2"><Status s={doc.status} />{locked(doc.status) && <span className="inline-flex items-center gap-1"><Lock size={12} aria-hidden />Locked</span>}<span>{nameOf.project(db, doc.projectId)}</span></span>} onClose={onClose}
      footer={<>
        <button type="button" className="btn mr-auto" onClick={() => printDoc(kind, doc, db)}><Printer size={15} aria-hidden />Print</button>
        {editable && onEdit && <button type="button" className="btn" onClick={onEdit}><Pencil size={15} aria-hidden />Edit</button>}
        {checks.map(({ a, mv, ok }) => (
          <button key={a} type="button" disabled={!ok} onClick={() => (mv.remarks ? setAsk(a) : run(a))} className={mv.remarks ? 'btn-danger' : a === 'submit' || a === 'complete' ? 'btn' : 'btn-main'}>{mv.label}</button>
        ))}
      </>}>
      <div className="grid gap-4">
        {blockedWhy.length > 0 && <Note tone="info">{blockedWhy.join(' ')}</Note>}
        {doc.status === 'Returned' && <Note tone="late">Returned: {[...doc.history].reverse().find((h) => h.action === 'Returned')?.remarks}</Note>}
        <Section title="Details">
          <Dl cols={3} rows={[
            ['Project', <><span className="num">{nameOf.wo(db, doc.projectId)}</span><br />{nameOf.project(db, doc.projectId)}</>],
            [rfp ? 'Payee' : 'Vendor', party(db, kind, doc)],
            ...(pr ? [['Date requested', day(pr.requested)], ['Date required', day(pr.required)], ['Priority', <Status s={pr.priority} />], ['With quotation', pr.withQuotation ? 'Yes' : 'No'], ['Currency', pr.currency], ['Purpose', pr.purpose]] as [string, ReactNode][] : []),
            ...(po ? [['Linked PR', <span className="num">{db.prs.find((p) => p.id === po.prId)?.number}</span>], ['Issued', day(po.issued)], ['Delivery', day(po.delivery)], ['Terms', po.terms]] as [string, ReactNode][] : []),
            ...(rfp ? [['Against PO', <span className="num">{db.pos.find((p) => p.id === rfp.poId)?.number ?? 'None'}</span>], ['Address to', rfp.addressTo], ['Requested', day(rfp.requested)], ['Due', day(rfp.due)], ['Method', rfp.method], ['SI / SOA #', rfp.siNumber], ['Description', rfp.description]] as [string, ReactNode][] : []),
            ['Prepared by', nameOf.user(db, s.preparer)],
            ['Endorsed by', s.endorser ? nameOf.user(db, s.endorser) : '—'],
          ]} />
        </Section>
        {lines && (
          <Section title="Items">
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="border-b border-line"><th className="th !px-2">Item</th><th className="th !px-2">Cost center</th><th className="th !px-2 text-right">Qty</th><th className="th !px-2 text-right">Unit price</th><th className="th !px-2 text-right">Amount</th></tr></thead>
                <tbody>{lines.map((l) => <tr key={l.id} className="border-b border-line"><td className="td !px-2">{l.description}</td><td className="td !px-2">{nameOf.cc(db, l.costCenterId)}</td><td className="td num !px-2 text-right">{l.qty}</td><td className="td num !px-2 text-right">{peso(l.unitPrice, true)}</td><td className="td num !px-2 text-right">{peso(l.qty * l.unitPrice, true)}</td></tr>)}</tbody>
                <tfoot>
                  <tr><td colSpan={4} className="td !px-2 text-right text-mute">Net of VAT</td><td className="td num !px-2 text-right">{peso(docTotal(lines) / 1.12, true)}</td></tr>
                  <tr><td colSpan={4} className="td !px-2 text-right text-mute">VAT 12%</td><td className="td num !px-2 text-right">{peso(docTotal(lines) - docTotal(lines) / 1.12, true)}</td></tr>
                  <tr><td colSpan={4} className="td !px-2 text-right font-semibold">Gross</td><td className="td num !px-2 text-right font-semibold">{peso(docTotal(lines), true)}</td></tr>
                </tfoot>
              </table>
            </div>
          </Section>
        )}
        {rfp && f && (
          <div className="grid gap-4 md:grid-cols-2">
            <Section title="Amounts">
              <Dl rows={[['Invoice amount', <span className="num">{peso(rfp.invoiceAmount, true)}</span>], ['Net of VAT', <span className="num">{peso(f.net, true)}</span>], ['VAT', <span className="num">{peso(f.vat, true)}</span>], [`EWT ${(rfp.ewtRate * 100).toFixed(0)}%`, <span className="num">−{peso(f.ewt, true)}</span>], ['Other charges', <span className="num">{peso(rfp.otherCharges, true)}</span>], ['Net payable', <span className="num font-semibold">{peso(f.payable, true)}</span>]]} />
            </Section>
            <Section title="Journal entry">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line"><th className="th !px-0">Account</th><th className="th text-right">Debit</th><th className="th !pr-0 text-right">Credit</th></tr></thead>
                <tbody>{journal(rfp).map((j) => <tr key={j.account} className="border-b border-line last:border-0"><td className="td !px-0">{j.account}</td><td className="td num text-right">{j.debit ? peso(j.debit, true) : ''}</td><td className="td num !pr-0 text-right">{j.credit ? peso(j.credit, true) : ''}</td></tr>)}</tbody>
              </table>
            </Section>
          </div>
        )}
        <Section title="History"><History steps={doc.history} name={(u) => nameOf.user(db, u)} /></Section>
      </div>
      <Ask open={!!ask} title={`${askMove?.label} ${doc.number}?`} body={ask === 'return' ? 'It goes back to the preparer to fix and submit again.' : 'A rejected document is closed and cannot continue.'} confirm={askMove?.label ?? ''} danger needText textLabel="Remarks" minLength={5} onClose={() => setAsk(null)} onConfirm={(r) => { if (ask) run(ask, r); setAsk(null) }} />
    </Sheet>
  )
}

function printDoc(kind: DocKind, doc: AnyDoc, db: Db) {
  const w = window.open('', '_blank', 'width=820,height=960')
  if (!w) { toast('Allow pop-ups to print'); return }
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  const lines = 'lines' in doc ? (doc as PurchaseRequest).lines : []
  const s = signers(doc.history)
  const rows = lines.map((l) => `<tr><td>${esc(l.description)}</td><td>${l.qty}</td><td>${esc(peso(l.unitPrice, true))}</td><td>${esc(peso(l.qty * l.unitPrice, true))}</td></tr>`).join('')
  w.document.write(`<!doctype html><html><head><title>${esc(doc.number)}</title><style>body{font:13px system-ui,sans-serif;margin:32px;color:#111}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #bbb;padding:6px 8px;text-align:left}.r{text-align:right}.sig{display:flex;gap:24px;margin-top:48px}.sig div{flex:1;border-top:1px solid #111;padding-top:4px}</style></head><body>
    <p>EISSS · ${esc(META[kind].title)}</p><h1>${esc(doc.number)}</h1><p>Status: ${esc(doc.status)}</p>
    <p>Project: ${esc(nameOf.wo(db, doc.projectId))} ${esc(nameOf.project(db, doc.projectId))}<br>${kind === 'rfp' ? 'Payee' : 'Vendor'}: ${esc(party(db, kind, doc))}<br>Date: ${esc(day(dated(kind, doc)))}</p>
    ${lines.length ? `<table><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr>${rows}<tr><th colspan="3" class="r">Total</th><th>${esc(peso(docTotal(lines), true))}</th></tr></table>` : `<p>Net payable: ${esc(peso(amount(kind, doc), true))}</p>`}
    <div class="sig"><div>Prepared by<br>${esc(nameOf.user(db, s.preparer))}</div><div>${kind === 'rfp' ? 'Verified' : 'Endorsed'} by<br>${esc(s.endorser ? nameOf.user(db, s.endorser) : '')}</div><div>Approved by<br>${esc(nameOf.user(db, [...doc.history].reverse().find((h) => h.action === 'Approved')?.by ?? ''))}</div></div>
    <p style="margin-top:32px;color:#666">Sample data. Printed ${esc(day(today()))}.</p><script>window.print()</script></body></html>`)
  w.document.close()
}

// ---------- Forms ----------

function LinesEditor({ lines, set, db, error }: { lines: DocLine[]; set: (l: DocLine[]) => void; db: Db; error?: string }) {
  const up = (i: number, c: Partial<DocLine>) => set(lines.map((l, k) => (k === i ? { ...l, ...c } : l)))
  return (
    <section aria-label="Items" className="rounded-box border border-line bg-card p-3">
      <h3 className="mb-2 font-semibold">Items</h3>
      <div className="grid gap-3">
        {lines.map((l, i) => (
          <div key={l.id} className="grid items-end gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_80px_120px_auto]">
            <Field label="Item">{(p) => <Picker {...p} value={l.itemId} onChange={(e) => { const it = db.items.find((x) => x.id === e.target.value); up(i, { itemId: e.target.value, description: it?.name ?? '', unitPrice: it?.unitPrice ?? l.unitPrice }) }} className="input"><option value="">Select…</option>{db.items.map((it) => <option key={it.id} value={it.id}>{it.code} {it.name}</option>)}</Picker>}</Field>
            <Field label="Cost center">{(p) => <Picker {...p} value={l.costCenterId} onChange={(e) => up(i, { costCenterId: e.target.value })} className="input"><option value="">Select…</option>{db.costCenters.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</Picker>}</Field>
            <Field label="Qty">{(p) => <input {...p} type="number" min={1} value={l.qty || ''} onChange={(e) => up(i, { qty: Number(e.target.value) })} className="input num" />}</Field>
            <Field label="Unit price">{(p) => <MoneyInput {...p} value={l.unitPrice} onChange={(n) => up(i, { unitPrice: n })} />}</Field>
            <IconBtn label={`Remove item ${i + 1}`} onClick={() => set(lines.filter((_, k) => k !== i))}><Trash2 size={14} /></IconBtn>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" className="btn" onClick={() => set([...lines, { id: uid('dl'), itemId: '', description: '', qty: 1, unitPrice: 0, costCenterId: '' }])}><Plus size={15} aria-hidden />Add item</button>
        <span className="num font-semibold">Total {peso(docTotal(lines), true)}</span>
      </div>
      {error && <p className="mt-2 text-sm text-late">{error}</p>}
    </section>
  )
}

function PurchaseForm({ kind, id, onClose }: { kind: 'pr' | 'po'; id?: string; onClose: () => void }) {
  const { db, user, can } = useSession()
  const existing = id ? (kind === 'pr' ? db.prs : db.pos).find((d) => d.id === id) : undefined
  const freePrs = db.prs.filter((p) => p.status === 'Approved' && !db.pos.some((o) => o.prId === p.id && o.status !== 'Rejected'))
  const [d, setD] = useState<Record<string, unknown>>(() => existing ? { ...existing } : kind === 'pr'
    ? { projectId: '', vendorId: '', requested: today(), required: addDays(today(), 14), priority: 'Medium', purpose: '', withQuotation: true, currency: 'PHP', lines: [] as DocLine[] }
    : { prId: '', projectId: '', vendorId: '', issued: today(), delivery: addDays(today(), 21), terms: 'Net 30', lines: [] as DocLine[] })
  const [e, setE] = useState<Record<string, string>>({})
  const set = (c: Record<string, unknown>) => setD({ ...d, ...c })
  const lines = d.lines as DocLine[]
  const save = (submit: boolean) => {
    if (submit && existing && !submitAllowed(existing.history, user.id, can)) { toast(SUBMIT_WHY); return }
    const x: Record<string, string> = {}
    if (kind === 'po' && !d.prId) x.prId = 'A purchase order is created from an approved PR.'
    if (!d.projectId) x.projectId = 'Project is required.'
    if (!d.vendorId) x.vendorId = 'Vendor is required.'
    if (kind === 'pr' && !String(d.purpose).trim()) x.purpose = 'Purpose is required.'
    if (kind === 'pr' && String(d.required) < String(d.requested)) x.required = 'Date required cannot be before the date requested.'
    if (!lines.length) x.lines = 'Add at least one item.'
    else if (lines.some((l) => !l.itemId || l.qty <= 0 || !l.costCenterId)) x.lines = 'Every item needs an item, a cost center and a quantity above zero.'
    const pr = kind === 'po' ? db.prs.find((k) => k.id === d.prId) : undefined
    if (pr && !x.lines && docTotal(lines) > docTotal(pr.lines) + 0.005) x.lines = `The order total cannot be more than the approved requisition, ${peso(docTotal(pr.lines), true)}.`
    setE(x)
    if (Object.keys(x).length) return
    const list = kind === 'pr' ? 'prs' : 'pos'
    const series = existing ? null : nextNumber(db, `${kind === 'pr' ? 'PR' : 'PO'}-${today().slice(0, 4)}`, db[list].map((k) => k.number))
    const number = existing?.number ?? series!.number
    const docId = existing?.id ?? uid(kind)
    commit({ action: existing ? 'update' : 'create', type: META[kind].type, refId: docId, ref: number, old: existing ? { status: existing.status } : null, new: { status: submit ? 'Pending Endorsement' : existing?.status ?? 'Draft', amount: docTotal(lines) } }, (db2) => {
      const arr = db2[list] as (PurchaseRequest | PurchaseOrder)[]
      if (series) db2.seq[series.key] = series.n
      const history = existing ? [...existing.history] : [{ action: 'Created', by: user.id, at: today() }]
      if (existing && existing.createdBy !== user.id) history.push({ action: 'Edited', by: user.id, at: today() })
      if (submit) history.push({ action: 'Submitted', by: user.id, at: today() })
      const doc = { ...d, id: docId, number, status: submit ? 'Pending Endorsement' : existing?.status ?? 'Draft', createdBy: existing?.createdBy ?? user.id, history } as unknown as PurchaseRequest & PurchaseOrder
      const i = arr.findIndex((k) => k.id === docId)
      if (i >= 0) arr[i] = doc
      else arr.unshift(doc)
    })
    toast(`${number} ${submit ? 'submitted' : 'saved as draft'}`)
    onClose()
  }
  const projects = db.projects.filter((p) => !p.archived && p.status !== 'Completed')
  return (
    <Sheet open wide title={existing ? `Edit ${existing.number}` : `New ${kind === 'pr' ? 'purchase requisition' : 'purchase order'}`} onClose={onClose}
      footer={<><button type="button" className="btn mr-auto" onClick={onClose}>Cancel</button><button type="button" className="btn" onClick={() => save(false)}>Save draft</button><button type="button" className="btn-main" onClick={() => save(true)}>Submit for endorsement</button></>}>
      <div className="grid gap-4">
        {kind === 'po' && (
          <Field label="Linked PR" required error={e.prId} hint={freePrs.length ? 'Approved PRs without a purchase order.' : 'No approved PR is waiting for a PO.'}>
            {(p) => <Picker {...p} value={String(d.prId)} disabled={!!existing} onChange={(ev) => { const pr = db.prs.find((x) => x.id === ev.target.value); set({ prId: ev.target.value, projectId: pr?.projectId ?? '', vendorId: pr?.vendorId ?? '', lines: pr ? pr.lines.map((l) => ({ ...l, id: uid('dl') })) : [] }) }} className="input"><option value="">Select…</option>{(existing ? db.prs : freePrs).map((x) => <option key={x.id} value={x.id}>{x.number} · {nameOf.vendor(db, x.vendorId)} · {peso(docTotal(x.lines))}</option>)}</Picker>}
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project" required error={e.projectId} hint={kind === 'po' ? 'From the linked PR.' : undefined}>{(p) => <Picker {...p} disabled={kind === 'po'} value={String(d.projectId)} onChange={(ev) => set({ projectId: ev.target.value })} className="input"><option value="">Select…</option>{projects.map((x) => <option key={x.id} value={x.id}>{x.woNumber} · {x.name}</option>)}</Picker>}</Field>
          <Field label="Vendor" required error={e.vendorId} hint={kind === 'po' ? 'From the linked PR.' : undefined}>{(p) => <Picker {...p} disabled={kind === 'po'} value={String(d.vendorId)} onChange={(ev) => set({ vendorId: ev.target.value })} className="input"><option value="">Select…</option>{db.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Picker>}</Field>
          {kind === 'pr' ? (
            <>
              <Field label="Date requested">{(p) => <input {...p} type="date" value={String(d.requested)} onChange={(ev) => set({ requested: ev.target.value })} className="input" />}</Field>
              <Field label="Date required" error={e.required}>{(p) => <input {...p} type="date" value={String(d.required)} onChange={(ev) => set({ required: ev.target.value })} className="input" />}</Field>
              <Field label="Priority">{(p) => <Picker {...p} value={String(d.priority)} onChange={(ev) => set({ priority: ev.target.value })} className="input">{PRIORITIES.map((x) => <option key={x}>{x}</option>)}</Picker>}</Field>
              <Field label="Currency">{(p) => <Picker {...p} value={String(d.currency)} onChange={(ev) => set({ currency: ev.target.value })} className="input"><option>PHP</option><option>USD</option></Picker>}</Field>
              <Field label="Purpose" required error={e.purpose} className="sm:col-span-2">{(p) => <textarea {...p} rows={2} value={String(d.purpose)} onChange={(ev) => set({ purpose: ev.target.value })} className="input py-2" />}</Field>
              <label className="inline-flex min-h-9 items-center gap-2"><input type="checkbox" checked={!!d.withQuotation} onChange={(ev) => set({ withQuotation: ev.target.checked })} className="size-4 accent-[rgb(var(--ink))]" />With vendor quotation</label>
            </>
          ) : (
            <>
              <Field label="Issued">{(p) => <input {...p} type="date" value={String(d.issued)} onChange={(ev) => set({ issued: ev.target.value })} className="input" />}</Field>
              <Field label="Delivery date">{(p) => <input {...p} type="date" value={String(d.delivery)} onChange={(ev) => set({ delivery: ev.target.value })} className="input" />}</Field>
              <Field label="Terms">{(p) => <Picker {...p} value={String(d.terms)} onChange={(ev) => set({ terms: ev.target.value })} className="input">{PAYMENT_TERMS.map((x) => <option key={x}>{x}</option>)}</Picker>}</Field>
            </>
          )}
        </div>
        <LinesEditor lines={lines} set={(l) => set({ lines: l })} db={db} error={e.lines} />
      </div>
    </Sheet>
  )
}

function RfpForm({ id, onClose }: { id?: string; onClose: () => void }) {
  const { db, user, can } = useSession()
  const existing = id ? db.rfps.find((d) => d.id === id) : undefined
  // A PO can be paid in parts, never past its total.
  const okPos = db.pos.filter((p) => (p.status === 'Approved' || p.status === 'Completed') && (poRoom(db, p.id, id) > 0.005 || p.id === existing?.poId))
  const [d, setD] = useState<Omit<PaymentRequest, 'id' | 'number' | 'status' | 'createdBy' | 'history'>>(() => existing ?? { poId: '', projectId: '', payee: '', addressTo: 'Finance Department', requested: today(), due: addDays(today(), 15), invoiceAmount: 0, ewtRate: 0.02, otherCharges: 0, method: 'Bank Transfer', description: '', siNumber: '' })
  const [e, setE] = useState<Record<string, string>>({})
  const set = (c: Partial<typeof d>) => setD({ ...d, ...c })
  const f = rfpFigures(d)
  const save = (submit: boolean) => {
    if (submit && existing && !submitAllowed(existing.history, user.id, can)) { toast(SUBMIT_WHY); return }
    const x: Record<string, string> = {}
    if (!d.projectId) x.projectId = 'Project is required.'
    if (!d.payee.trim()) x.payee = 'Payee is required.'
    if (!(d.invoiceAmount > 0)) x.invoiceAmount = 'Invoice amount must be more than zero.'
    else if (d.poId && d.invoiceAmount > poRoom(db, d.poId, id) + 0.005) x.invoiceAmount = `Only ${peso(poRoom(db, d.poId, id), true)} is left to request on this purchase order.`
    if (d.due < d.requested) x.due = 'Due date cannot be before the request date.'
    if (!d.description.trim()) x.description = 'Description is required.'
    setE(x)
    if (Object.keys(x).length) return
    const series = existing ? null : nextNumber(db, `RFP-${today().slice(0, 4)}`, db.rfps.map((k) => k.number))
    const number = existing?.number ?? series!.number
    const docId = existing?.id ?? uid('rfp')
    commit({ action: existing ? 'update' : 'create', type: 'Request for payment', refId: docId, ref: number, old: existing ? { status: existing.status } : null, new: { status: submit ? 'Pending Endorsement' : 'Draft', amount_paid: f.payable } }, (db2) => {
      if (series) db2.seq[series.key] = series.n
      const history = existing ? [...existing.history] : [{ action: 'Created', by: user.id, at: today() }]
      if (existing && existing.createdBy !== user.id) history.push({ action: 'Edited', by: user.id, at: today() })
      if (submit) history.push({ action: 'Submitted', by: user.id, at: today() })
      const doc: PaymentRequest = { ...d, id: docId, number, status: submit ? 'Pending Endorsement' : existing?.status ?? 'Draft', createdBy: existing?.createdBy ?? user.id, history }
      const i = db2.rfps.findIndex((k) => k.id === docId)
      if (i >= 0) db2.rfps[i] = doc
      else db2.rfps.unshift(doc)
    })
    toast(`${number} ${submit ? 'submitted' : 'saved as draft'}`)
    onClose()
  }
  const num = (k: 'invoiceAmount' | 'otherCharges', label: string) => <Field label={label} required={k === 'invoiceAmount'} error={e[k]}>{(p) => <MoneyInput {...p} value={d[k]} onChange={(n) => set({ [k]: n })} />}</Field>
  return (
    <Sheet open wide title={existing ? `Edit ${existing.number}` : 'New request for payment'} onClose={onClose}
      footer={<><span className="num mr-auto font-semibold">Net payable {peso(f.payable, true)}</span><button type="button" className="btn" onClick={() => save(false)}>Save draft</button><button type="button" className="btn-main" onClick={() => save(true)}>Submit</button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Against purchase order" hint="Optional. Fills the payee and amount.">{(p) => <Picker {...p} value={d.poId} onChange={(ev) => { const po = db.pos.find((x) => x.id === ev.target.value); set(po ? { poId: po.id, projectId: po.projectId, payee: nameOf.vendor(db, po.vendorId), invoiceAmount: poRoom(db, po.id, id), description: `Payment for ${po.number}` } : { poId: '' }) }} className="input"><option value="">None</option>{okPos.map((x) => <option key={x.id} value={x.id}>{x.number} · {nameOf.vendor(db, x.vendorId)}</option>)}</Picker>}</Field>
        <Field label="Project" required error={e.projectId} hint={d.poId ? 'From the purchase order.' : undefined}>{(p) => <Picker {...p} disabled={!!d.poId} value={d.projectId} onChange={(ev) => set({ projectId: ev.target.value })} className="input"><option value="">Select…</option>{db.projects.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.woNumber} · {x.name}</option>)}</Picker>}</Field>
        <Field label="Payee" required error={e.payee}>{(p) => <input {...p} value={d.payee} onChange={(ev) => set({ payee: ev.target.value })} className="input" />}</Field>
        <Field label="Address to">{(p) => <input {...p} value={d.addressTo} onChange={(ev) => set({ addressTo: ev.target.value })} className="input" />}</Field>
        <Field label="Date requested">{(p) => <input {...p} type="date" value={d.requested} onChange={(ev) => set({ requested: ev.target.value })} className="input" />}</Field>
        <Field label="Due date" error={e.due}>{(p) => <input {...p} type="date" value={d.due} onChange={(ev) => set({ due: ev.target.value })} className="input" />}</Field>
        {num('invoiceAmount', 'Invoice amount (VAT inclusive)')}
        <Field label="Withholding tax (EWT)">{(p) => <Picker {...p} value={d.ewtRate} onChange={(ev) => set({ ewtRate: Number(ev.target.value) })} className="input">{[0, 0.01, 0.02, 0.05, 0.1].map((r) => <option key={r} value={r}>{r * 100}%</option>)}</Picker>}</Field>
        {num('otherCharges', 'Other charges')}
        <Field label="Payment method">{(p) => <Picker {...p} value={d.method} onChange={(ev) => set({ method: ev.target.value as PaymentMethod })} className="input">{PAYMENT_METHODS.map((x) => <option key={x}>{x}</option>)}</Picker>}</Field>
        <Field label="SI / SOA #">{(p) => <input {...p} value={d.siNumber} onChange={(ev) => set({ siNumber: ev.target.value })} className="input" />}</Field>
        <Field label="Description" required error={e.description} className="sm:col-span-2">{(p) => <textarea {...p} rows={2} value={d.description} onChange={(ev) => set({ description: ev.target.value })} className="input py-2" />}</Field>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
          <Tile label="Net of VAT" value={peso(f.net, true)} />
          <Tile label="VAT" value={peso(f.vat, true)} />
          <Tile label="EWT" value={peso(f.ewt, true)} />
          <Tile label="Net payable" value={peso(f.payable, true)} />
        </div>
      </div>
    </Sheet>
  )
}

// ---------- Approver inboxes ----------

export function Inbox({ kind }: { kind: DocKind }) {
  const { db, user, can } = useSession()
  const [open, setOpen] = useState<string | null>(null)
  const [tab, setTab] = useState<'mine' | 'all'>('mine')
  const m = META[kind]
  const waiting = m.list(db).filter((d) => d.status === 'Pending Endorsement' || d.status === 'Pending Approval')
  const actionable = (d: AnyDoc) => Object.keys(MOVES[kind]).some((a) => a !== 'return' && a !== 'reject' && a !== 'submit' && canMove(kind, a, d, user.id, can, db.settings.sod).ok)
  const mine = waiting.filter(actionable)
  const rows = tab === 'mine' ? mine : waiting
  const cols: Col<AnyDoc>[] = [
    { key: 'no', label: 'Document', render: (d) => <span className="num">{d.number}</span>, sort: (d) => d.number },
    { key: 'project', label: 'Project', render: (d) => <span className="block min-w-[150px]">{nameOf.project(db, d.projectId)}<span className="num block text-xs text-mute">{nameOf.wo(db, d.projectId)}</span></span> },
    { key: 'party', label: kind === 'rfp' ? 'Payee' : 'Vendor', render: (d) => party(db, kind, d), hideBelow: 'md' },
    { key: 'by', label: 'Prepared by', render: (d) => nameOf.user(db, signers(d.history).preparer), hideBelow: 'md' },
    { key: 'amt', label: 'Amount', align: 'right', render: (d) => peso(amount(kind, d), true), sort: (d) => amount(kind, d) },
    { key: 'status', label: 'Waiting for', render: (d) => <span className="inline-flex items-center gap-2"><Status s={d.status} />{actionable(d) && <span className="size-2 rounded-full bg-accent" title="You can act on this" />}</span> },
  ]
  return (
    <div>
      <PageHead title={`For Approval: ${m.title}`} count={`${waiting.length} waiting · ${mine.length} for you`} />
      {db.settings.sod && <div className="mb-3"><Note tone="info">Segregation of duties is on. The preparer cannot endorse and the endorser cannot approve.</Note></div>}
      <Tabs label="Inbox" value={tab} onChange={setTab} items={[{ id: 'mine', label: 'For me', count: mine.length }, { id: 'all', label: 'All waiting', count: waiting.length }]} />
      {rows.length === 0 ? <Empty>{tab === 'mine' ? 'Nothing needs your action.' : 'Nothing is waiting.'}</Empty> : <Table label={`${m.title} waiting`} rows={rows} cols={cols} rowKey={(d) => d.id} onOpen={(d) => setOpen(d.id)} />}
      {open && <DocSheet kind={kind} id={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

