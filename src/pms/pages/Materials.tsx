import { Boxes, Check, Hourglass, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type MaterialItem, type MaterialRequest } from '../model'
import { today } from '../clock'
import { nextNumber, sum } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { day, Dl, Empty, Field, NewButton, Note, PageHead, SearchBox, Section, Sheet, Status, Table, Tile, Tiles, Toolbar, type Col, useDeepLink, IconBtn } from '../ui'
import { Card, HUE } from '../../components/Card'
import { Meter } from '../../components/Meter'
import Picker from '../../components/Picker'

const usedOf = (db: ReturnType<typeof useSession>['db'], requestId: string, itemId: string) => sum(db.usages.filter((u) => u.requestId === requestId && u.itemId === itemId), (u) => u.qty)
/** What can be used on a line: what was both approved and issued. */
const usable = (i: MaterialItem) => Math.min(i.approved, i.issued)

export function MaterialRequests() {
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [create, setCreate] = useState(false)
  useDeepLink({ new: () => can('material_requests.create') && setCreate(true), open: setOpen })
  const needle = q.trim().toLowerCase()
  const rows = db.materials.filter((m) => !needle || `${m.number} ${nameOf.project(db, m.projectId)} ${nameOf.user(db, m.requestedBy)}`.toLowerCase().includes(needle)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const cols: Col<MaterialRequest>[] = [
    { key: 'no', label: 'Request', render: (m) => <span className="num">{m.number}</span>, sort: (m) => m.number },
    { key: 'date', label: 'Date', render: (m) => <span className="num">{day(m.createdAt)}</span>, sort: (m) => m.createdAt },
    { key: 'project', label: 'Project', render: (m) => <span className="block min-w-[150px]">{nameOf.project(db, m.projectId)}<span className="num block text-xs text-mute">{nameOf.wo(db, m.projectId)}</span></span> },
    { key: 'by', label: 'Requested by', render: (m) => nameOf.user(db, m.requestedBy), hideBelow: 'md' },
    { key: 'items', label: 'Items', align: 'right', render: (m) => m.items.length },
    { key: 'status', label: 'Status', render: (m) => <Status s={m.status} />, sort: (m) => m.status },
  ]
  return (
    <div>
      <PageHead title="Material Requests" count={`${db.materials.length} requests`}>
        <NewButton onClick={() => setCreate(true)} disabled={!can('material_requests.create')} why="Needs the material_requests.create permission">New request</NewButton>
      </PageHead>
      <Tiles>
        <Tile icon={Hourglass} hue="projects" label="Waiting for approval" value={String(db.materials.filter((m) => m.status === 'Pending').length)} tone={db.materials.some((m) => m.status === 'Pending') ? 'soon' : undefined} />
      </Tiles>
      <Toolbar><SearchBox value={q} onChange={setQ} label="Search requests" /></Toolbar>
      <Table label="Material requests" rows={rows} cols={cols} rowKey={(m) => m.id} onOpen={(m) => setOpen(m.id)} />
      {open && db.materials.some((m) => m.id === open) && <RequestSheet id={open} onClose={() => setOpen(null)} />}
      {create && <RequestForm onClose={() => setCreate(false)} />}
    </div>
  )
}

function RequestSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, user, can } = useSession()
  const m = db.materials.find((x) => x.id === id)!
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(m.items.map((i) => [i.id, String(i.approved || i.requested)])))
  const [err, setErr] = useState('')
  const pending = m.status === 'Pending'
  const self = db.settings.sod && m.requestedBy === user.id
  const approve = () => {
    const bad = m.items.find((i) => { const n = Number(qty[i.id]); return !(n >= 0) || n > i.requested || !Number.isInteger(n) })
    if (bad) { setErr(`Approved quantity for ${nameOf.item(db, bad.itemId)} must be a whole number from 0 to ${bad.requested}.`); return }
    commit({ action: 'approve', type: 'Material request', refId: m.id, ref: m.number, old: { status: 'pending' }, new: { status: 'approved' } }, (d) => {
      const x = d.materials.find((k) => k.id === m.id)!
      x.status = 'Approved'
      x.items.forEach((i) => { i.approved = Number(qty[i.id]); i.issued = i.approved })
    })
    toast(`${m.number} approved`)
    onClose()
  }
  return (
    <Sheet open wide title={m.number} sub={<><Status s={m.status} /> · {nameOf.project(db, m.projectId)}</>} onClose={onClose}
      footer={pending ? <>{self && <span className="mr-auto text-sm text-mute">You requested this. Someone else must approve it.</span>}<button type="button" className="btn-main" disabled={!can('material_requests.approve') || self} title={!can('material_requests.approve') ? 'Needs the material_requests.approve permission' : undefined} onClick={approve}><Check size={15} aria-hidden />Approve</button></> : undefined}>
      <div className="grid gap-4">
        <Section title="Request"><Dl cols={3} rows={[['Requested by', nameOf.user(db, m.requestedBy)], ['Date', day(m.createdAt)], ['Remarks', m.remarks]]} /></Section>
        {err && <Note tone="late">{err}</Note>}
        <Section title="Items">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="border-b border-line"><th className="th !px-2">Item</th><th className="th !px-2 text-right">Requested</th><th className="th !px-2 text-right">Approved</th><th className="th !px-2 text-right">Used</th><th className="th !px-2 text-right">Left</th></tr></thead>
              <tbody>{m.items.map((i) => { const used = usedOf(db, m.id, i.itemId); return (
                <tr key={i.id} className="border-b border-line last:border-0">
                  <td className="td !px-2">{nameOf.item(db, i.itemId)}</td>
                  <td className="td num !px-2 text-right">{i.requested}</td>
                  <td className="td num !px-2 text-right">{pending ? <input aria-label={`Approved quantity for ${nameOf.item(db, i.itemId)}`} type="number" min={0} max={i.requested} value={qty[i.id]} onChange={(e) => { setQty({ ...qty, [i.id]: e.target.value }); setErr('') }} className="input num ml-auto w-24 text-right" /> : i.approved}</td>
                  <td className="td num !px-2 text-right">{used}</td>
                  <td className="td num !px-2 text-right">{pending ? '—' : i.approved - used}</td>
                </tr>) })}</tbody>
            </table>
          </div>
        </Section>
      </div>
    </Sheet>
  )
}

