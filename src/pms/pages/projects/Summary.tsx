// One project at a glance, for the pane beside the Projects list.
import { type ReactNode } from 'react'
import { cn } from '../../../lib'
import { href } from '../../../nav'
import { pct, shortDay } from '../../../components/project/Signals'
import { isLate, phaseName, type Facts } from '../../health'
import { type Project } from '../../model'
import { today } from '../../clock'
import { invoiceStatus, phaseStatus, shortPeso } from '../../rules'
import { nameOf, useSession } from '../../store'

/** The project at a glance: four figures, its phases, open tasks, billing and the team. */
export function Summary({ p, f }: { p: Project; f: Facts }) {
  const { db } = useSession()
  const tasks = db.tasks.filter((t) => t.projectId === p.id && t.status !== 'Completed').sort((a, b) => a.due.localeCompare(b.due))
  const ms = db.milestones.filter((m) => m.projectId === p.id).sort((a, b) => a.due.localeCompare(b.due))
  const H = ({ children }: { children: ReactNode }) => <h3 className="mb-2 text-xs font-medium text-mute">{children}</h3>
  const figures: [string, ReactNode, ReactNode][] = [
    ['Budget', shortPeso(f.budget), `${shortPeso(f.spent)} spent`],
    ['Used', <span className={f.over ? 'text-late' : undefined}>{pct(f.used)}</span>, f.budgetState],
    ['Phases done', pct(f.actual), p.status === 'In Progress' ? `plan ${pct(f.plan)}` : p.status],
    ['Next billing', f.next ? shortPeso(f.next.amountDue) : '—', f.next ? shortDay(f.next.due) : 'None open'],
  ]
  return (
    <div className="grid gap-6">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        {figures.map(([k, v, n]) => (
          <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="num text-xl font-semibold tracking-tight">{v}</dd><dd className="num text-xs text-mute">{n}</dd></div>
        ))}
      </dl>
      <section>
        <H>Phases</H>
        {p.phases.length === 0 ? <p className="text-sm text-mute">No timeline yet.</p> : (
          <ol className="grid gap-2">
            {p.phases.map((ph) => {
              const st = phaseStatus(ph), late = isLate(ph)
              return (
                <li key={ph.phaseId} className="flex items-center gap-3 text-sm">
                  <span aria-hidden className={cn('size-2 shrink-0 rounded-full', st === 'Completed' ? 'bg-ink' : late ? 'bg-late' : st === 'In Progress' ? 'bg-good-mark' : 'bg-line')} />
                  <span className="min-w-0 flex-1 truncate">{phaseName(ph)}</span>
                  <span className={cn('num shrink-0 text-xs', late ? 'text-late' : 'text-mute')}>{st === 'Completed' ? `Done ${shortDay(ph.actualEnd)}` : late ? `Was due ${shortDay(ph.plannedEnd)}` : ph.plannedEnd ? `Ends ${shortDay(ph.plannedEnd)}` : '—'}</span>
                </li>
              )
            })}
          </ol>
        )}
      </section>
      <section>
        <H>Open tasks · {tasks.length}</H>
        {tasks.length === 0 ? <p className="text-sm text-mute">No open tasks.</p> : (
          <ul className="grid gap-2">
            {tasks.slice(0, 4).map((t) => (
              <li key={t.id} className="flex items-baseline gap-3 text-sm"><span className="min-w-0 flex-1 truncate">{t.name}</span><span className={cn('num shrink-0 text-xs', t.due < today() ? 'text-late' : 'text-mute')}>{shortDay(t.due)}</span></li>
            ))}
            {tasks.length > 4 && <li><a href={href('Project Tasks')} className="text-xs text-mute hover:text-ink">{tasks.length - 4} more in Tasks</a></li>}
          </ul>
        )}
      </section>
      <section>
        <H>Billing</H>
        {ms.length === 0 ? <p className="text-sm text-mute">No milestones.</p> : (
          <ul className="grid gap-2">
            {ms.map((m) => {
              const paid = m.invoices.length > 0 && m.invoices.every((i) => invoiceStatus(i) === 'Paid')
              const overdue = m.invoices.some((i) => i.due < today() && ['Unpaid', 'Partially Paid', 'Sent'].includes(invoiceStatus(i)))
              return (
                <li key={m.id} className="flex items-baseline gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{m.name}</span>
                  <span className={cn('shrink-0 text-xs', overdue ? 'text-late' : 'text-mute')}>{paid ? 'Paid' : overdue ? 'Overdue' : m.status === 'Completed' ? 'Billed' : shortDay(m.due)}</span>
                  <span className="num w-16 shrink-0 text-right">{shortPeso(m.amountDue)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <section>
        <H>Team</H>
        <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-y-2 text-sm">
          <dt className="text-mute">Manager</dt><dd className="truncate">{nameOf.emp(db, p.managerId)}</dd>
          <dt className="text-mute">Lead</dt><dd className="truncate">{nameOf.emp(db, p.proponentId)}</dd>
          <dt className="text-mute">Customer</dt><dd className="truncate">{nameOf.customer(db, p.customerId)}</dd>
          <dt className="text-mute">Terms</dt><dd>{p.paymentTerms}</dd>
        </dl>
      </section>
    </div>
  )
}
