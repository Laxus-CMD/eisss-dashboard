// Design 3, Horizon: an instrument panel. A radar of the next weeks shows every dated thing coming at the business,
// with late work gathered in a rust wedge behind today. A constellation places each project by schedule and budget,
// and the cash tide shows money in above the line and money out below it.
import { ArrowUpRight, Radar } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn, formatDay } from '../../../lib'
import { href } from '../../../nav'
import { profitTotals, projectProfits } from '../../../pms/profit'
import { peso, shortPeso } from '../../../pms/rules'
import { useSession } from '../../../pms/store'
import { metricsFor } from '../metrics'
import { pct } from './bits'
import { useDesignData, type DashEvent, type EventKind } from './data'

const KINDS: { id: EventKind; label: string; plural: string }[] = [
  { id: 'task', label: 'Task', plural: 'Tasks' }, { id: 'phase', label: 'Phase end', plural: 'Phases' },
  { id: 'milestone', label: 'Milestone', plural: 'Milestones' }, { id: 'invoice', label: 'Invoice', plural: 'Invoices' },
]
const HORIZONS = [14, 30, 60] as const
const C = 300, HUB = 78, BAND = 40, WEDGE = 48
const RING: Record<EventKind, number> = { task: 0, phase: 1, milestone: 2, invoice: 3 }
const LATE = 'rgb(var(--late))', SOON = 'rgb(var(--soon))', INK = 'rgb(var(--ink))', LINE = 'rgb(var(--line))', MUTE = 'rgb(var(--mute))'

