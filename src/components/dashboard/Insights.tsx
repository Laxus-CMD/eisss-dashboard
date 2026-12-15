import type { CSSProperties, ReactNode } from 'react'
import { cn } from '../../lib'
import { href } from '../../nav'
import { peso, shortPeso } from '../../pms/rules'
import { HEALTH_STATES, useMetrics, type HealthState, type Person } from './metrics'

// Health is state, so it wears the status colors, each with a word beside it.
export const STATE_FILL: Record<HealthState, string> = { Healthy: 'bg-good-mark', 'At risk': 'bg-soon-mark', Critical: 'bg-late' }
export const STATE_TEXT: Record<HealthState, string> = { Healthy: 'text-good', 'At risk': 'text-soon', Critical: 'text-late' }
export const STATE_CHIP: Record<HealthState, string> = { Healthy: 'bg-good-bg text-good', 'At risk': 'bg-soon-bg text-soon', Critical: 'bg-late-bg text-late' }
const STATE_RGB: Record<HealthState, string> = { Healthy: 'var(--good-mark)', 'At risk': 'var(--soon-mark)', Critical: 'var(--late)' }
/** Money waiting for approval: the same ink, drawn as a texture so it never reads as spent. */
const PENDING: CSSProperties = { backgroundImage: 'repeating-linear-gradient(135deg, rgb(var(--mute) / 0.7) 0 2px, transparent 2px 5px)' }
const pct = (n: number) => `${Math.round(n * 100)}%`

export function Frame({ title, note, link, children, className }: { title: string; note?: ReactNode; link?: { to: string; label: string }; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn('tray-body flex flex-col sm:p-6', className)}>
      <div className="mb-6 flex items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-base font-semibold">{title}</h2>{note && <p className="text-xs text-mute">{note}</p>}</div>
        {link && <a href={link.to} className="shrink-0 text-sm text-mute hover:text-ink">{link.label}</a>}
      </div>
      {children}
    </section>
  )
}

// ---------- Risk: priority against health ----------

