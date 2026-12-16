// Budget: an overview of the total and its CapEx and OpEx split, then a typeset ledger of lines. Lines are added
// and changed in the line editor, which marks the row it came from. In Edit, every line that differs from the saved
// project carries its pending change under the amount, and the overview carries the net change for the project.
// A line with cost entries keeps its place: it cannot be removed, only its amount changed.
import { ChevronDown, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '../../../lib'
import { type BudgetLine, type Db } from '../../model'
import { actualsByLine, budgetHealth, peso, sum } from '../../rules'
import { IconBtn, Note, Status } from '../../ui'
import { LineEditor } from './LineEditor'
import { InUse, ledgerOf, namesOf, Overview, PendingNote, pct, signed, TypePill } from './BudgetParts'
import type { StepProps } from './Steps'
import './budget.css'

const Code = ({ x }: { x?: { code: string; name: string } }) => x
  ? <><span className="num block text-xs font-medium tracking-wide text-mute">{x.code}</span><span className="block">{x.name}</span></>
  : <span className="text-mute">—</span>

export function Budget({ d, set, e, db, view, projectId }: StepProps & { view: boolean; projectId?: string }) {
  const [editor, setEditor] = useState<{ id?: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const actuals = useMemo(() => actualsByLine(db), [db])
  const used = (b: BudgetLine) => db.entries.some((x) => x.budgetId === b.id)
  const l = ledgerOf(d, db, projectId, view)
  const spent = sum(d.budgets, (b) => actuals.get(b.id) ?? 0)
  const money = view && !!projectId
  const editing = editor?.id ? d.budgets.find((b) => b.id === editor.id) : undefined
  const revert = (b: BudgetLine) => set({ budgets: d.budgets.map((x) => (x.id === b.id ? l.savedById.get(b.id)! : x)) })
  const restore = (b: BudgetLine) => set({ budgets: [...d.budgets, b] })
  const remove = (b: BudgetLine) => set({ budgets: d.budgets.filter((x) => x.id !== b.id) })

  // Edit, then undo or remove, always in the same three places so the eye finds them on every row.
  const tools = (b: BudgetLine) => {
    const n = namesOf(db, b)
    const c = l.change(b)
    return (
      <span className="flex justify-end gap-1">
        <IconBtn label={`Edit ${n.label}`} onClick={() => setEditor({ id: b.id })}><Pencil size={14} /></IconBtn>
        {c?.kind === 'changed' ? <IconBtn label={`Undo changes to ${n.label}`} onClick={() => revert(b)}><RotateCcw size={14} /></IconBtn> : <span aria-hidden className="size-9" />}
        {used(b) ? <span aria-hidden className="size-9" /> : <IconBtn label={`Remove ${n.label}`} onClick={() => remove(b)}><Trash2 size={14} /></IconBtn>}
      </span>
    )
  }
  const state = (b: BudgetLine) => {
    const c = l.change(b)
    return (
      <span className="flex flex-wrap items-center gap-1">
        {c?.kind === 'new' && <span className="rounded-full bg-accent-bg px-2 py-1 text-xs font-medium leading-none text-accent">New</span>}
        {c?.kind === 'changed' && <span className="rounded-full bg-accent-bg px-2 py-1 text-xs font-medium leading-none text-accent">Edited</span>}
        {used(b) && <InUse />}
      </span>
    )
  }
  const largestName = l.largest ? namesOf(db, l.largest).category?.name ?? '' : ''

  return (
    <div className="grid gap-8">
      <Overview l={l} money={money} spent={spent} largestName={largestName} />

      <section aria-labelledby="budget-lines" className="grid gap-4">
        <div className="flex items-center justify-between gap-3 bg-card max-md:sticky max-md:top-0 max-md:z-10 max-md:py-2">
          <h3 id="budget-lines" className="text-base font-semibold">Budget lines <span className="num ml-1 font-normal text-mute">{d.budgets.length}</span></h3>
          {!view && <button type="button" className="btn" onClick={() => setEditor({})}><Plus size={15} aria-hidden />Add budget line</button>}
        </div>
        {e.budgets && <div data-error tabIndex={-1} className="outline-none"><Note tone="late">{e.budgets}</Note></div>}

        {d.budgets.length === 0 ? <p className="rounded-box border border-dashed border-line px-4 py-6 text-center text-sm text-mute">No budget lines yet. Add budget line opens the line editor.</p> : (
          <>
            <table className="w-full border-collapse text-sm max-md:hidden">
              <caption className="sr-only">Budget lines</caption>
              <colgroup><col className="w-[26%]" /><col className="w-[20%]" /><col className="w-[17%]" /><col /><col />{money && <col />}<col /><col /></colgroup>
              <thead>
                <tr className="border-b border-line text-left text-xs text-mute">
                  <th scope="col" className="py-3 pl-4 pr-4 font-medium">Budget line</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Account</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Cost center</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Type</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Status</th>
                  {money && <th scope="col" className="py-3 pr-4 font-medium">Spent</th>}
                  <th scope="col" className="py-3 pr-2 text-right font-medium">Amount</th>
                  <th scope="col" className="w-px py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {d.budgets.map((b) => {
                  const n = namesOf(db, b)
                  const c = l.change(b)
                  const on = editing?.id === b.id
                  const top = l.largest?.id === b.id
                  return (
                    <tr key={b.id} data-pending={c ? '' : undefined} aria-current={on ? 'true' : undefined}
                      className={cn('bud-row border-b border-line/70 align-top', on ? '[&>td]:bg-accent-bg/50' : c ? '[&>td]:bg-accent-bg/20 hover:[&>td]:bg-accent-bg/30' : 'hover:[&>td]:bg-paper/70')}>
                      <td className="relative py-4 pl-4 pr-4">
                        {(on || c) && <span aria-hidden className="bud-accent absolute inset-y-3 left-0 w-1 rounded-full bg-accent" />}
                        <span className="block font-medium">{n.category?.name ?? '—'}</span>
                        <span className="text-xs text-mute">{n.category?.group}</span>
                      </td>
                      <td className="py-4 pr-4"><Code x={n.account} /></td>
                      <td className="py-4 pr-4"><Code x={n.cc} /></td>
                      <td className="py-4 pr-4"><TypePill t={b.capop} /></td>
                      <td className="py-4 pr-4">{state(b)}</td>
                      {money && <td className="py-4 pr-4"><span className="flex items-center gap-2"><span className="num text-xs text-mute">{peso(actuals.get(b.id) ?? 0, true)}</span><Status s={budgetHealth(b.amount, actuals.get(b.id) ?? 0, db.settings)} /></span></td>}
                      <td className="whitespace-nowrap py-4 pr-2 text-right">
                        <span className={cn('num block font-semibold', top && 'text-base')}>{peso(b.amount, true)}</span>
                        <PendingNote c={c} />
                        {!c && <span className="num mt-1 flex items-center justify-end gap-2 text-xs text-mute" title={`${pct(b.amount, l.total)}% of the total budget`}>
                          <span aria-hidden className="bud-bar flex h-1 w-12 overflow-hidden rounded-full bg-line"><span className={top ? 'bg-ink' : 'bg-silver'} style={{ width: `${l.largest ? (b.amount / l.largest.amount) * 100 : 0}%` }} /></span>
                          {top ? 'Largest · ' : ''}{pct(b.amount, l.total)}%
                        </span>}
                      </td>
                      <td className="py-3 pl-2 pr-2">{!view && tools(b)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <ul aria-label="Budget lines" className="divide-y divide-line border-y border-line md:hidden">
              {d.budgets.map((b) => {
                const n = namesOf(db, b)
                const c = l.change(b)
                const shown = open === b.id
                return (
                  <li key={b.id} className={cn('bud-row relative', (c || editing?.id === b.id) && 'bg-accent-bg/20')}>
                    {c && <span aria-hidden className="bud-accent absolute inset-y-3 left-0 w-1 rounded-full bg-accent" />}
                    <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : b.id)} className="flex w-full items-start gap-3 py-4 pl-3 pr-1 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{n.category?.name ?? '—'}</span>
                        <span className="mt-2 block"><TypePill t={b.capop} /></span>
                      </span>
                      <span className="text-right">
                        <span className="num block text-base font-semibold">{peso(b.amount, true)}</span>
                        <PendingNote c={c} />
                      </span>
                      <ChevronDown size={16} aria-hidden className={cn('mt-1 shrink-0 text-mute transition-transform', shown && 'rotate-180')} />
                    </button>
                    {shown && (
                      <div className="bud-note grid gap-3 pb-4 pl-3 pr-1 text-sm">
                        <dl className="grid grid-cols-2 gap-3">
                          <div><dt className="text-xs text-mute">Account</dt><dd><Code x={n.account} /></dd></div>
                          <div><dt className="text-xs text-mute">Cost center</dt><dd><Code x={n.cc} /></dd></div>
                          <div className="col-span-2"><dt className="text-xs text-mute">Status</dt><dd className="mt-1">{state(b)}{!c && !used(b) && <span className="text-mute">{pct(b.amount, l.total)}% of the budget</span>}</dd></div>
                        </dl>
                        {!view && (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className="btn" onClick={() => setEditor({ id: b.id })}><Pencil size={14} aria-hidden />Edit line</button>
                            {c?.kind === 'changed' && <button type="button" className="btn" onClick={() => revert(b)}><RotateCcw size={14} aria-hidden />Undo</button>}
                            {!used(b) && <button type="button" className="btn" onClick={() => remove(b)}><Trash2 size={14} aria-hidden />Remove</button>}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}

        {l.removed.length > 0 && (
          <div aria-label="Removed lines" role="group" className="bud-note rounded-box border border-dashed border-line px-4 py-3">
            <p className="text-xs font-medium text-mute">Removed in this edit. Restore a line to keep it.</p>
            <ul className="mt-2 grid gap-2">
              {l.removed.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="min-w-0 flex-1 text-mute line-through">{namesOf(db, b).category?.name} · {namesOf(db, b).label}</span>
                  <span className="num font-medium text-accent">{signed(-b.amount)} pending</span>
                  <button type="button" className="text-sm font-medium underline underline-offset-4" onClick={() => restore(b)}>Restore</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {editor && <LineEditor d={d} set={set} db={db as Db} line={editing} saved={editing ? l.savedById.get(editing.id) : undefined} inUse={!!editing && used(editing)} onClose={() => setEditor(null)} />}
    </div>
  )
}