function RequestForm({ onClose }: { onClose: () => void }) {
  const { db, user } = useSession()
  const [projectId, setProjectId] = useState('')
  const [remarks, setRemarks] = useState('')
  const [items, setItems] = useState<MaterialItem[]>([{ id: uid('mi'), itemId: '', requested: 1, approved: 0, issued: 0 }])
  const [e, setE] = useState<Record<string, string>>({})
  // Only projects that are In Progress or Planned can request materials.
  const eligible = db.projects.filter((p) => !p.archived && (p.status === 'In Progress' || p.status === 'Planned'))
  const save = () => {
    const x: Record<string, string> = {}
    if (!projectId) x.project = 'Pick a project.'
    if (!items.length) x.items = 'Add at least one item.'
    else if (items.some((i) => !i.itemId || !(i.requested > 0) || !Number.isInteger(i.requested))) x.items = 'Every line needs an item and a whole quantity above zero.'
    else if (new Set(items.map((i) => i.itemId)).size < items.length) x.items = 'Each item can be on the request once. Add up the quantities on one line.'
    setE(x)
    if (Object.keys(x).length) return
    const id = uid('mr')
    const series = nextNumber(db, `MR-${today().slice(0, 4)}`, db.materials.map((k) => k.number))
    const number = series.number
    commit({ action: 'create', type: 'Material request', refId: id, ref: number, old: null, new: { status: 'pending', items: items.length } }, (d) => { d.seq[series.key] = series.n; d.materials.unshift({ id, number, projectId, requestedBy: user.id, status: 'Pending', remarks, items, createdAt: today() }) })
    toast(`${number} sent for approval`)
    onClose()
  }
  return (
    <Sheet open title="New material request" onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Send for approval</button></>}>
      <div className="grid gap-4">
        <Field label="Project" required error={e.project} hint="Only projects that are In Progress or Planned.">{(p) => <Picker {...p} value={projectId} onChange={(ev) => setProjectId(ev.target.value)} className="input"><option value="">Select…</option>{eligible.map((x) => <option key={x.id} value={x.id}>{x.woNumber} · {x.name}</option>)}</Picker>}</Field>
        {items.map((it, i) => (
          <div key={it.id} className="grid grid-cols-[1fr_90px_auto] items-end gap-2">
            <Field label="Item">{(p) => <Picker {...p} value={it.itemId} onChange={(ev) => setItems(items.map((k, j) => (j === i ? { ...k, itemId: ev.target.value } : k)))} className="input"><option value="">Select…</option>{db.items.map((x) => <option key={x.id} value={x.id}>{x.code} {x.name}</option>)}</Picker>}</Field>
            <Field label="Qty">{(p) => <input {...p} type="number" min={1} step={1} value={it.requested} onChange={(ev) => setItems(items.map((k, j) => (j === i ? { ...k, requested: Number(ev.target.value) } : k)))} className="input num" />}</Field>
            <IconBtn label={`Remove line ${i + 1}`} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} /></IconBtn>
          </div>
        ))}
        {e.items && <Note tone="late">{e.items}</Note>}
        <button type="button" className="btn w-fit" onClick={() => setItems([...items, { id: uid('mi'), itemId: '', requested: 1, approved: 0, issued: 0 }])}><Plus size={15} aria-hidden />Add item</button>
        <Field label="Remarks">{(p) => <textarea {...p} rows={2} value={remarks} onChange={(ev) => setRemarks(ev.target.value)} className="input py-2" />}</Field>
      </div>
    </Sheet>
  )
}

