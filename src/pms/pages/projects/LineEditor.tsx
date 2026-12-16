// The budget line editor: a panel from the right on a desktop, the full screen on a phone. Accounts follow the work
// order category; accounts and cost centers are searched by code or name. "Add & add another" keeps the panel open
// for the next line, keeping the category, cost center and expense type and clearing the account and amount.
import { useRef, useState } from 'react'
import { cn } from '../../../lib'
import { ACCOUNT_TYPE_ORDER, BUDGET_GROUPS, DEPARTMENT_GROUPS, type BudgetLine, type CapOp, type Db } from '../../model'
import { peso, type Draft, type Errors } from '../../rules'
import { uid } from '../../store'
import { Field, Note, Sheet } from '../../ui'
import Picker from '../../../components/Picker'
import { signed } from './BudgetParts'

type Line = { categoryId: string; accountId: string; costCenterId: string; capop: CapOp | ''; amount: string }
const empty: Line = { categoryId: '', accountId: '', costCenterId: '', capop: '', amount: '' }

/** The work order category an account belongs to, through its work order account. */
export const categoryOfAccount = (db: Db, accountId: string) => db.woAccounts.find((w) => w.id === db.accounts.find((a) => a.id === accountId)?.woAccountId)?.categoryId

/** The checks the old budget step ran on a new line, plus the same duplicate rule when a line is changed. */
export function checkLine(line: Line, d: Draft, self?: string): Errors {
  const x: Errors = {}
  if (!line.categoryId) x.categoryId = 'Work order category is required.'
  if (!line.accountId) x.accountId = 'Chart of account is required.'
  if (!line.costCenterId) x.costCenterId = 'Cost center is required.'
  if (!line.capop) x.capop = 'Expense type is required.'
  if (line.amount.trim() === '' || isNaN(Number(line.amount))) x.amount = 'Enter a valid amount.'
  else if (Number(line.amount) < 0) x.amount = 'Amount cannot be negative.'
  if (!d.woType) x.amount = 'Work order type is required.'
  if (!d.paymentTerms) x.amount = 'Payment terms is required.'
  if (!x.amount && d.budgets.some((b) => b.id !== self && b.categoryId === line.categoryId && b.accountId === line.accountId && b.costCenterId === line.costCenterId && b.capop === line.capop)) x.amount = 'This line already exists. Change its amount instead.'
  return x
}

