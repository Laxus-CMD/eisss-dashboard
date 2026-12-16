import { useMemo } from 'react'
import { cn } from '../../../lib'
import { agingReport, overdueByCustomer, type Priority } from '../../aging'
import { peso, shortPeso } from '../../rules'
import { nameOf, useSession } from '../../store'
import { day } from '../../ui'
import { Figures } from './Figures'

/** Bucket colors: the first is still only a reminder, then rust deepens with age. */
const SHADE = ['rgb(var(--silver))', 'rgb(var(--soon))', 'rgb(var(--late) / 0.6)', 'rgb(var(--late))']
const PRIORITY: Record<Priority, string> = { Normal: 'text-mute', Medium: 'text-soon', High: 'text-late', Urgent: 'font-semibold text-late' }

export const PriorityText = ({ p }: { p: Priority }) => <span className={cn('whitespace-nowrap', PRIORITY[p])}>{p}</span>

const pct = (n: number) => `${Math.round(n * 100)}%`
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/**
 * Receivables aging for every active project, after the finance team's aging workbook: the totals, the four overdue
 * buckets with their priority and next step, and the invoices to chase, oldest first.
 */
export function AgingReport() {
  const { db } = useSession()
  const r = useMemo(() => agingReport(db), [db])
  const customers = useMemo(() => overdueByCustomer(db, r), [db, r])
  const customerOf = (projectId: string) => nameOf.customer(db, db.projects.find((p) => p.id === projectId)?.customerId ?? '')
  const chase = [...r.rows].reverse().filter((b) => b.count)
  return (
    <section aria-label="Receivables aging" className="mt-14">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-semibold">Receivables aging</h2>
        <p className="num text-sm text-mute">All active projects · as of {day(r.asOf)}</p>
      </div>

      <div className="mb-5">
        <Figures label="Aging totals" items={[
          { label: 'Total outstanding', value: shortPeso(r.total), note: plural(r.count, 'open invoice') },
          { label: 'Overdue balance', value: shortPeso(r.overdue), late: r.overdue > 0, note: r.total ? `${pct(r.overdue / r.total)} of outstanding` : undefined },
          { label: '91+ days overdue', value: shortPeso(r.worst), late: r.worst > 0, note: r.overdue ? `${pct(r.worst / r.overdue)} of overdue` : undefined },
        ]} />
      </div>

      <section aria-label="Aging summary" className="surface mb-5">
        <h3 className="text-base font-medium">Aging summary</h3>
        {/* One bar for the overdue balance, split by age. The table below carries the figures. */}
        <div className="mt-4 flex h-3 gap-1" role="img" aria-label={r.rows.map((b) => `${b.label}: ${pct(b.share)}`).join(', ')}>
          {r.overdue ? r.rows.map((b, i) => b.amount > 0 && <span key={b.id} className="h-full min-w-2 rounded-full" style={{ flexGrow: b.amount, flexBasis: 0, background: SHADE[i] }} title={`${b.label}: ${peso(b.amount)}`} />)
            : <span className="h-full flex-1 rounded-full bg-line" />}
        </div>
        <div className="-mx-2 mt-6 overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead><tr className="text-left text-xs text-mute">
              <th scope="col" className="px-2 pb-2 font-medium">Days past due</th>
              <th scope="col" className="px-2 pb-2 text-right font-medium">Outstanding</th>
              <th scope="col" className="px-2 pb-2 text-right font-medium">Share</th>
              <th scope="col" className="px-2 pb-2 text-right font-medium">Invoices</th>
              <th scope="col" className="px-2 pb-2 pl-6 font-medium">Priority</th>
              <th scope="col" className="px-2 pb-2 font-medium">Next step</th>
            </tr></thead>
            <tbody>
              {r.rows.map((b, i) => (
                <tr key={b.id} className="border-t border-line">
                  <th scope="row" className="px-2 py-3 text-left font-normal"><span className="flex items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: SHADE[i] }} />{b.label}</span></th>
                  <td className="num px-2 py-3 text-right font-medium">{peso(b.amount)}</td>
                  <td className="num px-2 py-3 text-right text-mute">{pct(b.share)}</td>
                  <td className="num px-2 py-3 text-right">{b.count}</td>
                  <td className="px-2 py-3 pl-6"><PriorityText p={b.priority} /></td>
                  <td className="px-2 py-3 text-mute">{b.action}</td>
                </tr>
              ))}
              <tr className="border-t border-ink/30 font-medium">
                <th scope="row" className="px-2 py-3 text-left">Overdue</th>
                <td className="num px-2 py-3 text-right">{peso(r.overdue)}</td>
                <td className="num px-2 py-3 text-right text-mute">{r.overdue ? '100%' : '0%'}</td>
                <td className="num px-2 py-3 text-right">{r.rows.reduce((s, b) => s + b.count, 0)}</td>
                <td colSpan={2} />
              </tr>
              <tr className="border-t border-line text-mute">
                <th scope="row" className="px-2 py-3 text-left font-normal">Not yet due</th>
                <td className="num px-2 py-3 text-right">{peso(r.notDue.amount)}</td>
                <td />
                <td className="num px-2 py-3 text-right">{r.notDue.count}</td>
                <td colSpan={2} />
              </tr>
              <tr className="border-t border-line font-semibold">
                <th scope="row" className="px-2 py-3 text-left">Total outstanding</th>
                <td className="num px-2 py-3 text-right">{peso(r.total)}</td>
                <td />
                <td className="num px-2 py-3 text-right">{r.count}</td>
                <td colSpan={2} />
              </tr>
            </tbody>
          </table>
        </div>
        <p className={cn('mt-4 text-xs', r.reconciles ? 'text-mute' : 'font-medium text-late')}>
          {r.reconciles ? 'Overdue plus not yet due equals total outstanding.' : `${plural(r.check.length, 'invoice')} with a balance but no due date: ${r.check.map((a) => a.invoice.number).join(', ')}. Totals will not add up until fixed.`}
        </p>
      </section>

      <section aria-label="Risk mitigation" className="surface">
        <h3 className="text-base font-medium">Risk mitigation</h3>
        {chase.length === 0 ? <p className="mt-3 text-sm text-mute">Nothing is overdue.</p> : (
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="grid gap-8">
              {chase.map((b) => (
                <div key={b.id}>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2 text-sm">
                    <PriorityText p={b.priority} />
                    <span className="font-medium">{b.label}</span>
                    <span className="text-mute">{b.action}</span>
                    <span className="num ml-auto text-mute">{plural(b.count, 'invoice')} · {peso(b.amount)}</span>
                  </div>
                  <table className="w-full text-sm">
                    <caption className="sr-only">{b.label} invoices</caption>
                    <tbody>
                      {b.items.map((a) => (
                        <tr key={a.invoice.id} className="border-b border-line/60 last:border-0">
                          <td className="py-3 pr-4">{customerOf(a.projectId)}<span className="mt-1 block text-xs text-mute">{nameOf.project(db, a.projectId)} · {a.milestone}</span></td>
                          <td className="num whitespace-nowrap py-3 pr-4 text-mute max-sm:hidden">{a.invoice.number}</td>
                          <td className="num whitespace-nowrap py-3 pr-4 text-right text-late">{a.days} days</td>
                          <td className="num whitespace-nowrap py-3 text-right font-medium">{peso(a.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
            <div>
              <h4 className="border-b border-line pb-2 text-sm font-medium">Customers to call first</h4>
              <table className="w-full text-sm">
                <caption className="sr-only">Customers by overdue balance</caption>
                <tbody>
                  {customers.slice(0, 6).map((c) => (
                    <tr key={c.customerId} className="border-b border-line/60 last:border-0">
                      <td className="py-3 pr-4">{nameOf.customer(db, c.customerId)}<span className="num mt-1 block text-xs text-mute">{plural(c.count, 'invoice')} · oldest {c.worst} days</span></td>
                      <td className="num whitespace-nowrap py-3 text-right font-medium">{shortPeso(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </section>
  )
}
