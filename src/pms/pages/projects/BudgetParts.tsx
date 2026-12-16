// The pieces the budget ledger is built from: what changed against the saved project, the expense type pill,
// the In use status and the overview at the top. Color is kept for CapEx, OpEx and edits, so they stand out.
import { Lock } from 'lucide-react'
import { cn } from '../../../lib'
import { type BudgetLine, type CapOp, type Db } from '../../model'
import { peso, sum, type Draft } from '../../rules'

/** A signed peso amount: +₱594,000.00 or −₱12,000.00. */
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${peso(Math.abs(n), true)}`
export const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0)

export type Change = { kind: 'new' } | { kind: 'changed'; delta: number; fields: boolean }

/** Compares the draft with the saved project, so each line and the overview can show what is still pending. */
export function ledgerOf(d: Draft, db: Db, projectId: string | undefined, view: boolean) {
  const saved = projectId && !view ? db.projects.find((p) => p.id === projectId)?.budgets : undefined
  const savedById = new Map((saved ?? []).map((b) => [b.id, b]))
  const change = (b: BudgetLine): Change | null => {
    if (!saved) return null
    const s = savedById.get(b.id)
    if (!s) return { kind: 'new' }
    const fields = s.categoryId !== b.categoryId || s.accountId !== b.accountId || s.costCenterId !== b.costCenterId || s.capop !== b.capop
    return s.amount !== b.amount || fields ? { kind: 'changed', delta: b.amount - s.amount, fields } : null
  }
  const total = sum(d.budgets, (b) => b.amount)
  const largest = d.budgets.reduce<BudgetLine | undefined>((m, b) => (!m || b.amount > m.amount ? b : m), undefined)
  return {
    saved, savedById, change, total, largest,
    capex: sum(d.budgets.filter((b) => b.capop === 'CapEx'), (b) => b.amount),
    savedTotal: sum(saved ?? [], (b) => b.amount),
    removed: (saved ?? []).filter((s) => !d.budgets.some((b) => b.id === s.id)),
    pending: d.budgets.filter((b) => change(b)).length,
  }
}
export type Ledger = ReturnType<typeof ledgerOf>

export function TypePill({ t }: { t: CapOp }) {
  return <span className={cn('inline-flex rounded-full px-2 py-1 text-xs font-medium leading-none', t === 'CapEx' ? 'bg-capex-bg text-capex' : 'bg-opex-bg text-opex')}>{t}</span>
}

export function InUse() {
  return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line px-2 py-1 text-xs leading-none text-mute" title="This line has cost entries. It cannot be removed and only its amount can change."><Lock size={11} aria-hidden />In use</span>
}

/** What is pending on one line, shown right under its amount. */
export function PendingNote({ c }: { c: Change | null }) {
  if (!c) return null
  const text = c.kind === 'new' ? 'New line, pending' : c.delta ? `${signed(c.delta)} pending` : 'Edited, pending'
  return <span className="bud-note num mt-1 block whitespace-nowrap text-xs font-medium text-accent">{text}</span>
}

export function Overview({ l, money, spent, largestName }: { l: Ledger; money: boolean; spent: number; largestName: string }) {
  const opex = l.total - l.capex
  const net = l.total - l.savedTotal
  const touched = l.saved && (l.pending > 0 || l.removed.length > 0)
  const share = [
    { key: 'CapEx', label: 'Capital expenditure', n: l.capex, dot: 'bg-capex-mark' },
    { key: 'OpEx', label: 'Operating expenditure', n: opex, dot: 'bg-opex-mark' },
  ]
  return (
    <section aria-label="Budget overview" className="rounded-card border border-line bg-paper/70 p-5 md:p-8">
      <dl aria-label="Budget totals" className="grid gap-x-12 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] md:items-end">
        <div className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-wide text-mute">Total budget</dt>
          <dd key={l.total} className="bud-tick num mt-2 text-2xl font-semibold tracking-tight md:text-3xl">{peso(l.total, true)}</dd>
          <dd className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-mute">
            {touched ? (
              <>
                <span className="bud-note num rounded-full bg-accent-bg px-3 py-1 font-medium text-accent">{signed(net)} pending</span>
                <span className="num">Saved {peso(l.savedTotal, true)}</span>
                <span>{[l.pending && `${l.pending} line${l.pending === 1 ? '' : 's'} changed`, l.removed.length && `${l.removed.length} removed`].filter(Boolean).join(', ')}</span>
              </>
            ) : l.largest ? (
              <span>Largest line <span className="font-medium text-ink">{largestName}</span> <span className="num">{peso(l.largest.amount, true)} · {pct(l.largest.amount, l.total)}%</span></span>
            ) : <span>No lines yet</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-6">
            {share.map((s) => (
              <div key={s.key} className="min-w-0">
                <dt className="flex items-center gap-2 text-xs text-mute"><span aria-hidden className={cn('size-2 rounded-full', s.dot)} />{s.label}</dt>
                <dd className="num mt-1 truncate text-base font-semibold">{peso(s.n, true)}</dd>
                <dd className="num text-xs text-mute">{s.key} · {pct(s.n, l.total)}%</dd>
              </div>
            ))}
          </div>
          <div aria-hidden className="bud-bar mt-4 flex h-2 overflow-hidden rounded-full bg-line">
            <span className="bg-capex-mark" style={{ width: `${l.total ? (l.capex / l.total) * 100 : 0}%` }} />
            <span className="bg-opex-mark" style={{ width: `${l.total ? (opex / l.total) * 100 : 0}%` }} />
          </div>
        </div>
        {money && (
          <div className="flex flex-wrap gap-x-10 gap-y-2 border-t border-line pt-4 md:col-span-2">
            <div><dt className="text-xs text-mute">Spent</dt><dd className="num font-medium">{peso(spent, true)}</dd></div>
            <div><dt className="text-xs text-mute">Remaining</dt><dd className={cn('num font-medium', l.total - spent < 0 && 'text-late')}>{peso(l.total - spent, true)}</dd></div>
          </div>
        )}
      </dl>
    </section>
  )
}

/** Names for a line: its category, account and cost center, each with code and name apart. */
export function namesOf(db: Db, b: BudgetLine) {
  const category = db.categories.find((c) => c.id === b.categoryId)
  const account = db.accounts.find((a) => a.id === b.accountId)
  const cc = db.costCenters.find((c) => c.id === b.costCenterId)
  return { category, account, cc, label: account ? `${account.code} · ${account.name}` : '—' }
}
