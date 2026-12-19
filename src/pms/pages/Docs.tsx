import { Hourglass, Lock, Pencil, Printer, Undo2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { type Db, type DocStatus, type PaymentRequest, type PurchaseOrder, type PurchaseRequest } from '../model'
import { today } from '../clock'
import { canMove, docTotal, downloadCsv, journal, locked, MOVES, peso, rfpFigures, signers, sum, type DocKind } from '../rules'
import { commit, nameOf, toast, useSession } from '../store'
import { Ask, CsvButton, day, Dl, Empty, History, NewButton, Note, PageHead, SearchBox, Section, Select, Sheet, Status, Table, Tabs, Tile, Tiles, Toolbar, type Col, useDeepLink } from '../ui'
import { amount, dated, docSteps, META, party, STATUSES, type AnyDoc } from './docs/meta'
import Steps from '../../components/Steps'
import { PurchaseForm, RfpForm } from './docs/Forms'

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
    ...(kind === 'po' ? [{ key: 'pr', label: 'Linked PR', render: (d: AnyDoc) => <span className="num">{db.prs.find((p) => p.id === (d as PurchaseOrder).prId)?.number ?? 'None'}</span>, hideBelow: '2xl' as const }] : []),
    { key: 'way', label: 'Approval', render: (d) => <Steps steps={docSteps(kind, d.status)} className={kind === 'po' ? '!w-44' : '!w-32'} />, hideBelow: 'lg' },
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
        <Tile icon={Hourglass} hue="buying" label="Waiting on someone" value={String(waiting.length)} tone={waiting.length ? 'soon' : undefined} note={peso(sum(waiting, (d) => amount(kind, d)))} />
        <Tile icon={Undo2} hue="buying" label="Returned or rejected" value={String(all.filter((d) => d.status === 'Returned' || d.status === 'Rejected').length)} tone={all.some((d) => d.status === 'Returned') ? 'late' : undefined} />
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
        {blockedWhy.length > 0 && <Note tone="info">{blockedWhy.map((w) => <span key={w} className="block">{w}</span>)}</Note>}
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

