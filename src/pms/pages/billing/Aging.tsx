import { AlarmClock, CalendarDays, ChartColumn, CircleAlert, CircleCheck, HandCoins, PhoneCall, ShieldAlert, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { cn } from '../../../lib'
import { agingReport, overdueByCustomer, type Priority } from '../../aging'
import { peso, shortPeso } from '../../rules'
import { nameOf, useSession } from '../../store'
import { day, Note } from '../../ui'
import { Card, Kpi } from '../../../components/Card'
import { Meter, Ring } from '../../../components/Meter'

/** Bucket colors: the first is still a reminder, then rust deepens with age. */
const SHADE = ['rgb(var(--silver))', 'rgb(var(--soon))', 'rgb(var(--late) / 0.65)', 'rgb(var(--late))']
const PRIORITY: Record<Priority, string> = { Normal: 'text-mute', Medium: 'text-soon', High: 'text-late', Urgent: 'text-late font-semibold' }

export const PriorityText = ({ p }: { p: Priority }) => <span className={cn('whitespace-nowrap text-sm', PRIORITY[p])}>{p}</span>

/**
 * Receivables aging for every active project, laid out like the finance team's aging workbook: the headline totals,
 * one row per overdue bucket with its share, priority and next step, the same figures as charts, and the collection plan.
 */
export function AgingReport() {
  const { db } = useSession()
  const r = useMemo(() => agingReport(db), [db])
  const customers = useMemo(() => overdueByCustomer(db, r), [db, r])
  const pct = (n: number) => `${Math.round(n * 100)}%`
  const urgentFirst = [...r.rows].reverse().filter((b) => b.count)
  return (
    <section aria-label="Receivables aging" className="mt-12">
      <div className="mb-5">
        <h2 className="text-xl font-semibold">Receivables aging</h2>
        <p className="mt-1 text-sm text-mute">All active projects. Who owes, for how long, and what to do next.</p>
      </div>

      <ul aria-label="Aging summary figures" className="mb-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <li><Kpi icon={Wallet} hue="billing" label="Total outstanding" value={shortPeso(r.total)} note={`${r.count} open invoice${r.count === 1 ? '' : 's'}, not yet due included`} /></li>
        <li><Kpi icon={AlarmClock} hue="billing" label="Overdue balance" value={shortPeso(r.overdue)} tone={r.overdue ? 'late' : undefined} note="Past the due date" /></li>
        <li><Kpi icon={ShieldAlert} hue="billing" label="91+ days overdue" value={shortPeso(r.worst)} tone={r.worst ? 'late' : undefined} note="Highest risk" /></li>
        <li><Kpi icon={CalendarDays} hue="billing" label="Report as of" value={day(r.asOf)} note="Today, updated as payments come in" /></li>
      </ul>

      <Card title="Aging summary" className="mb-5" icon={ChartColumn} hue="billing" note="Shares use the four overdue buckets as the whole">
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-xs text-mute">
                <th scope="col" className="px-2 pb-3 font-medium">Bucket</th>
                <th scope="col" className="px-2 pb-3 text-right font-medium">Outstanding</th>
                <th scope="col" className="w-32 px-2 pb-3 font-medium">Share</th>
                <th scope="col" className="px-2 pb-3 text-right font-medium">Invoices</th>
                <th scope="col" className="px-2 pb-3 font-medium">Priority</th>
                <th scope="col" className="px-2 pb-3 font-medium">Next step</th>
              </tr></thead>
              <tbody>
                {r.rows.map((b, i) => (
                  <tr key={b.id} className="border-t border-line align-top">
                    <th scope="row" className="px-2 py-3 text-left font-medium">
                      <span className="flex items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: SHADE[i] }} />{b.label}</span>
                      <span className="mt-1 block pl-4 text-xs font-normal text-mute">{b.range}</span>
                    </th>
                    <td className="num px-2 py-3 text-right font-medium">{peso(b.amount)}</td>
                    <td className="px-2 py-3"><span className="num mb-1 block text-xs text-mute">{pct(b.share)}</span><Meter value={b.share} color={SHADE[i]} label={`${b.label}: ${pct(b.share)} of the overdue balance`} /></td>
                    <td className="num px-2 py-3 text-right">{b.count}</td>
                    <td className="px-2 py-3"><PriorityText p={b.priority} /></td>
                    <td className="px-2 py-3 text-mute">{b.action}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-line font-medium">
                  <th scope="row" className="px-2 py-3 text-left">Overdue total</th>
                  <td className="num px-2 py-3 text-right">{peso(r.overdue)}</td>
                  <td className="num px-2 py-3 text-xs text-mute">{r.overdue ? '100%' : '0%'}</td>
                  <td className="num px-2 py-3 text-right">{r.rows.reduce((s, b) => s + b.count, 0)}</td>
                  <td colSpan={2} />
                </tr>
                <tr className="border-t border-line text-mute">
                  <th scope="row" className="px-2 py-3 text-left font-normal">Not yet due<span className="mt-1 block text-xs">In the total, not in the buckets</span></th>
                  <td className="num px-2 py-3 text-right">{peso(r.notDue.amount)}</td>
                  <td className="px-2 py-3 text-xs">Not aged</td>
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
          <div className="mt-4">
            {r.reconciles
              ? <p className="flex items-center gap-2 text-sm text-good"><CircleCheck size={15} aria-hidden />Checked: the four buckets equal the overdue balance, and with Not yet due they equal the total.</p>
              : <Note tone="late">{r.check.length} invoice{r.check.length === 1 ? ' has' : 's have'} a balance but no due date, so the totals do not add up. Fix {r.check.map((a) => a.invoice.number).join(', ')}.</Note>}
          </div>
        </Card>

      <div className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
          <Card title="Outstanding by bucket" icon={HandCoins} hue="billing" note="Days past the due date">
            <BucketBars rows={r.rows.map((b, i) => ({ name: b.label, amount: b.amount, count: b.count, color: SHADE[i]! }))} />
          </Card>
          <Card title="Share of overdue balance" icon={CircleAlert} hue="billing">
            <div className="flex flex-wrap items-center gap-6">
              <Ring value={pct(r.overdue ? (r.rows[2]!.amount + r.rows[3]!.amount) / r.overdue : 0)} caption="over 60 days" parts={r.rows.map((b, i) => ({ name: b.label, value: b.amount, text: `${shortPeso(b.amount)}, ${pct(b.share)}`, color: SHADE[i]! }))} />
              <ul className="grid min-w-0 flex-1 gap-3 text-sm">
                {r.rows.map((b, i) => (
                  <li key={b.id} className="flex items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: SHADE[i] }} />{b.label}<span className="num ml-auto text-mute">{pct(b.share)}</span></li>
                ))}
              </ul>
            </div>
          </Card>
        </div>

      <Card title="Risk mitigation" icon={ShieldAlert} hue="billing" note="Most urgent first. Each step lowers the chance of a bad debt.">
        {urgentFirst.length === 0 ? <p className="text-sm text-mute">Nothing is overdue. Keep sending invoices on time and reminders before the due date.</p> : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <ol className="grid gap-6">
              {urgentFirst.map((b) => (
                <li key={b.id}>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <PriorityText p={b.priority} />
                    <span className="font-medium">{b.label}</span>
                    <span className="num text-sm text-mute">{peso(b.amount)} · {b.count} invoice{b.count === 1 ? '' : 's'}</span>
                  </div>
                  <p className="mt-1 text-sm">{b.action}</p>
                  <ul className="mt-3 grid gap-2">
                    {b.items.map((a) => (
                      <li key={a.invoice.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-box bg-paper px-4 py-3 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="font-medium">{nameOf.customer(db, db.projects.find((p) => p.id === a.projectId)?.customerId ?? '')}</span>
                          <span className="mt-1 block text-xs text-mute"><span className="num">{a.invoice.number}</span> · {nameOf.project(db, a.projectId)} · {a.milestone}</span>
                        </span>
                        <span className="num text-late">{a.days} days late</span>
                        <span className="num w-28 text-right font-medium">{peso(a.balance)}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
            <div>
              <h3 className="flex items-center gap-2 text-sm font-medium"><PhoneCall size={15} aria-hidden className="text-mute" />Customers to call first</h3>
              <ol className="mt-3 grid gap-3">
                {customers.slice(0, 6).map((c, i) => (
                  <li key={c.customerId} className="flex items-start gap-3 border-t border-line pt-3 text-sm first:border-0 first:pt-0">
                    <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-side text-xs">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{nameOf.customer(db, c.customerId)}</span>
                      <span className="num mt-1 block text-xs text-mute">{c.count} overdue invoice{c.count === 1 ? '' : 's'} · oldest {c.worst} days</span>
                    </span>
                    <span className="num font-medium">{shortPeso(c.amount)}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-6 border-t border-line pt-5">
                <h3 className="text-sm font-medium">To keep new balances from aging</h3>
                <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm text-mute">
                  <li>Send a reminder a few days before each due date.</li>
                  <li>Hold new work for a customer with a balance over 90 days until a payment plan is agreed.</li>
                  <li>Review payment terms for customers who pay late more than once.</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </Card>
    </section>
  )
}

/** Outstanding amount per bucket as columns on one scale, the amount above each. */
function BucketBars({ rows }: { rows: { name: string; amount: number; count: number; color: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.amount))
  return (
    <div className="grid grid-cols-4 gap-3" role="img" aria-label={rows.map((r) => `${r.name}: ${shortPeso(r.amount)}`).join(', ')}>
      {rows.map((r) => (
        <div key={r.name} title={`${r.name}: ${peso(r.amount)}, ${r.count} ${r.count === 1 ? 'invoice' : 'invoices'}`}>
          <p className="num mb-1 text-center text-sm font-semibold">{shortPeso(r.amount)}</p>
          <div className="flex h-32 items-end border-b border-line"><div className="mx-auto w-full max-w-12 rounded-t-mark" style={{ height: `${Math.max(r.amount ? 4 : 0, (r.amount / max) * 100)}%`, background: r.color }} /></div>
          <p className="mt-2 text-center text-xs text-mute">{r.name}</p>
        </div>
      ))}
    </div>
  )
}