const polar = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) } }
const hash = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) }
const when = (days: number) => (days < 0 ? `${-days} day${days === -1 ? '' : 's'} late` : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`)

/** Where an event sits: today at twelve o'clock, the future clockwise, late work in the wedge just before twelve. */
function place(e: DashEvent, horizon: number) {
  const deg = e.days < 0
    ? -90 - 4 - (WEDGE - 8) * Math.min(1, Math.log1p(-e.days) / Math.log1p(180))
    : -90 + 4 + (e.days / horizon) * (360 - WEDGE - 8)
  const band = HUB + BAND * RING[e.kind]
  return { deg, r: band + 8 + (hash(e.id) % 5) * ((BAND - 16) / 4) }
}

export default function Horizon() {
  const d = useDesignData()
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>(30)
  const [on, setOn] = useState<Set<EventKind>>(new Set(KINDS.map((k) => k.id)))
  const [focus, setFocus] = useState<DashEvent | null>(null)
  const shown = d.events.filter((e) => on.has(e.kind) && e.days <= horizon && e.days >= -365)
  const late = shown.filter((e) => e.days < 0)
  const ahead = shown.filter((e) => e.days >= 0)
  const max = Math.max(1, ...shown.map((e) => e.amount ?? 0))
  const toggle = (k: EventKind) => setOn((s) => { const n = new Set(s); if (n.has(k)) { if (n.size > 1) n.delete(k) } else n.add(k); return n })
  const size = (e: DashEvent) => (e.amount ? 4 + 8 * Math.sqrt(e.amount / max) : e.kind === 'phase' ? 5 : 4)
  const color = (e: DashEvent) => (e.days < 0 ? LATE : e.days <= 3 ? SOON : INK)
  const weeks = Array.from({ length: Math.floor(horizon / 7) }, (_, i) => (i + 1) * 7)
  return (
    <div className="grid gap-5">
      <section aria-label="Horizon" className="surface overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold"><Radar size={18} aria-hidden className="text-mute" />Horizon</h1>
            <p className="mt-1 max-w-xl text-sm text-mute">Everything dated in the next {horizon} days, around a clock face. Today is at twelve, time runs clockwise and late work gathers in the rust wedge behind today.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
              {KINDS.map((k) => (
                <button key={k.id} type="button" aria-pressed={on.has(k.id)} onClick={() => toggle(k.id)} className={cn('min-h-8 rounded-full border px-3 text-sm transition-colors', on.has(k.id) ? 'border-ink bg-ink text-paper' : 'border-line text-mute hover:text-ink')}>
                  {k.plural} <span className="num opacity-70">{d.events.filter((e) => e.kind === k.id && e.days <= horizon).length}</span>
                </button>
              ))}
            </div>
            <div role="group" aria-label="Horizon" className="flex rounded-full border border-line p-1">
              {HORIZONS.map((h) => <button key={h} type="button" aria-pressed={horizon === h} onClick={() => setHorizon(h)} className={cn('num min-h-8 rounded-full px-3 text-sm', horizon === h ? 'bg-side font-medium' : 'text-mute hover:text-ink')}>{h} days</button>)}
            </div>
          </div>
        </div>

        <div className="mt-4 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <svg viewBox="0 0 600 600" className="mx-auto w-full max-w-[620px]" role="group" aria-label={`${ahead.length} things due in the next ${horizon} days and ${late.length} late`} onMouseLeave={() => setFocus(null)}>
            {/* The late wedge, behind today. */}
            <path d={wedge(-90 - WEDGE, -90, HUB, HUB + BAND * 4)} fill={LATE} fillOpacity={0.08} />
            {(() => { const p = polar(-90 - WEDGE / 2, HUB + BAND * 4 + 20); return <text x={p.x} y={p.y} textAnchor="middle" fontSize="12" fontWeight="600" fill={LATE}>Late {late.length}</text> })()}
            {/* Ring bands, each labelled where it meets today. */}
            {KINDS.map((k, i) => (
              <g key={k.id} opacity={on.has(k.id) ? 1 : 0.35}>
                <circle cx={C} cy={C} r={HUB + BAND * (i + 1)} fill="none" stroke={LINE} />
                <text x={C + 6} y={C - HUB - BAND * i - BAND / 2 + 4} fontSize="10" fill={MUTE}>{k.plural}</text>
              </g>
            ))}
            <circle cx={C} cy={C} r={HUB} fill="rgb(var(--paper))" stroke={LINE} />
            {/* Day ticks, a longer one each week, with labels. */}
            {Array.from({ length: horizon + 1 }, (_, n) => {
              const deg = -90 + 4 + (n / horizon) * (360 - WEDGE - 8), wk = n % 7 === 0
              const a = polar(deg, HUB + BAND * 4 + 2), b = polar(deg, HUB + BAND * 4 + (wk ? 12 : 6))
              return <line key={n} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={wk ? MUTE : LINE} strokeWidth={wk ? 1.5 : 1} />
            })}
            {weeks.map((w) => { const p = polar(-90 + 4 + (w / horizon) * (360 - WEDGE - 8), HUB + BAND * 4 + 26); return <text key={w} x={p.x} y={p.y + 4} textAnchor="middle" fontSize="11" fill={MUTE}>{formatDay(addDaysIso(d.now, w), { month: 'short', day: 'numeric' })}</text> })}
            <line x1={C} y1={C - HUB} x2={C} y2={C - HUB - BAND * 4 - 14} stroke={INK} strokeWidth="1.5" />
            <text x={C} y={C - HUB - BAND * 4 - 20} textAnchor="middle" fontSize="11" fontWeight="600" fill={INK}>Today</text>
            {/* The sweep: a slow hand going round, so the dial reads as live. */}
            <g className="radar-sweep" aria-hidden><line x1={C} y1={C} x2={C} y2={C - HUB - BAND * 4} stroke={INK} strokeOpacity={0.25} strokeWidth="1" /></g>
            {/* Every event. Focus or hover reads it out; Enter opens it. */}
            {shown.map((e) => {
              const { deg, r } = place(e, horizon), p = polar(deg, r), f = focus?.id === e.id
              return (
                <a key={e.id} href={e.to} aria-label={`${KINDS.find((k) => k.id === e.kind)!.label}: ${e.title}, ${e.sub}. ${when(e.days)}${e.amount ? `, ${peso(e.amount)}` : ''}`}
                  onMouseEnter={() => setFocus(e)} onFocus={() => setFocus(e)} className="outline-none [&:focus-visible>circle:last-child]:stroke-ink">
                  <circle cx={p.x} cy={p.y} r={size(e) + 6} fill="transparent" />
                  <circle cx={p.x} cy={p.y} r={size(e) + (f ? 2 : 0)} fill={color(e)} fillOpacity={e.days < 0 || e.days <= 3 ? 0.9 : 0.55} stroke={f ? INK : 'rgb(var(--card))'} strokeWidth={f ? 2 : 1} />
                </a>
              )
            })}
            {/* The hub: the item in focus, or the count. */}
            {focus ? (
              <g pointerEvents="none">
                <text x={C} y={C - 8} textAnchor="middle" fontSize="13" fontWeight="600" fill={focus.days < 0 ? LATE : INK}>{when(focus.days)}</text>
                <text x={C} y={C + 12} textAnchor="middle" fontSize="11" fill={MUTE}>{formatDay(focus.date, { month: 'short', day: 'numeric' })}</text>
              </g>
            ) : (
              <g pointerEvents="none">
                <text x={C} y={C - 2} textAnchor="middle" fontSize="30" fontWeight="600" fill={INK}>{ahead.length}</text>
                <text x={C} y={C + 18} textAnchor="middle" fontSize="11" fill={MUTE}>coming up</text>
              </g>
            )}
          </svg>

          <Readout focus={focus} ahead={ahead} late={late} onPick={setFocus} />
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2">
        <Constellation />
        <CashTide />
      </div>
    </div>
  )
}

const addDaysIso = (iso: string, n: number) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }

function wedge(from: number, to: number, r1: number, r2: number) {
  const a = polar(from, r2), b = polar(to, r2), c = polar(to, r1), e = polar(from, r1)
  return `M${a.x},${a.y} A${r2},${r2} 0 0 1 ${b.x},${b.y} L${c.x},${c.y} A${r1},${r1} 0 0 0 ${e.x},${e.y} Z`
}

/** The side panel: the dot in focus, or what to do first. */
function Readout({ focus, ahead, late, onPick }: { focus: DashEvent | null; ahead: DashEvent[]; late: DashEvent[]; onPick: (e: DashEvent) => void }) {
  const next = ahead.slice(0, 5)
  const worst = [...late].sort((a, b) => a.days - b.days).slice(0, 3)
  if (focus) {
    const k = KINDS.find((x) => x.id === focus.kind)!
    return (
      <aside aria-label="Readout" aria-live="polite" className="min-w-0 rounded-box bg-paper p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-mute">{k.label}</p>
        <p className="mt-2 text-lg font-semibold">{focus.title}</p>
        <p className="mt-1 text-sm text-mute">{focus.sub}</p>
        <dl className="mt-5 grid grid-cols-2 gap-4">
          <div><dt className="text-xs text-mute">Date</dt><dd className="num mt-1 font-medium">{formatDay(focus.date, { month: 'short', day: 'numeric', year: 'numeric' })}</dd></div>
          <div><dt className="text-xs text-mute">When</dt><dd className={cn('mt-1 font-medium', focus.days < 0 && 'text-late')}>{when(focus.days)}</dd></div>
          {focus.amount !== undefined && <div className="col-span-2"><dt className="text-xs text-mute">Amount</dt><dd className="num mt-1 text-xl font-semibold">{peso(focus.amount)}</dd></div>}
        </dl>
        <a href={focus.to} className="btn mt-5 w-full justify-center">Open<ArrowUpRight size={15} aria-hidden /></a>
      </aside>
    )
  }
  return (
    <aside aria-label="Readout" className="grid min-w-0 gap-5 rounded-box bg-paper p-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-mute">Next up</p>
        <ul className="mt-3 grid gap-1">
          {next.map((e) => (
            <li key={e.id}><button type="button" onClick={() => onPick(e)} className="flex w-full items-start gap-3 rounded-box p-2 text-left hover:bg-side">
              <span className="num w-12 shrink-0 text-xs text-mute">{formatDay(e.date, { month: 'short', day: 'numeric' })}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{e.title}</span><span className="block truncate text-xs text-mute">{e.sub}</span></span>
            </button></li>
          ))}
          {next.length === 0 && <li className="text-sm text-mute">Nothing ahead.</li>}
        </ul>
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-late">Furthest behind</p>
        <ul className="mt-3 grid gap-1">
          {worst.map((e) => (
            <li key={e.id}><button type="button" onClick={() => onPick(e)} className="flex w-full items-start gap-3 rounded-box p-2 text-left hover:bg-side">
              <span className="num w-12 shrink-0 text-xs font-medium text-late">{-e.days}d</span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{e.title}</span><span className="block truncate text-xs text-mute">{e.sub}</span></span>
            </button></li>
          ))}
          {worst.length === 0 && <li className="text-sm text-mute">Nothing late.</li>}
        </ul>
      </div>
      <p className="text-xs text-mute">Hover or tab to a dot to read it here. Larger billing dots carry more money.</p>
    </aside>
  )
}

/** Each project in progress, placed by how far ahead or behind plan it is and how much budget it has used. */
function Constellation() {
  const { db } = useSession()
  const m = metricsFor(db, { manager: '', months: 6 })
  const value = useMemo(() => new Map(projectProfits(db, m.rows.map((r) => r.p)).map((x) => [x.p.id, x.value])), [db, m])
  const [hot, setHot] = useState<string | null>(null)
  const W = 560, H = 340, P = 36
  const maxV = Math.max(1, ...value.values())
  const x = (gap: number) => P + ((Math.max(-0.6, Math.min(0.6, gap)) + 0.6) / 1.2) * (W - P * 2)
  const y = (used: number) => H - P - (Math.min(1.5, used) / 1.5) * (H - P * 2)
  const dot = { Critical: LATE, 'At risk': SOON, Healthy: INK } as const
  const pick = m.rows.find((r) => r.p.id === hot)
  return (
    <section aria-label="Constellation" className="surface">
      <h3 className="font-semibold">Constellation</h3>
      <p className="text-sm text-mute">Projects in progress by schedule and budget. Size is contract value.</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="group" aria-label="Projects by schedule and budget">
        <rect x={P} y={P} width={x(0) - P} height={y(1) - P} fill={LATE} fillOpacity={0.07} />
        <line x1={x(0)} x2={x(0)} y1={P} y2={H - P} stroke={LINE} />
        <line x1={P} x2={W - P} y1={y(1)} y2={y(1)} stroke={LINE} strokeDasharray="4 4" />
        <text x={P + 6} y={P + 14} fontSize="10" fill={LATE}>Behind and over budget</text>
        <text x={W - P - 6} y={P + 14} fontSize="10" textAnchor="end" fill={MUTE}>Ahead, over budget</text>
        <text x={P + 6} y={H - P - 6} fontSize="10" fill={MUTE}>Behind, within budget</text>
        <text x={W - P - 6} y={H - P - 6} fontSize="10" textAnchor="end" fill={MUTE}>Ahead, within budget</text>
        <text x={W / 2} y={H - 8} fontSize="10" textAnchor="middle" fill={MUTE}>Behind plan ← schedule → ahead of plan</text>
        <text x={12} y={y(1) - 4} fontSize="10" fill={MUTE}>100% budget</text>
        {m.rows.map((r) => {
          const cx = x(r.actual - r.plan), cy = y(r.used), rr = 5 + 14 * Math.sqrt((value.get(r.p.id) ?? 0) / maxV)
          return (
            <a key={r.p.id} href={`${href('Add/Edit Projects')}?open=${r.p.id}`} aria-label={`${r.p.name}: ${pct(r.actual)} done against ${pct(r.plan)} planned, ${pct(r.used)} of budget used, ${r.state}`}
              onMouseEnter={() => setHot(r.p.id)} onFocus={() => setHot(r.p.id)} onMouseLeave={() => setHot(null)} className="outline-none">
              <circle cx={cx} cy={cy} r={rr} fill={dot[r.state]} fillOpacity={hot === r.p.id ? 0.9 : 0.45} stroke={hot === r.p.id ? INK : 'rgb(var(--card))'} strokeWidth={hot === r.p.id ? 2 : 1} />
              {r.state === 'Critical' && <text x={cx} y={cy - rr - 4} fontSize="10" textAnchor="middle" fill={LATE}>{r.p.name}</text>}
            </a>
          )
        })}
      </svg>
      <p className="num min-h-5 text-sm" aria-live="polite">{pick ? <><span className="font-medium">{pick.p.name}</span><span className="text-mute"> · {pct(pick.actual)} done, plan {pct(pick.plan)} · {pct(pick.used)} of budget · {shortPeso(value.get(pick.p.id) ?? 0)} contract</span></> : <span className="text-mute">Point at a project to read it.</span>}</p>
    </section>
  )
}

/** Money collected rises above the line each month, money spent falls below it; the line is what is left. */
function CashTide() {
  const { db } = useSession()
  const m = metricsFor(db, { manager: '', months: 12 })
  const t = useMemo(() => profitTotals(projectProfits(db, m.rows.map((r) => r.p))), [db, m])
  const W = 560, H = 300, P = 28, mid = H / 2
  const max = Math.max(1, ...m.cash.flatMap((c) => [c.collected, c.spend]))
  const step = (W - P * 2) / m.cash.length
  const h = (v: number) => (v / max) * (mid - P)
  let run = 0
  const net = m.cash.map((c, i) => { run += c.collected - c.spend; return { i, v: run } })
  const maxRun = Math.max(1, ...net.map((n) => Math.abs(n.v)))
  const path = net.map((n) => `${n.i ? 'L' : 'M'}${P + n.i * step + step / 2},${mid - (n.v / maxRun) * (mid - P)}`).join(' ')
  const sum = (k: 'collected' | 'spend') => m.cash.reduce((s, c) => s + c[k], 0)
  return (
    <section aria-label="Cash tide" className="surface">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div><h3 className="font-semibold">Cash tide</h3><p className="text-sm text-mute">Collected above the line, spent below, last 12 months</p></div>
        <p className="num text-sm"><span className="text-mute">Gross profit </span><span className={cn('font-semibold', t.profit < 0 && 'text-late')}>{shortPeso(t.profit)}</span></p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={`Last 12 months: ${shortPeso(sum('collected'))} collected, ${shortPeso(sum('spend'))} spent`}>
        <line x1={P} x2={W - P} y1={mid} y2={mid} stroke={MUTE} />
        {m.cash.map((c, i) => (
          <g key={c.key}>
            <title>{`${c.month}: ${peso(c.collected)} collected, ${peso(c.spend)} spent`}</title>
            <rect x={P + i * step + step * 0.2} y={mid - h(c.collected)} width={step * 0.6} height={h(c.collected)} rx={3} fill="rgb(var(--billing))" fillOpacity={0.85} />
            <rect x={P + i * step + step * 0.2} y={mid} width={step * 0.6} height={h(c.spend)} rx={3} fill="rgb(var(--projects))" fillOpacity={0.45} />
            <text x={P + i * step + step / 2} y={H - 6} fontSize="10" textAnchor="middle" fill={MUTE}>{c.month}</text>
          </g>
        ))}
        <path d={path} fill="none" stroke={INK} strokeWidth="2" />
      </svg>
      <dl className="mt-3 grid grid-cols-3 gap-4 border-t border-line pt-4 text-sm">
        <div><dt className="flex items-center gap-2 text-xs text-mute"><span className="size-2 rounded-full bg-billing" />Collected</dt><dd className="num mt-1 font-semibold">{shortPeso(sum('collected'))}</dd></div>
        <div><dt className="flex items-center gap-2 text-xs text-mute"><span className="size-2 rounded-full bg-projects/50" />Spent</dt><dd className="num mt-1 font-semibold">{shortPeso(sum('spend'))}</dd></div>
        <div><dt className="flex items-center gap-2 text-xs text-mute"><span className="h-px w-3 bg-ink" />Running net</dt><dd className={cn('num mt-1 font-semibold', run < 0 && 'text-late')}>{shortPeso(run)}</dd></div>
      </dl>
    </section>
  )
}
