// Budget: one table of lines under one strip of totals. Lines are added and changed in the line editor; totals follow
// every change. A line with cost entries keeps its place: it cannot be removed, only its amount changed.
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '../../../lib'
import { type BudgetLine, type Db } from '../../model'
import { actualsByLine, budgetHealth, peso, sum } from '../../rules'
import { IconBtn, Note, Status } from '../../ui'
import { LineEditor } from './LineEditor'
import type { StepProps } from './Steps'

const code = (x?: { code: string; name: string }) => (x ? `${x.code} · ${x.name}` : '—')

export function Budget({ d, set, e, db, view, projectId }: StepProps & { view: boolean; projectId?: string }) {
  const [editor, setEditor] = useState<{ id?: string } | null>(null)
  const actuals = useMemo(() => actualsByLine(db), [db])
  const used = (b: BudgetLine) => db.entries.some((x) => x.budgetId === b.id)
  const total = sum(d.budgets, (b) => b.amount)
  const capex = sum(d.budgets.filter((b) => b.capop === 'CapEx'), (b) => b.amount)
  const spent = sum(d.budgets, (b) => actuals.get(b.id) ?? 0)
  const money = view && !!projectId
  const row = (b: BudgetLine) => ({
    category: db.categories.find((c) => c.id === b.categoryId),
    account: code(db.accounts.find((a) => a.id === b.accountId)),
    cc: code(db.costCenters.find((c) => c.id === b.costCenterId)),
  })
  const editing = editor?.id ? d.budgets.find((b) => b.id === editor.id) : undefined
  const tools = (b: BudgetLine) => view ? null : (
    <span className="flex justify-end gap-1">
      <IconBtn label={`Edit ${row(b).account}`} onClick={() => setEditor({ id: b.id })}><Pencil size={14} /></IconBtn>
      {used(b) ? <span className="grid min-w-9 place-items-center text-xs text-mute" title="It has cost entries, so it stays">In use</span>
        : <IconBtn label={`Remove ${row(b).account}`} onClick={() => set({ budgets: d.budgets.filter((x) => x.id !== b.id) })}><Trash2 size={14} /></IconBtn>}
    </span>
  )

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line pb-5">
        <dl className="flex flex-wrap gap-x-8 gap-y-2" aria-label="Budget totals">
          {[['Total', total], ['CapEx', capex], ['OpEx', total - capex], ...(money ? [['Spent', spent], ['Remaining', total - spent]] as const : [])].map(([label, n], i) => (
            <div key={label}><dt className="text-xs text-mute">{label}</dt><dd className={cn('num', i === 0 ? 'text-xl font-semibold' : 'pt-1 text-base font-medium', label === 'Remaining' && Number(n) < 0 && 'text-late')}>{peso(Number(n), true)}</dd></div>
          ))}
        </dl>
        {!view && <button type="button" className="btn ml-auto" onClick={() => setEditor({})}><Plus size={15} aria-hidden />Add line</button>}
      </div>
      {e.budgets && <div data-error tabIndex={-1} className="outline-none"><Note tone="late">{e.budgets}</Note></div>}

      {d.budgets.length === 0 ? <p className="text-sm text-mute">No budget lines yet. Add line opens the line editor.</p> : (
        <>
          <table className="w-full border-collapse text-sm max-md:hidden">
            <caption className="sr-only">Budget lines</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-mute">
                <th scope="col" className="py-3 pr-4 font-medium">Work order category</th>
                <th scope="col" className="py-3 pr-4 font-medium">Chart of account</th>
                <th scope="col" className="py-3 pr-4 font-medium">Cost center</th>
                <th scope="col" className="py-3 pr-4 font-medium">Expense type</th>
                {money && <th scope="col" className="py-3 pr-4 font-medium">Spent</th>}
                <th scope="col" className="py-3 text-right font-medium">Amount</th>
                {!view && <th scope="col" className="w-px py-3"><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {d.budgets.map((b) => {
                const r = row(b)
                return (
                  <tr key={b.id} className="border-b border-line/70 transition-colors hover:bg-paper/60">
                    <td className="py-4 pr-4"><span className="block font-medium">{r.category?.name ?? '—'}</span><span className="text-xs text-mute">{r.category?.group}</span></td>
                    <td className="num py-4 pr-4">{r.account}</td>
                    <td className="num py-4 pr-4">{r.cc}</td>
                    <td className="py-4 pr-4">{b.capop}</td>
                    {money && <td className="py-4 pr-4"><span className="flex items-center gap-2"><span className="num text-xs text-mute">{peso(actuals.get(b.id) ?? 0, true)}</span><Status s={budgetHealth(b.amount, actuals.get(b.id) ?? 0, db.settings)} /></span></td>}
                    <td className="num whitespace-nowrap py-4 text-right font-medium">{peso(b.amount, true)}</td>
                    {!view && <td className="py-4 pl-3">{tools(b)}</td>}
                  </tr>
                )
              })}
            </tbody>
          </table>

          <ul aria-label="Budget lines" className="divide-y divide-line md:hidden">
            {d.budgets.map((b) => {
              const r = row(b)
              return (
                <li key={b.id} className="flex items-start gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="num text-xl font-semibold">{peso(b.amount, true)}</p>
                    <p className="num mt-1 text-sm">{r.account}</p>
                    <p className="num mt-1 text-xs text-mute">{r.category?.name} · {r.cc} · {b.capop}</p>
                  </div>
                  {tools(b)}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {editor && <LineEditor d={d} set={set} db={db as Db} line={editing} inUse={!!editing && used(editing)} onClose={() => setEditor(null)} />}
    </div>
  )
}