export function MaterialUsages() {
  const { db, user, can } = useSession()
  const [log, setLog] = useState(false)
  const approved = db.materials.filter((m) => m.status === 'Approved')
  const rows = [...db.usages].sort((a, b) => b.at.localeCompare(a.at))
  const open = approved.flatMap((m) => m.items.map((i) => ({ m, i, left: usable(i) - usedOf(db, m.id, i.itemId) }))).filter((x) => x.left > 0)
  return (
    <div>
      <PageHead title="Project Material Usages" count={`${db.usages.length} usage logs`}>
        <NewButton onClick={() => setLog(true)} disabled={!can('material_requests.create') && !can('material_requests.edit')} why="Needs material request permissions">Log usage</NewButton>
      </PageHead>
      <Card title="Approved and not yet used" note="Usage can only be logged against what was approved and issued." icon={Boxes} hue="projects" className="mb-6">
        {open.length === 0 ? <p className="text-mute">Everything approved has been used.</p> : (
          <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {open.map(({ m, i, left }) => (
              <li key={i.id}>
                <div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{nameOf.item(db, i.itemId)} <span className="num text-mute">· {m.number}</span></span><span className="num shrink-0 font-medium">{left} of {usable(i)} left</span></div>
                <div className="mt-2"><Meter value={(usable(i) - left) / Math.max(1, usable(i))} color={HUE.projects} label={`${usable(i) - left} of ${usable(i)} used`} /></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Table label="Usage logs" rows={rows} rowKey={(u) => u.id} cols={[
        { key: 'date', label: 'Date', render: (u) => <span className="num">{day(u.at)}</span>, sort: (u) => u.at },
        { key: 'req', label: 'Request', render: (u) => <span className="num">{db.materials.find((m) => m.id === u.requestId)?.number}</span> },
        { key: 'project', label: 'Project', render: (u) => nameOf.project(db, db.materials.find((m) => m.id === u.requestId)?.projectId ?? '') },
        { key: 'item', label: 'Item', render: (u) => nameOf.item(db, u.itemId) },
        { key: 'qty', label: 'Qty used', align: 'right', render: (u) => u.qty },
        { key: 'by', label: 'Logged by', render: (u) => nameOf.user(db, u.loggedBy), hideBelow: 'md' },
        { key: 'rem', label: 'Remarks', render: (u) => u.remarks, hideBelow: 'lg' },
      ]} empty="No usage logged yet." />
      {log && <UsageForm onClose={() => setLog(false)} userId={user.id} />}
    </div>
  )
}

function UsageForm({ onClose, userId }: { onClose: () => void; userId: string }) {
  const { db } = useSession()
  const approved = db.materials.filter((m) => m.status === 'Approved')
  const [requestId, setRequestId] = useState(approved[0]?.id ?? '')
  const [itemId, setItemId] = useState('')
  const [qty, setQty] = useState('')
  const [remarks, setRemarks] = useState('')
  const [e, setE] = useState<Record<string, string>>({})
  const req = db.materials.find((m) => m.id === requestId)
  const line = req?.items.find((i) => i.itemId === itemId)
  const max = line ? usable(line) - usedOf(db, requestId, itemId) : 0
  if (!approved.length) return <Sheet open title="Log usage" onClose={onClose}><Empty>No approved request is open for usage.</Empty></Sheet>
  return (
    <Sheet open title="Log usage" onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={() => {
      const x: Record<string, string> = {}
      const n = Number(qty)
      if (!itemId) x.item = 'Pick an item.'
      if (!(n > 0) || !Number.isInteger(n)) x.qty = 'Enter a whole quantity above zero.'
      else if (n > max) x.qty = `Only ${max} issued units are left.`
      setE(x)
      if (Object.keys(x).length) return
      const id = uid('use')
      commit({ action: 'create', type: 'Material usage', refId: id, ref: req!.number, old: null, new: { item: nameOf.item(db, itemId), qty_used: n } }, (d) => { d.usages.push({ id, requestId, itemId, qty: n, remarks, loggedBy: userId, at: today() }) })
      toast('Usage logged')
      onClose()
    }}>Log usage</button></>}>
      <div className="grid gap-4">
        <Field label="Approved request">{(p) => <Picker {...p} value={requestId} onChange={(ev) => { setRequestId(ev.target.value); setItemId('') }} className="input">{approved.map((m) => <option key={m.id} value={m.id}>{m.number} · {nameOf.project(db, m.projectId)}</option>)}</Picker>}</Field>
        <Field label="Item" required error={e.item}>{(p) => <Picker {...p} value={itemId} onChange={(ev) => setItemId(ev.target.value)} className="input"><option value="">Select…</option>{req?.items.map((i) => <option key={i.id} value={i.itemId}>{nameOf.item(db, i.itemId)} ({i.approved - usedOf(db, req.id, i.itemId)} left)</option>)}</Picker>}</Field>
        <Field label="Quantity used" required error={e.qty} hint={line ? `Up to ${max}` : undefined}>{(p) => <input {...p} type="number" min={1} max={max} value={qty} onChange={(ev) => setQty(ev.target.value)} className="input num" />}</Field>
        <Field label="Remarks">{(p) => <input {...p} value={remarks} onChange={(ev) => setRemarks(ev.target.value)} className="input" />}</Field>
      </div>
    </Sheet>
  )
}