export function RiskMatrix() {
  const m = useMetrics()
  const max = Math.max(1, ...m.matrix.flatMap((r) => r.cells.map((c) => c.length)))
  return (
    <Frame title="Risk by priority" note="Projects in progress, by priority and health" link={{ to: href('Add/Edit Projects'), label: 'Projects' }}>
      <table className="my-auto w-full table-fixed text-center">
        <caption className="sr-only">Projects in progress by priority and health</caption>
        <thead><tr><th scope="col" className="w-20" /><>{HEALTH_STATES.map((s) => <th key={s} scope="col" className="pb-2 text-xs font-medium text-mute">{s}</th>)}</><th scope="col" className="w-12 pb-2 text-xs font-medium text-mute">All</th></tr></thead>
        <tbody>
          {m.matrix.map((row) => (
            <tr key={row.priority}>
              <th scope="row" className="text-left text-sm font-medium">{row.priority}</th>
              {row.cells.map((cell, i) => {
                const s = HEALTH_STATES[i]!
                // Area grows with the count, so a cell of four looks twice a cell of two.
                const size = cell.length ? 16 + 40 * Math.sqrt(cell.length / max) : 6
                return (
                  <td key={s} className="h-20 p-1">
                    <span title={cell.map((r) => r.p.name).join('\n') || 'None'} className="relative mx-auto grid place-items-center rounded-full" style={{ width: size, height: size, background: `rgb(${STATE_RGB[s]} / ${cell.length ? 0.85 : 0.2})` }}>
                      {cell.length > 0 && <span className={cn('num text-sm font-semibold', s === 'Healthy' || s === 'Critical' ? 'text-white' : 'text-ink')}>{cell.length}</span>}
                    </span>
                  </td>
                )
              })}
              <td className="num text-sm text-mute">{row.cells.reduce((n, c) => n + c.length, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  )
}

// ---------- Schedule: each project's distance from its plan ----------

export function ScheduleStrip() {
  const m = useMetrics()
  const sv = Math.round((m.completion.actual - m.completion.plan) * 100)
  const items = m.rows.map((r) => ({ r, d: Math.round((r.actual - r.plan) * 100) }))
  const lo = Math.min(-50, ...items.map((i) => Math.floor(i.d / 25) * 25)), hi = Math.max(25, ...items.map((i) => Math.ceil(i.d / 25) * 25))
  const x = (d: number) => ((d - lo) / (hi - lo)) * 100
  // Projects at the same distance stack upward, like counters on a line.
  const ROWS = 4, STEP = 14
  const stacks = new Map<number, number>()
  const dots = items.sort((a, b) => a.d - b.d).map((i) => {
    const k = Math.round(i.d / 5) * 5, n = stacks.get(k) ?? 0
    stacks.set(k, n + 1)
    const col = Math.floor(n / ROWS)
    // Columns alternate right and left of the value, so the cluster stays centred on it.
    const dx = col === 0 ? 0 : (col % 2 ? 1 : -1) * Math.ceil(col / 2) * STEP
    return { ...i, k, row: n % ROWS, dx }
  })
  const tone = (d: number) => (d <= -20 ? 'bg-late' : d < 0 ? 'bg-soon-mark' : 'bg-good-mark')
  const ticks = Array.from({ length: (hi - lo) / 25 + 1 }, (_, i) => lo + i * 25)
  const tall = Math.min(ROWS, Math.max(...[...stacks.values()], 1))
  return (
    <Frame title="Schedule variance" note="Phases done against phases planned by today, per project" link={{ to: href('Gantt'), label: 'Timeline' }}>
      <p className="flex items-baseline gap-2"><span className={cn('num text-2xl font-semibold tracking-tight', sv < 0 ? 'text-late' : 'text-good')}>{sv > 0 ? '+' : ''}{sv} pts</span><span className="text-sm text-mute">{sv < 0 ? 'behind plan' : 'ahead of plan'}, all projects in progress</span></p>
      <div className="relative mt-auto pt-6" style={{ height: 44 + tall * STEP }} role="img" aria-label={dots.map((d) => `${d.r.p.name} ${d.d} points`).join(', ')}>
        <span aria-hidden className="absolute bottom-0 top-5 w-px bg-ink" style={{ left: `${x(0)}%` }} />
        <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-xs font-medium" style={{ left: `${x(0)}%` }}>On plan</span>
        {dots.map((d) => (
          <span key={d.r.p.id} title={`${d.r.p.woNumber} · ${d.r.p.name}: ${d.d > 0 ? '+' : ''}${d.d} points`} className={cn('absolute size-3 -translate-x-1/2 rounded-full ring-2 ring-card', tone(d.d))} style={{ left: `calc(${x(d.k)}% + ${d.dx}px)`, bottom: 8 + d.row * STEP }} />
        ))}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-line" />
      </div>
      <div className="relative mt-2 h-4 text-xs text-mute">
        {ticks.map((t) => <span key={t} className="num absolute -translate-x-1/2" style={{ left: `${x(t)}%` }}>{t > 0 ? '+' : ''}{t}</span>)}
      </div>
      <p className="mt-auto flex justify-between pt-4 text-xs text-mute"><span>← Behind</span><span><b className="num font-semibold text-ink">{m.overdue}</b> past a planned end</span><span>Ahead →</span></p>
    </Frame>
  )
}

// ---------- Budget burn: CapEx and OpEx ----------

export function BudgetBurn() {
  const m = useMetrics()
  const total = m.burn.reduce((s, b) => s + b.budget, 0)
  const spent = m.burn.reduce((s, b) => s + b.spent, 0)
  const pending = m.burn.reduce((s, b) => s + b.pending, 0)
  const left = total - spent - pending
  return (
    <Frame title="Budget burn" note="Budget against spend, by budget category, all projects" link={{ to: href('Variance Reports'), label: 'Variance' }}>
      <div className="grid gap-6">
        {m.burn.map((b) => {
          const s = b.budget ? b.spent / b.budget : 0, w = b.budget ? b.pending / b.budget : 0
          return (
            <div key={b.key}>
              <p className="flex items-baseline justify-between gap-2 text-sm"><span className="font-semibold">{b.key}</span><span className="num text-mute"><b className="font-semibold text-ink">{shortPeso(b.spent)}</b> of {shortPeso(b.budget)}</span></p>
              <span className="mt-2 flex h-3 overflow-hidden rounded-full bg-side" role="img" aria-label={`${b.key}: ${pct(s)} spent, ${pct(w)} waiting`}>
                <span className={cn('h-full', s > 1 ? 'bg-late' : 'bg-ink')} style={{ width: pct(Math.min(1, s)) }} /><span className="h-full" style={{ ...PENDING, width: pct(Math.min(1 - Math.min(1, s), w)) }} />
              </span>
              <p className="num mt-1 text-xs text-mute">{pct(s)} spent{w > 0 ? ` · ${pct(w)} waiting` : ''}</p>
            </div>
          )
        })}
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
        <dt className="text-mute">Total budget</dt><dd className="num text-right font-medium">{peso(total)}</dd>
        <dt className="text-mute">Spent</dt><dd className="num text-right font-medium">{peso(spent)}</dd>
        <dt className="text-mute">Waiting approval</dt><dd className="num text-right font-medium">{peso(pending)}</dd>
        <dt className="text-mute">Left to spend</dt><dd className={cn('num text-right font-semibold', left < 0 ? 'text-late' : 'text-good')}>{peso(left)}</dd>
      </dl>
    </Frame>
  )
}

// ---------- Workload ----------

function PersonRow({ person, max }: { person: Person; max: number }) {
  const initials = person.name.split(' ').map((w) => w[0]).slice(0, 2).join('')
  return (
    <li className="flex items-center gap-3 py-3">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-side text-xs font-semibold">{initials}</span>
      <span className="w-32 min-w-0 shrink-0 sm:w-40">
        <span className="block truncate text-sm font-medium">{person.name}</span>
        <span className="num block truncate text-xs text-mute">{person.active} active{person.planned ? ` · ${person.planned} planned` : ''}</span>
      </span>
      {/* One block per project: filled is in progress, outlined is planned. A dot marks its health. */}
      <span className="flex min-w-0 flex-1 flex-wrap gap-1" role="img" aria-label={`${person.active} projects in progress, ${person.planned} planned`}>
        {person.projects.map((p) => (
          <span key={p.id} title={`${p.wo} · ${p.name}${p.state ? `: ${p.state}` : ' (planned)'}`} className={cn('relative h-6 rounded-mark', p.status === 'Planned' ? 'border-2 border-silver' : 'bg-ink')} style={{ width: `max(12px, calc((100% - ${(max - 1) * 4}px) / ${max}))` }}>
            {p.state && p.state !== 'Healthy' && <span aria-hidden className={cn('absolute -right-1 -top-1 size-2 rounded-full ring-2 ring-card', STATE_FILL[p.state])} />}
          </span>
        ))}
      </span>
      <span className="w-20 shrink-0 text-right">
        <span className="num block text-sm font-semibold">{person.open} <span className="font-normal text-mute">tasks</span></span>
        <span className={cn('num block text-xs', person.late ? 'font-medium text-late' : 'text-mute')}>{person.late ? `${person.late} late` : 'none late'}</span>
      </span>
    </li>
  )
}

export function Workload({ kind }: { kind: 'managers' | 'leads' }) {
  const m = useMetrics()
  const list = m[kind]
  const max = Math.max(4, ...list.map((p) => p.projects.length))
  const shown = list.slice(0, 6)
  return (
    <Frame
      title={kind === 'managers' ? 'Manager workload' : 'Project lead workload'}
      note={kind === 'managers' ? 'Open projects each manager runs, and their own open tasks' : 'Open projects each lead is proponent for, and their own open tasks'}
      link={{ to: href('Kanban'), label: 'Board' }}
    >
      <ul className="-my-3 divide-y divide-line">{shown.map((p) => <PersonRow key={p.id} person={p} max={max} />)}</ul>
      <p className="mt-auto flex flex-wrap items-center gap-4 pt-4 text-xs text-mute">
        <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-mark bg-ink" />In progress</span>
        <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-mark border-2 border-silver" />Planned</span>
        <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full bg-soon-mark" /><span aria-hidden className="size-2 rounded-full bg-late" />At risk or critical</span>
        {list.length > shown.length && <span className="ml-auto">{list.length - shown.length} more</span>}
      </p>
    </Frame>
  )
}