export function LineEditor({ d, set, db, line: start, saved, inUse, onClose }: { d: Draft; set: (c: Partial<Draft>) => void; db: Db; line?: BudgetLine; saved?: BudgetLine; inUse: boolean; onClose: () => void }) {
  const [line, setLine] = useState<Line>(start ? { ...start, amount: String(start.amount) } : empty)
  const [err, setErr] = useState<Errors>({})
  const [added, setAdded] = useState(0)
  const [kept, setKept] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const put = (c: Partial<Line>) => { setLine((l) => ({ ...l, ...c })); setErr((e) => { const n = { ...e }; Object.keys(c).forEach((k) => delete n[k]); return n }) }
  const accounts = db.accounts.filter((a) => categoryOfAccount(db, a.id) === line.categoryId)
  const locked = !!start && inUse
  const reads = line.amount.trim() === '' || isNaN(Number(line.amount)) ? null : Number(line.amount)

  const save = (again: boolean) => {
    const x = checkLine(line, d, start?.id)
    setErr(x)
    if (Object.keys(x).length) return
    const next: BudgetLine = { id: start?.id ?? uid('bud'), categoryId: line.categoryId, accountId: line.accountId, costCenterId: line.costCenterId, capop: line.capop as CapOp, amount: Number(line.amount) }
    set({ budgets: start ? d.budgets.map((b) => (b.id === start.id ? next : b)) : [...d.budgets, next] })
    if (!again) return onClose()
    setAdded((n) => n + 1)
    setKept(true)
    setLine({ ...line, accountId: '', amount: '' })
    // The account is the next thing to choose; the picker opens on Enter or a click.
    requestAnimationFrame(() => box.current?.querySelectorAll<HTMLElement>('button[role=combobox]')[1]?.focus())
  }

  const title = start ? 'Edit budget line' : 'Add budget line'
  return (
    <Sheet open title={title} sub={added ? `${added} line${added === 1 ? '' : 's'} added. The total updates as you go.` : 'Every field is required.'} onClose={onClose}
      footer={start ? (
        <><button type="button" className="btn mr-auto" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={() => save(false)}>Save line</button></>
      ) : (
        <><button type="button" className="btn mr-auto" onClick={onClose}>{added ? 'Done' : 'Cancel'}</button><button type="button" className="btn" onClick={() => save(true)}>Add &amp; add another</button><button type="button" className="btn-main" onClick={() => save(false)}>Add line</button></>
      )}>
      <div ref={box} data-line-editor className="grid gap-6">
        {locked && <Note tone="info">This line has cost entries. Only its amount can change.</Note>}
        {kept && !start && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-box bg-side px-4 py-3 text-sm">
            <span>Kept for the next line: category, cost center and expense type.</span>
            <button type="button" className="font-medium underline underline-offset-4" onClick={() => { setLine(empty); setKept(false) }}>Start blank</button>
          </p>
        )}
        <Field label="Amount" required error={err.amount}>
          {(p) => (
            <div className="rounded-box border border-line bg-paper/70 p-4">
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl text-mute">₱</span>
                <input {...p} inputMode="decimal" autoComplete="off" value={line.amount} onChange={(ev) => put({ amount: ev.target.value })} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); save(!start) } }} className="input num h-14 pl-10 text-right text-2xl font-semibold" placeholder="0.00" />
              </div>
              <div className="num mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-mute" aria-live="polite">
                <span>{reads === null ? 'Type the amount in pesos.' : `Reads as ${peso(reads, true)}`}</span>
                {saved && reads !== null && reads !== saved.amount && <span className="bud-note">Saved {peso(saved.amount, true)} <span className="ml-1 rounded-full bg-accent-bg px-2 py-1 font-medium text-accent">{signed(reads - saved.amount)}</span></span>}
              </div>
            </div>
          )}
        </Field>
        <Field label="Work Order Category" required error={err.categoryId}>
          {(p) => (
            <Picker {...p} disabled={locked} value={line.categoryId} onChange={(ev) => put({ categoryId: ev.target.value, accountId: categoryOfAccount(db, line.accountId) === ev.target.value ? line.accountId : '' })} className="input">
              <option value="">Select…</option>
              {BUDGET_GROUPS.map((g) => <optgroup key={g} label={g}>{db.categories.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
            </Picker>
          )}
        </Field>
        <section aria-labelledby="line-accounting" className="grid gap-5 border-t border-line pt-6">
          <h3 id="line-accounting" className="text-sm font-semibold">Accounting</h3>
          <Field label="Chart of Account" required error={err.accountId} hint={line.categoryId ? `${accounts.length} account${accounts.length === 1 ? '' : 's'} in this category. Search by code or name.` : 'Pick a work order category first. Accounts are listed by category.'}>
            {(p) => (
              <Picker {...p} search disabled={locked || !line.categoryId} value={line.accountId} onChange={(ev) => put({ accountId: ev.target.value })} className="input">
                <option value="">{line.categoryId ? 'Select…' : 'Pick a category first'}</option>
                {ACCOUNT_TYPE_ORDER.map((t) => { const list = accounts.filter((a) => a.type === t); return list.length ? <optgroup key={t} label={t}>{list.map((a) => <option key={a.id} value={a.id}>{`${a.code} · ${a.name}`}</option>)}</optgroup> : null })}
              </Picker>
            )}
          </Field>
          <Field label="Cost Center" required error={err.costCenterId} hint="Search by code or name.">
            {(p) => (
              <Picker {...p} search disabled={locked} value={line.costCenterId} onChange={(ev) => put({ costCenterId: ev.target.value })} className="input">
                <option value="">Select…</option>
                {DEPARTMENT_GROUPS.map((g) => { const list = db.costCenters.filter((c) => c.department === g); return list.length ? <optgroup key={g} label={g}>{list.map((c) => <option key={c.id} value={c.id}>{`${c.code} · ${c.name}`}</option>)}</optgroup> : null })}
              </Picker>
            )}
          </Field>
          <fieldset disabled={locked}>
            <legend className="label">Expense Type <span className="text-late">*</span></legend>
            <div role="radiogroup" aria-label="Expense type" className={cn('inline-flex rounded-box border bg-card p-1', err.capop ? 'border-late' : 'border-line')}>
              {(['CapEx', 'OpEx'] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={line.capop === c} onClick={() => put({ capop: c })}
                  className={cn('ctl rounded-inset px-4 text-sm font-medium transition-colors', line.capop === c ? (c === 'CapEx' ? 'bg-capex-bg text-capex' : 'bg-opex-bg text-opex') : 'text-mute hover:text-ink')}>{c}</button>
              ))}
            </div>
            {err.capop && <p className="mt-1 text-sm text-late">{err.capop}</p>}
          </fieldset>
        </section>
      </div>
    </Sheet>
  )
}
