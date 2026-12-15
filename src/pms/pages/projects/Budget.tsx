// The last step of the project form: budget lines, each with its account and cost center.
import { Pencil, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '../../../lib'
import { ACCOUNT_TYPE_ORDER, BUDGET_GROUPS, DEPARTMENT_GROUPS, type BudgetLine, type CapOp } from '../../model'
import { actualsByLine, budgetHealth, peso, sum, type Errors } from '../../rules'
import { nameOf, uid } from '../../store'
import { Field, Note, Status, Tile, IconBtn } from '../../ui'
import Picker from '../../../components/Picker'
import type { StepProps } from './Steps'

function PickList<T extends { id: string }>({ label, items, group, groupOrder, text, value, onPick, error }: { label: string; items: T[]; group: (x: T) => string; groupOrder: readonly string[]; text: (x: T) => string; value: string; onPick: (id: string) => void; error?: string }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const found = items.filter((x) => text(x).toLowerCase().includes(needle)).slice(0, 30)
  const groups = [...groupOrder, ...new Set(found.map(group).filter((g) => !groupOrder.includes(g)))].map((g) => [g, found.filter((x) => group(x) === g)] as const).filter(([, l]) => l.length)
  const chosen = items.find((x) => x.id === value)
  return (
    <div>
      <p className="label">{label} <span className="text-late">*</span></p>
      {chosen ? (
        <div className="flex min-h-9 items-center justify-between gap-2 rounded-box border border-ink bg-card px-3 py-2">
          <span className="min-w-0 truncate">{text(chosen)}</span>
          <button type="button" onClick={() => onPick('')} className="text-sm font-medium text-mute hover:text-ink">Change</button>
        </div>
      ) : (
        <div className={cn('rounded-box border bg-card', error ? 'border-late' : 'border-field')}>
          <div className="relative border-b border-line">
            <Search size={14} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input type="search" aria-label={`Search ${label.toLowerCase()}`} placeholder="Search code or name" value={q} onChange={(e) => setQ(e.target.value)} className="ctl w-full rounded-t-box bg-transparent pl-8 pr-3 outline-none max-md:text-base" />
          </div>
          <div role="listbox" aria-label={label} className="max-h-48 overflow-y-auto p-1">
            {groups.map(([g, list]) => (
              <div key={g} role="group" aria-label={g}>
                <p className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-mute">{g}</p>
                {list.map((x) => <button key={x.id} type="button" role="option" aria-selected={false} onClick={() => { onPick(x.id); setQ('') }} className="block w-full truncate rounded-mark px-2 py-2 text-left text-sm hover:bg-side">{text(x)}</button>)}
              </div>
            ))}
            {!found.length && <p className="px-2 py-3 text-center text-sm text-mute">No match</p>}
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-sm text-late">{error}</p>}
    </div>
  )
}

export function StepBudget({ d, set, e, db, view, projectId }: StepProps & { view: boolean; projectId?: string }) {
  const [line, setLine] = useState<{ categoryId: string; accountId: string; costCenterId: string; capop: CapOp | ''; amount: string }>({ categoryId: '', accountId: '', costCenterId: '', capop: '', amount: '' })
  const [err, setErr] = useState<Errors>({})
  const [editing, setEditing] = useState<{ id: string; value: string; error: string } | null>(null)
  const actuals = useMemo(() => actualsByLine(db), [db])
  const chain = (accountId: string) => db.woAccounts.find((w) => w.id === db.accounts.find((a) => a.id === accountId)?.woAccountId)?.categoryId
  const accounts = db.accounts.filter((a) => chain(a.id) === line.categoryId)

  const addLine = () => {
    const x: Errors = {}
    if (!line.categoryId) x.categoryId = 'Work order category is required.'
    if (!line.accountId) x.accountId = 'Chart of account is required.'
    if (!line.costCenterId) x.costCenterId = 'Cost center is required.'
    if (!line.capop) x.capop = 'Category is required.'
    if (line.amount.trim() === '' || isNaN(Number(line.amount))) x.amount = 'Enter a valid amount.'
    else if (Number(line.amount) < 0) x.amount = 'Amount cannot be negative.'
    if (!d.woType) x.amount = 'Work order type is required.'
    if (!d.paymentTerms) x.amount = 'Payment terms is required.'
    if (!x.amount && d.budgets.some((b) => b.categoryId === line.categoryId && b.accountId === line.accountId && b.costCenterId === line.costCenterId && b.capop === line.capop)) x.amount = 'This line already exists. Change its amount instead.'
    setErr(x)
    if (Object.keys(x).length) return
    set({ budgets: [...d.budgets, { id: uid('bud'), categoryId: line.categoryId, accountId: line.accountId, costCenterId: line.costCenterId, capop: line.capop as CapOp, amount: Number(line.amount) }] })
    setLine({ categoryId: line.categoryId, accountId: '', costCenterId: '', capop: line.capop, amount: '' })
  }
  const commitEdit = () => {
    if (!editing) return
    const v = editing.value.trim()
    if (v === '' || isNaN(Number(v))) return setEditing({ ...editing, error: 'Enter a valid amount.' })
    if (Number(v) < 0) return setEditing({ ...editing, error: 'Amount cannot be negative.' })
    set({ budgets: d.budgets.map((b) => (b.id === editing.id ? { ...b, amount: Number(v) } : b)) })
    setEditing(null)
  }

  const total = sum(d.budgets, (b) => b.amount)
  const capex = sum(d.budgets.filter((b) => b.capop === 'CapEx'), (b) => b.amount)
  const spent = sum(d.budgets, (b) => actuals.get(b.id) ?? 0)
  const cat = (b: BudgetLine) => db.categories.find((c) => c.id === b.categoryId)
  const grouped = BUDGET_GROUPS.map((g) => {
    const lines = d.budgets.filter((b) => cat(b)?.group === g)
    const cats = [...new Set(lines.map((b) => b.categoryId))].map((cid) => ({ cid, lines: lines.filter((b) => b.categoryId === cid) }))
    return { g, lines, cats }
  }).filter((x) => x.lines.length)

  return (
    <div className="grid gap-5">
      <div className={cn('grid gap-3', view && projectId ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-3')}>
        <Tile label="Total" value={peso(total)} />
        <Tile label="CapEx" value={peso(capex)} />
        <Tile label="OpEx" value={peso(total - capex)} />
        {view && projectId && <Tile label="Spent" value={peso(spent)} note="Approved cost entries" />}
        {view && projectId && <Tile label="Remaining" value={peso(total - spent)} tone={total - spent < 0 ? 'late' : undefined} />}
      </div>
      {!view && (
        <section aria-label="Add a budget line" className="rounded-box border border-line bg-card p-3 sm:p-4">
          <h3 className="mb-3 font-semibold">Add a budget line</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Work Order Category" required error={err.categoryId}>
              {(p) => (
                <Picker {...p} value={line.categoryId} onChange={(ev) => setLine({ ...line, categoryId: ev.target.value, accountId: '' })} className="input">
                  <option value="">Select…</option>
                  {BUDGET_GROUPS.map((g) => <optgroup key={g} label={g}>{db.categories.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
                </Picker>
              )}
            </Field>
            <Field label="Category" required error={err.capop}>
              {(p) => <Picker {...p} value={line.capop} onChange={(ev) => setLine({ ...line, capop: ev.target.value as CapOp })} className="input"><option value="">Select…</option><option>CapEx</option><option>OpEx</option></Picker>}
            </Field>
            {line.categoryId ? (
              <PickList label="Chart of Account" items={accounts} group={(a) => a.type} groupOrder={ACCOUNT_TYPE_ORDER} text={(a) => `${a.code} ${a.name}`} value={line.accountId} onPick={(v) => setLine({ ...line, accountId: v })} error={err.accountId} />
            ) : <div><p className="label">Chart of Account <span className="text-late">*</span></p><p className={cn('rounded-box border border-dashed px-3 py-3 text-sm text-mute', err.accountId ? 'border-late' : 'border-silver')}>Pick a work order category first.</p>{err.accountId && <p className="mt-1 text-sm text-late">{err.accountId}</p>}</div>}
            <PickList label="Cost Center" items={db.costCenters} group={(c) => c.department} groupOrder={DEPARTMENT_GROUPS} text={(c) => `${c.code} ${c.name}`} value={line.costCenterId} onPick={(v) => setLine({ ...line, costCenterId: v })} error={err.costCenterId} />
            <Field label="Amount" required error={err.amount}>
              {(p) => <input {...p} inputMode="decimal" value={line.amount} onChange={(ev) => setLine({ ...line, amount: ev.target.value })} className="input num" placeholder="0.00" />}
            </Field>
            <div className="flex items-end"><button type="button" className="btn-main w-full md:w-auto" onClick={addLine}>Add to budget</button></div>
          </div>
        </section>
      )}
      {e.budgets && <Note tone="late">{e.budgets}</Note>}
      {grouped.length === 0 ? <p className="rounded-box border border-dashed border-silver px-4 py-8 text-center text-mute">No budget lines yet.</p> : grouped.map(({ g, lines, cats }) => (
        <section key={g} aria-label={g} className="rounded-box border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line px-3 py-2"><h3 className="font-semibold">{g}</h3><span className="num font-semibold">{peso(sum(lines, (b) => b.amount))}</span></div>
          {cats.map(({ cid, lines: ls }) => (
            <div key={cid} className="border-b border-line px-3 py-2 last:border-0">
              <div className="flex items-center justify-between text-sm"><span className="font-medium">{nameOf.category(db, cid)}</span><span className="num text-mute">Subtotal {peso(sum(ls, (b) => b.amount))}</span></div>
              <ul className="mt-1">
                {ls.map((b) => {
                  const spentLine = actuals.get(b.id) ?? 0
                  const h = budgetHealth(b.amount, spentLine, db.settings)
                  return (
                    <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                      <span className="min-w-0 flex-1"><span className="block truncate">{nameOf.account(db, b.accountId)}</span><span className="text-xs text-mute">{nameOf.cc(db, b.costCenterId)} · {b.capop}</span></span>
                      {view && projectId && <span className="flex items-center gap-2"><span className="num text-xs text-mute">Spent {peso(spentLine)}</span><Status s={h} /></span>}
                      {editing?.id === b.id ? (
                        <span className="flex items-center gap-1">
                          <input aria-label="Amount" autoFocus inputMode="decimal" value={editing.value} aria-invalid={!!editing.error} onChange={(ev) => setEditing({ ...editing, value: ev.target.value, error: '' })} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commitEdit() } if (ev.key === 'Escape') setEditing(null) }} className="input num w-32" />
                          <button type="button" className="btn" onClick={commitEdit}>Save</button>
                          {editing.error && <span className="w-full text-right text-late">{editing.error}</span>}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <span className="num font-medium">{peso(b.amount)}</span>
                          {!view && <IconBtn label="Change amount" onClick={() => setEditing({ id: b.id, value: String(b.amount), error: '' })}><Pencil size={14} /></IconBtn>}
                          {!view && (db.entries.some((x) => x.budgetId === b.id)
                            ? <span className="text-xs text-mute" title="It has cost entries">In use</span>
                            : <IconBtn label="Remove line" onClick={() => set({ budgets: d.budgets.filter((x) => x.id !== b.id) })}><Trash2 size={14} /></IconBtn>)}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
