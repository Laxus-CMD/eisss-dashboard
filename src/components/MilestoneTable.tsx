import { ArrowDown, ArrowUp, Check } from 'lucide-react'
import { useState } from 'react'
import { asOf, milestones, type Milestone, type MilestoneStatus } from '../data/mockData'
import { cn, daysBetween, formatDay, monthScale } from '../lib'

const STATUSES: MilestoneStatus[] = ['Delayed', 'At Risk', 'On Track', 'Completed']
const CHIP: Record<MilestoneStatus, string> = {
  Delayed: 'bg-late-bg text-late',
  'At Risk': 'bg-soon-bg text-soon',
  'On Track': 'bg-good-bg text-good',
  Completed: 'bg-side text-mute',
}
const MARK: Record<MilestoneStatus, string> = { Delayed: 'bg-late', 'At Risk': 'bg-[#b97a00]', 'On Track': 'bg-[#3f8a5c]', Completed: 'bg-field' }
const LEVEL = { High: 3, Medium: 2, Low: 1 }

type SortKey = 'project' | 'priority' | 'end' | 'status'
const COMPARE: Record<SortKey, (a: Milestone, b: Milestone) => number> = {
  project: (a, b) => a.projectName.localeCompare(b.projectName),
  priority: (a, b) => LEVEL[b.priority] - LEVEL[a.priority],
  end: (a, b) => a.plannedEnd.localeCompare(b.plannedEnd),
  status: (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || a.plannedEnd.localeCompare(b.plannedEnd),
}

const scale = monthScale([asOf, ...milestones.map((m) => m.plannedEnd)])
const today = scale.at(asOf)

function timeLeft(m: Milestone) {
  if (m.status === 'Completed') return 'Done'
  const n = daysBetween(asOf, m.plannedEnd)
  if (n === 0) return 'Today'
  return `${Math.abs(n)} day${Math.abs(n) === 1 ? '' : 's'} ${n < 0 ? 'late' : 'left'}`
}

function Priority({ level }: { level: Milestone['priority'] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((n) => <span key={n} className={cn('w-1 rounded-sm', n <= LEVEL[level] ? 'bg-ink' : 'bg-line')} style={{ height: 4 + n * 3 }} />)}
      </span>
      <span className="text-[13px]">{level}</span>
    </span>
  )
}

const Axis = () => (
  <span aria-hidden className="relative block h-9 text-xs font-medium text-mute">
    {scale.months.map((t) => <span key={t.label} className="absolute top-1/2 -translate-y-1/2 pl-1.5" style={{ left: `${t.left}%` }}>{t.label}</span>)}
    <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white" style={{ left: `${today}%` }}>Today</span>
  </span>
)

/** Today to the planned end, on the same months for every row. */
function Track({ m }: { m: Milestone }) {
  const end = scale.at(m.plannedEnd)
  const done = m.status === 'Completed'
  return (
    <div className="relative h-8" role="img" aria-label={`Planned end ${formatDay(m.plannedEnd)}, ${timeLeft(m)}`} title={`${formatDay(m.plannedEnd)} · ${timeLeft(m)}`}>
      {scale.months.map((t) => <span key={t.label} className="absolute inset-y-0 w-px bg-line" style={{ left: `${t.left}%` }} />)}
      <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${today}%` }} />
      {!done && (
        <span
          className={cn('absolute top-1/2 h-1.5 -translate-y-1/2 animate-grow-x rounded-full', end < today ? 'origin-right' : 'origin-left', MARK[m.status])}
          style={{ left: `${Math.min(today, end)}%`, width: `${Math.abs(end - today)}%` }}
        />
      )}
      <span className={cn('absolute top-1/2 grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white ring-2 ring-card', MARK[m.status])} style={{ left: `${end}%` }}>
        {done && <Check size={10} strokeWidth={3.5} aria-hidden />}
      </span>
    </div>
  )
}

export default function MilestoneTable() {
  const [status, setStatus] = useState<MilestoneStatus | null>(null)
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'status', down: false })
  const rows = milestones
    .filter((m) => !status || m.status === status)
    .sort((a, b) => COMPARE[sort.key](a, b) * (sort.down ? -1 : 1))

  const head = (key: SortKey, label: string, className?: string) => {
    const on = sort.key === key
    const Arrow = sort.down ? ArrowUp : ArrowDown
    return (
      <th scope="col" aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined} className={cn('bg-paper font-medium', className)}>
        <button type="button" onClick={() => setSort({ key, down: on && !sort.down })} className={cn('ctl inline-flex items-center gap-1 rounded hover:text-ink', on && 'font-semibold text-ink')}>
          {label}
          {on && <Arrow size={13} aria-hidden />}
        </button>
      </th>
    )
  }

  return (
    <section aria-label="Milestones" className="surface">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="card-title">Milestones</h2>
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1.5">
          {[null, ...STATUSES].map((s) => (
            <button
              key={s ?? 'all'}
              type="button"
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
              className={cn('ctl rounded-full border px-3 text-[13px] font-medium transition duration-150 active:scale-[0.97]', status === s ? 'border-ink bg-ink text-white' : 'border-line hover:border-silver hover:bg-paper')}
            >
              {s ?? 'All'} <span className={cn('num', status === s ? 'text-silver' : 'text-mute')}>{milestones.filter((m) => !s || m.status === s).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 border-b border-line lg:hidden"><Axis /></div>
      <table className="w-full max-lg:block lg:mt-4">
        <thead className="text-left text-xs text-mute max-lg:sr-only">
          <tr>
            {head('project', 'Project', 'rounded-l-lg pl-3')}
            {head('priority', 'Priority')}
            <th scope="col" className="w-[38%] bg-paper font-medium">
              <span className="sr-only">Timeline</span>
              <Axis />
            </th>
            {head('end', 'Planned end', 'pl-6')}
            {head('status', 'Status', 'rounded-r-lg')}
          </tr>
        </thead>
        <tbody className="max-lg:block">
          {rows.map((m) => (
            <tr key={m.workOrder} className="animate-fade border-t border-line transition-colors duration-150 first:border-0 hover:bg-paper max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-1 max-lg:py-3">
              <td className="py-3 pl-3 pr-4 max-lg:p-0">
                <span className="block font-semibold">{m.projectName}</span>
                <span className="num block text-xs text-mute">{m.workOrder} · {m.manager}</span>
              </td>
              <td className="pr-4 max-lg:order-3 max-lg:p-0"><Priority level={m.priority} /></td>
              <td className="max-lg:order-5 max-lg:col-span-2 max-lg:mt-1"><Track m={m} /></td>
              <td className="num whitespace-nowrap pl-6 pr-4 max-lg:order-4 max-lg:p-0 max-lg:text-right">
                <span className="block text-[13px] font-medium">{formatDay(m.plannedEnd)}</span>
                <span className={cn('block text-xs', m.status === 'Delayed' ? 'font-medium text-late' : 'text-mute')}>{timeLeft(m)}</span>
              </td>
              <td className="pr-3 max-lg:order-2 max-lg:p-0"><span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', CHIP[m.status])}>{m.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="py-6 text-center text-mute">None</p>}
    </section>
  )
}
