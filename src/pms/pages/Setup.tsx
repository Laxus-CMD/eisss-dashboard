import { Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { ACCOUNT_TYPE_ORDER, BUDGET_GROUPS, DEPARTMENT_GROUPS, type Db } from '../model'
import { downloadCsv, peso } from '../rules'
import { commit, toast, uid, useSession } from '../store'
import { Ask, Chip, Empty, Field, NewButton, Note, PageHead, SearchBox, Sheet, Table, Toolbar, type Col, IconBtn } from '../ui'
import Picker from '../../components/Picker'

type Row = Record<string, unknown> & { id: string }
type FieldDef = { key: string; label: string; type?: 'text' | 'email' | 'number' | 'select' | 'check'; options?: (db: Db) => { value: string; label: string }[]; required?: boolean; unique?: boolean; hint?: string }
interface Master {
  title: string
  table: keyof Db
  type: string
  fields: FieldDef[]
  cols: (db: Db) => Col<Row>[]
  label: (r: Row) => string
  /** Records that still point here. A row in use cannot be deleted. */
  inUse?: (db: Db, r: Row) => number
  importable?: boolean
}

const opt = (list: readonly string[]) => () => list.map((v) => ({ value: v, label: v }))
const text = (k: string) => (r: Row) => String(r[k] ?? '')

const MASTERS: Record<string, Master> = {
  'Cost Centers': {
    title: 'Cost Centers', table: 'costCenters', type: 'Cost center', label: text('code'),
    fields: [{ key: 'code', label: 'Code', required: true, unique: true }, { key: 'name', label: 'Name', required: true }, { key: 'department', label: 'Department group', type: 'select', options: opt(DEPARTMENT_GROUPS), required: true }],
    cols: () => [{ key: 'code', label: 'Code', render: (r) => <span className="num font-medium">{text('code')(r)}</span>, sort: text('code') }, { key: 'name', label: 'Name', render: text('name'), sort: text('name') }, { key: 'dep', label: 'Department group', render: text('department'), sort: text('department') }],
    inUse: (db, r) => db.projects.flatMap((p) => p.budgets).filter((b) => b.costCenterId === r.id).length + [...db.prs, ...db.pos].flatMap((d) => d.lines).filter((l) => l.costCenterId === r.id).length + db.liqs.flatMap((l) => l.lines).filter((l) => l.costCenterId === r.id).length,
  },
  'Work Order Categories': {
    title: 'Work Order Categories', table: 'categories', type: 'Work order category', label: text('name'),
    fields: [{ key: 'name', label: 'Category name', required: true, unique: true }, { key: 'group', label: 'Budget group', type: 'select', options: opt(BUDGET_GROUPS), required: true, hint: 'Groups are a fixed list, so the wizard and the data always agree.' }],
    cols: (db) => [{ key: 'name', label: 'Category', render: text('name'), sort: text('name') }, { key: 'group', label: 'Budget group', render: text('group'), sort: text('group') }, { key: 'acc', label: 'Accounts', align: 'right', render: (r) => db.woAccounts.filter((w) => w.categoryId === r.id).length }],
    inUse: (db, r) => db.projects.flatMap((p) => p.budgets).filter((b) => b.categoryId === r.id).length + db.woAccounts.filter((w) => w.categoryId === r.id).length,
  },
  'Work Order Accounts': {
    title: 'Work Order Accounts', table: 'woAccounts', type: 'Work order account', label: text('name'),
    fields: [{ key: 'name', label: 'Account name', required: true }, { key: 'categoryId', label: 'Work order category', type: 'select', required: true, options: (db) => db.categories.map((c) => ({ value: c.id, label: `${c.group} · ${c.name}` })) }],
    cols: (db) => [{ key: 'name', label: 'Account', render: text('name'), sort: text('name') }, { key: 'cat', label: 'Category', render: (r) => db.categories.find((c) => c.id === r.categoryId)?.name ?? '—' }, { key: 'coa', label: 'Chart accounts', align: 'right', render: (r) => db.accounts.filter((a) => a.woAccountId === r.id).length }],
    inUse: (db, r) => db.accounts.filter((a) => a.woAccountId === r.id).length,
  },
  'Chart of Accounts': {
    title: 'Chart of Accounts', table: 'accounts', type: 'Chart of account', label: (r) => `${r.code} ${r.name}`,
    fields: [{ key: 'code', label: 'Code', required: true, unique: true }, { key: 'name', label: 'Name', required: true }, { key: 'type', label: 'Type', type: 'select', required: true, options: opt(ACCOUNT_TYPE_ORDER) }, { key: 'woAccountId', label: 'Work order account', type: 'select', required: true, options: (db) => db.woAccounts.map((w) => ({ value: w.id, label: w.name })), hint: 'Category › work order account › chart of account. The wizard filters accounts by this chain.' }],
    cols: (db) => [{ key: 'code', label: 'Code', render: (r) => <span className="num font-medium">{text('code')(r)}</span>, sort: text('code') }, { key: 'name', label: 'Name', render: text('name'), sort: text('name') }, { key: 'type', label: 'Type', render: text('type'), sort: text('type') }, { key: 'woa', label: 'Work order account', render: (r) => db.woAccounts.find((w) => w.id === r.woAccountId)?.name ?? '—', hideBelow: 'md' }],
    inUse: (db, r) => db.projects.flatMap((p) => p.budgets).filter((b) => b.accountId === r.id).length + db.liqs.flatMap((l) => l.lines).filter((l) => l.accountId === r.id).length,
  },
  Customers: {
    title: 'Customers', table: 'customers', type: 'Customer', label: text('name'), importable: true,
    fields: [{ key: 'name', label: 'Customer name', required: true, unique: true }, { key: 'contact', label: 'Contact person' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Phone' }, { key: 'address', label: 'Address' }],
    cols: () => [{ key: 'name', label: 'Customer', render: (r) => <span className="block min-w-[160px] font-medium">{text('name')(r)}<span className="block text-xs font-normal text-mute">{text('address')(r)}</span></span>, sort: text('name') }, { key: 'contact', label: 'Contact', render: (r) => <span>{text('contact')(r)}<span className="block text-xs text-mute">{text('email')(r)}</span></span>, hideBelow: 'md' }, { key: 'phone', label: 'Phone', render: text('phone'), hideBelow: 'lg' }, { key: 'subs', label: 'Subsidiaries', render: (r) => { const s = r.subsidiaries as { name: string }[]; return s.length ? <span className="flex flex-wrap gap-1">{s.map((x) => <Chip key={x.name}>{x.name}</Chip>)}</span> : <span className="text-mute">None</span> } }],
    inUse: (db, r) => db.projects.filter((p) => p.customerId === r.id).length,
  },
  Vendors: {
    title: 'Vendors', table: 'vendors', type: 'Vendor', label: text('name'), importable: true,
    fields: [{ key: 'name', label: 'Vendor name', required: true, unique: true }, { key: 'contact', label: 'Contact' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Phone' }, { key: 'city', label: 'City' }, { key: 'province', label: 'Province' }, { key: 'tin', label: 'TIN', hint: 'Format 000-000-000-000' }, { key: 'vatRegistered', label: 'VAT registered', type: 'check' }],
    cols: () => [{ key: 'name', label: 'Vendor', render: (r) => <span className="font-medium">{text('name')(r)}</span>, sort: text('name') }, { key: 'loc', label: 'Location', render: (r) => `${r.city}, ${r.province}`, hideBelow: 'md' }, { key: 'tin', label: 'TIN', render: (r) => <span className="num">{text('tin')(r)}</span>, hideBelow: 'lg' }, { key: 'vat', label: 'VAT', render: (r) => (r.vatRegistered ? <Chip tone="info">VAT</Chip> : <Chip>Non-VAT</Chip>) }],
    inUse: (db, r) => db.prs.filter((p) => p.vendorId === r.id).length + db.pos.filter((p) => p.vendorId === r.id).length + db.entries.flatMap((e) => e.lines).filter((l) => l.vendorId === r.id).length,
  },
  Employees: {
    title: 'Employees', table: 'employees', type: 'Employee', label: (r) => `${r.firstName} ${r.lastName}`, importable: true,
    fields: [{ key: 'firstName', label: 'First name', required: true }, { key: 'lastName', label: 'Last name', required: true }, { key: 'position', label: 'Position', required: true }, { key: 'email', label: 'Email', type: 'email', unique: true }, { key: 'phone', label: 'Phone' }, { key: 'isProjectManager', label: 'Can be a project manager', type: 'check' }, { key: 'isProponent', label: 'Can be a proponent (project lead)', type: 'check' }],
    cols: (db) => [{ key: 'name', label: 'Name', render: (r) => <span className="font-medium">{`${r.firstName} ${r.lastName}`}<span className="block text-xs font-normal text-mute">{text('email')(r)}</span></span>, sort: (r) => `${r.lastName}` }, { key: 'pos', label: 'Position', render: text('position'), sort: text('position') }, { key: 'flags', label: 'Can lead', render: (r) => <span className="flex flex-wrap gap-1">{r.isProjectManager ? <Chip tone="info">Manager</Chip> : null}{r.isProponent ? <Chip>Proponent</Chip> : null}</span> }, { key: 'user', label: 'Sign-in', render: (r) => (r.userId ? db.users.find((u) => u.id === r.userId)?.email ?? '—' : <span className="text-mute">None</span>), hideBelow: 'lg' }],
    inUse: (db, r) => db.projects.filter((p) => p.managerId === r.id || p.proponentId === r.id).length + db.tasks.filter((t) => t.assigneeId === r.id).length + db.users.filter((u) => u.employeeId === r.id).length + db.hrFiles.filter((f) => f.employeeId === r.id).length + db.attendance.filter((t) => t.employeeId === r.id).length,
  },
  Items: {
    title: 'Items', table: 'items', type: 'Item', label: text('name'),
    fields: [{ key: 'code', label: 'Code', required: true, unique: true }, { key: 'name', label: 'Name', required: true }, { key: 'unit', label: 'Unit', required: true }, { key: 'unitPrice', label: 'Unit price', type: 'number', required: true }],
    cols: () => [{ key: 'code', label: 'Code', render: (r) => <span className="num font-medium">{text('code')(r)}</span>, sort: text('code') }, { key: 'name', label: 'Name', render: text('name'), sort: text('name') }, { key: 'unit', label: 'Unit', render: text('unit') }, { key: 'price', label: 'Unit price', align: 'right', render: (r) => peso(Number(r.unitPrice), true), sort: (r) => Number(r.unitPrice) }],
    inUse: (db, r) => [...db.prs, ...db.pos].flatMap((d) => d.lines).filter((l) => l.itemId === r.id).length + db.materials.flatMap((m) => m.items).filter((i) => i.itemId === r.id).length,
  },
}

export function MasterData({ page }: { page: string }) {
  const m = MASTERS[page]!
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<{ row?: Row } | null>(null)
  const [del, setDel] = useState<Row | null>(null)
  const [importing, setImporting] = useState(false)
  const rows = (db[m.table] as unknown as Row[]).filter((r) => !r.archived)
  const needle = q.trim().toLowerCase()
  const shown = rows.filter((r) => !needle || m.fields.some((f) => String(r[f.key] ?? '').toLowerCase().includes(needle)))
  const actions: Col<Row> = { key: 'act', label: 'Actions', render: (r) => (
    <span className="flex gap-1">
      {can('pre_data_setup.edit') && <IconBtn label={`Edit ${m.label(r)}`} onClick={() => setEdit({ row: r })}><Pencil size={15} /></IconBtn>}
      {can('pre_data_setup.delete') && <IconBtn label={`Delete ${m.label(r)}`} onClick={() => setDel(r)}><Trash2 size={15} /></IconBtn>}
    </span>
  ) }
  const using = del && m.inUse ? m.inUse(db, del) : 0
  return (
    <div>
      <PageHead title={m.title} count={`${rows.length} records`}>
        <button type="button" className="btn" onClick={() => downloadCsv(`${m.table}.csv`, m.fields.map((f) => f.label), shown.map((r) => m.fields.map((f) => String(r[f.key] ?? ''))))}><Download size={15} aria-hidden />Export</button>
        {m.importable && can('pre_data_setup.create') && <button type="button" className="btn" onClick={() => setImporting(true)}><Upload size={15} aria-hidden />Import</button>}
        <NewButton onClick={() => setEdit({})} disabled={!can('pre_data_setup.create')} why="Needs the pre_data_setup.create permission">New {m.type.toLowerCase()}</NewButton>
      </PageHead>
      {!can('pre_data_setup.view') && <div className="mb-3"><Note tone="info">Your role has no master data permissions. Actions are hidden.</Note></div>}
      <Toolbar><SearchBox value={q} onChange={setQ} label={`Search ${m.title.toLowerCase()}`} /></Toolbar>
      <Table label={m.title} rows={shown} cols={[...m.cols(db), actions]} rowKey={(r) => r.id} />
      {edit && <MasterForm m={m} row={edit.row} onClose={() => setEdit(null)} />}
      {importing && <ImportSheet m={m} onClose={() => setImporting(false)} />}
      <Ask open={!!del} onClose={() => setDel(null)} title={using ? `${del && m.label(del)} is in use` : `Delete ${del && m.label(del)}?`} body={using ? `${using} records still point to it. Change those first.` : 'This cannot be undone.'} confirm={using ? 'OK' : 'Delete'} danger={!using}
        onConfirm={() => {
          if (del && !using) {
            commit({ action: 'delete', type: m.type, refId: del.id, ref: m.label(del), old: Object.fromEntries(m.fields.map((f) => [f.key, del[f.key]])), new: null }, (d) => { (d as unknown as Record<string, Row[]>)[m.table] = (d[m.table] as unknown as Row[]).filter((x) => x.id !== del.id) })
            toast(`${m.label(del)} deleted`)
          }
          setDel(null)
        }} />
    </div>
  )
}

function MasterForm({ m, row, onClose }: { m: Master; row?: Row; onClose: () => void }) {
  const { db } = useSession()
  const [d, setD] = useState<Row>(() => row ? structuredClone(row) : { id: uid(m.table.slice(0, 3)), ...Object.fromEntries(m.fields.map((f) => [f.key, f.type === 'check' ? false : ''])), ...(m.table === 'customers' ? { subsidiaries: [] } : {}) })
  const [e, setE] = useState<Record<string, string>>({})
  const [sub, setSub] = useState('')
  const rows = db[m.table] as unknown as Row[]
  const save = () => {
    const x: Record<string, string> = {}
    for (const f of m.fields) {
      const v = d[f.key]
      if (f.required && String(v ?? '').trim() === '') x[f.key] = `${f.label} is required.`
      if (f.type === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v))) x[f.key] = 'Enter a valid email address.'
      if (f.type === 'number' && v !== '' && !(Number(v) >= 0)) x[f.key] = `${f.label} must be zero or more.`
      if (f.unique && v && rows.some((r) => r.id !== d.id && String(r[f.key]).trim().toLowerCase() === String(v).trim().toLowerCase())) x[f.key] = `Another record already has this ${f.label.toLowerCase()}.`
      if (f.key === 'tin' && v && !/^\d{3}-\d{3}-\d{3}-\d{3}$/.test(String(v))) x[f.key] = 'Use the format 000-000-000-000.'
    }
    setE(x)
    if (Object.keys(x).length) return
    const clean = { ...d, ...Object.fromEntries(m.fields.filter((f) => f.type === 'number').map((f) => [f.key, Number(d[f.key])])) }
    commit({ action: row ? 'update' : 'create', type: m.type, refId: d.id, ref: m.label(clean), old: row ? Object.fromEntries(m.fields.map((f) => [f.key, row[f.key]])) : null, new: Object.fromEntries(m.fields.map((f) => [f.key, clean[f.key]])) }, (db2) => {
      const list = db2[m.table] as unknown as Row[]
      const i = list.findIndex((r) => r.id === d.id)
      if (i >= 0) list[i] = clean
      else list.push(clean)
    })
    toast(`${m.label(clean)} saved`)
    onClose()
  }
  const subs = (d.subsidiaries as { id: string; name: string }[] | undefined) ?? []
  return (
    <Sheet open title={row ? `Edit ${m.label(row)}` : `New ${m.type.toLowerCase()}`} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Save</button></>}>
      <div className="grid gap-4">
        {m.fields.map((f) => f.type === 'check' ? (
          <label key={f.key} className="inline-flex min-h-9 items-center gap-2"><input type="checkbox" checked={!!d[f.key]} onChange={(ev) => setD({ ...d, [f.key]: ev.target.checked })} className="size-4 accent-[rgb(var(--ink))]" />{f.label}</label>
        ) : (
          <Field key={f.key} label={f.label} required={f.required} error={e[f.key]} hint={f.hint}>
            {(p) => f.type === 'select'
              ? <Picker {...p} value={String(d[f.key] ?? '')} onChange={(ev) => setD({ ...d, [f.key]: ev.target.value })} className="input"><option value="">Select…</option>{f.options!(db).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Picker>
              : <input {...p} type={f.type === 'number' ? 'text' : f.type ?? 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} value={String(d[f.key] ?? '')} onChange={(ev) => setD({ ...d, [f.key]: ev.target.value })} className={f.type === 'number' ? 'input num' : 'input'} />}
          </Field>
        ))}
        {m.table === 'customers' && (
          <section aria-label="Subsidiaries" className="rounded-box border border-line bg-card p-3">
            <h3 className="font-semibold">Subsidiaries</h3>
            <p className="mb-2 text-xs text-mute">Plants or sites under this customer. Projects can name one.</p>
            <ul className="mb-2 flex flex-wrap gap-2">
              {subs.map((s) => <li key={s.id} className="inline-flex items-center gap-1 rounded-full bg-side py-1 pl-3 pr-1 text-sm">{s.name}<button type="button" aria-label={`Remove ${s.name}`} onClick={() => { if (db.projects.some((p) => p.subsidiaryId === s.id)) { toast(`${s.name} is used by a project`); return } setD({ ...d, subsidiaries: subs.filter((k) => k.id !== s.id) }) }} className="grid size-6 place-items-center rounded-full hover:bg-card"><X size={12} /></button></li>)}
              {subs.length === 0 && <li className="text-sm text-mute">None yet.</li>}
            </ul>
            <div className="flex gap-2"><input aria-label="New subsidiary" placeholder="Add a subsidiary" value={sub} onChange={(ev) => setSub(ev.target.value)} className="input" /><button type="button" className="btn" aria-label="Add subsidiary" onClick={() => { if (sub.trim()) { setD({ ...d, subsidiaries: [...subs, { id: uid('sub'), name: sub.trim() }] }); setSub('') } }}><Plus size={16} /></button></div>
          </section>
        )}
      </div>
    </Sheet>
  )
}

/** Staged import: upload, review, then commit or discard (report section 3, bulk import). */
function ImportSheet({ m, onClose }: { m: Master; onClose: () => void }) {
  const { db } = useSession()
  const file = useRef<HTMLInputElement>(null)
  const [staged, setStaged] = useState<{ row: Row; errors: string[] }[] | null>(null)
  const [discard, setDiscard] = useState(false)
  const fields = m.fields
  const template = () => downloadCsv(`${m.table}-template.csv`, fields.map((f) => f.key), [fields.map((f) => (f.type === 'check' ? 'yes' : ''))])
  const parse = async (f: File) => {
    const raw = (await f.text()).replace(/^\uFEFF/, '')
    const lines = raw.split(/\r?\n/).filter((l) => l.trim())
    const split = (l: string) => { const out: string[] = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = '' } else cur += ch } out.push(cur); return out.map((s) => s.trim()) }
    const head = split(lines[0] ?? '')
    const existing = db[m.table] as unknown as Row[]
    const seen = new Set<string>()
    setStaged(lines.slice(1, 501).map((l) => {
      const cells = split(l)
      const row: Row = { id: uid(m.table.slice(0, 3)), ...(m.table === 'customers' ? { subsidiaries: [] } : {}) }
      const errors: string[] = []
      for (const fd of fields) {
        const i = head.indexOf(fd.key)
        const v = i >= 0 ? cells[i] ?? '' : ''
        row[fd.key] = fd.type === 'check' ? /^(y|yes|true|1)$/i.test(v) : v
        if (fd.required && !v) errors.push(`${fd.label} is missing`)
        if (fd.type === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) errors.push('Email is not valid')
        if (fd.unique && v) {
          const k = v.toLowerCase()
          if (existing.some((r) => String(r[fd.key]).toLowerCase() === k)) errors.push(`${fd.label} already exists`)
          if (seen.has(`${fd.key}:${k}`)) errors.push(`${fd.label} repeats in the file`)
          seen.add(`${fd.key}:${k}`)
        }
      }
      return { row, errors }
    }))
    const dropped = lines.length - 1 - 500
    if (dropped > 0) toast(`Only the first 500 rows were read. ${dropped} more were left out, so split the file.`)
  }
  const good = staged?.filter((s) => !s.errors.length) ?? []
  return (
    <Sheet open wide title={`Import ${m.title.toLowerCase()}`} sub="Upload, review, then commit or discard" onClose={onClose}
      footer={staged ? <><button type="button" className="btn-danger mr-auto" onClick={() => setDiscard(true)}>Discard batch</button><button type="button" className="btn-main" disabled={!good.length} onClick={() => {
        commit({ action: 'import', type: m.type, refId: uid('imp'), ref: `${good.length} rows`, old: null, new: { committed: good.length, skipped: staged.length - good.length } }, (d) => { (d[m.table] as unknown as Row[]).push(...good.map((s) => s.row)) })
        toast(`${good.length} ${m.title.toLowerCase()} imported`)
        onClose()
      }}>Commit {good.length} rows</button></> : undefined}>
      {!staged ? (
        <div className="grid gap-4">
          <Note tone="info">Use the template so the columns match. Rows with problems are shown and skipped. Nothing is saved until you commit.</Note>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={template}><Download size={15} aria-hidden />Download template</button>
            <button type="button" className="btn-main" onClick={() => file.current?.click()}><Upload size={15} aria-hidden />Choose CSV file</button>
            <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" aria-label="CSV file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void parse(f) }} />
          </div>
          <p className="text-sm text-mute">Columns: <span className="num">{fields.map((f) => f.key).join(', ')}</span></p>
        </div>
      ) : staged.length === 0 ? <Empty>The file has no rows.</Empty> : (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2"><Chip tone="good">{good.length} ready</Chip>{staged.length - good.length > 0 && <Chip tone="late">{staged.length - good.length} with problems</Chip>}</div>
          <div className="relative overflow-x-auto rounded-box border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-line">{fields.slice(0, 4).map((f) => <th key={f.key} className="th">{f.label}</th>)}<th className="th">Check</th></tr></thead>
              <tbody>{staged.map((s) => <tr key={s.row.id} className="border-b border-line last:border-0">{fields.slice(0, 4).map((f) => <td key={f.key} className="td">{String(s.row[f.key] ?? '')}</td>)}<td className="td">{s.errors.length ? <span className="text-late">{s.errors.join('. ')}</span> : <span className="text-good">Ready</span>}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}
      <Ask open={discard} title="Discard this batch?" body="Nothing from the file is saved." confirm="Discard" danger onClose={() => setDiscard(false)} onConfirm={() => { setDiscard(false); setStaged(null) }} />
    </Sheet>
  )
}

export const MASTER_PAGES = Object.keys(MASTERS)
