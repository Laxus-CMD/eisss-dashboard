import { useState, type ReactElement, type ReactNode } from 'react'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { asOf } from '../../data/mockData'
import { STAGES, TERRITORIES, type Slug, type Stage } from '../../data/salesData'
import { cn, daysBetween, formatDay } from '../../lib'
import { byStage, daysInStage, isSlow, monthly, pesos, reached, short, SLOW_DAYS, type Pursuit } from '../../sales'
import { COLOR } from './PhMap'

const INK = '#25231f', MUTE = '#645f57', LINE = '#e4e0d9'
const axis = { tick: { fill: MUTE, fontSize: 12 }, tickLine: false, axisLine: false } as const
const tick = (n: number) => (n ? `₱${n / 1_000_000}M` : '0')
/** Round steps from zero to just above the highest value. */
const ticksTo = (max: number) => {
  const step = [1, 2, 5, 10, 20, 50].map((m) => m * 1_000_000).find((s) => max / s <= 5) ?? 100_000_000
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}
const yScale = (max: number) => { const ticks = ticksTo(Math.max(1, max)); return { ticks, domain: [0, ticks[ticks.length - 1]!] as [number, number] } }

/** Fills its card and never drops below a readable height. */
const Plot = ({ name, children }: { name: string; children: ReactElement }) => (
  <div className="relative mt-2 min-h-64 flex-1" data-chart={name}>
    <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
  </div>
)

export function Card({ title, note, action, className, children }: { title: string; note?: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cn('surface flex flex-col', className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 className="card-title">{title}</h2>
          {note && <p className="text-xs text-mute">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

const Tip = ({ title, rows }: { title: string; rows: [string, string, string?][] }) => (
  <div className="rounded-xl border border-line bg-card px-3 py-2 text-xs shadow-lg">
    <p className="mb-1 text-[13px] font-semibold">{title}</p>
    {rows.map(([k, v, color]) => (
      <p key={k} className="num flex items-center gap-2">
        {color && <span className="size-2 rounded-[2px]" style={{ background: color }} />}
        <span className="text-mute">{k}</span>
        <span className="ml-auto pl-4 font-semibold">{v}</span>
      </p>
    ))}
  </div>
)

export function Legend({ hot, onHot }: { hot?: Slug | null; onHot?: (s: Slug | null) => void }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {TERRITORIES.map((t) => (
        <li key={t.slug} onMouseEnter={() => onHot?.(t.slug)} onMouseLeave={() => onHot?.(null)} className={cn('flex items-center gap-1.5 transition-opacity', hot && hot !== t.slug && 'opacity-40')}>
          <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: COLOR[t.slug] }} />{t.name}
        </li>
      ))}
    </ul>
  )
}

/** Booked sales by month against the target. One territory, or all three stacked. */
export function MonthlyBooked({ slug, hot, onHot, month, onMonth, className }: { slug: Slug | null; hot?: Slug | null; onHot?: (s: Slug | null) => void; month?: string | null; onMonth?: (key: string) => void; className?: string }) {
  const [table, setTable] = useState(false)
  const data = monthly(slug)
  const series = TERRITORIES.filter((t) => !slug || t.slug === slug)
  const target = data[0]!.target
  return (
    <Card
      title="Booked sales by month"
      note={`Dashed line: target of ${short(target)} a month. ${data[data.length - 1]!.label} is up to ${formatDay(asOf)}.`}
      className={className}
      action={<button type="button" aria-pressed={table} onClick={() => setTable(!table)} className="ctl rounded-full border border-line px-3 text-[13px] font-medium transition hover:border-silver hover:bg-paper">{table ? 'Show chart' : 'Show table'}</button>}
    >
      {!slug && <Legend hot={hot} onHot={onHot} />}
      {table ? (
        <div className="overflow-x-auto">
          <table className="num w-full text-right text-[13px]">
            <thead className="text-xs text-mute"><tr><th className="py-2 text-left font-medium">Month</th>{!slug && series.map((t) => <th key={t.slug} className="py-2 pl-3 font-medium">{t.name}</th>)}<th className="py-2 pl-3 font-medium">Booked</th><th className="py-2 pl-3 font-medium">Target</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.key} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-medium">{d.label}</th>{!slug && series.map((t) => <td key={t.slug} className="pl-3">{short(d[t.slug])}</td>)}<td className="pl-3 font-semibold">{short(d.booked)}</td><td className="pl-3 text-mute">{short(d.target)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <Plot name="monthly">
            <ComposedChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: 0 }} barCategoryGap="26%" onClick={(e) => { const k = e?.activePayload?.[0]?.payload?.key as string | undefined; if (k) onMonth?.(k) }} style={{ cursor: onMonth ? 'pointer' : undefined }}>
              <CartesianGrid vertical={false} stroke={LINE} />
              <XAxis dataKey="label" {...axis} interval={0} />
              <YAxis {...axis} width={52} tickFormatter={tick} {...yScale(Math.max(target, ...data.map((d) => d.booked)))} />
              <Tooltip cursor={{ fill: '#efede9', opacity: 0.7 }} content={({ active, payload }) => {
                const d = payload?.[0]?.payload as (typeof data)[number] | undefined
                if (!active || !d) return null
                return <Tip title={d.label} rows={[...(slug ? [] : series.map((t): [string, string, string] => [t.name, short(d[t.slug]), COLOR[t.slug]])), ['Booked', short(d.booked)], ['Target', short(d.target)], ['Of target', `${Math.round((d.booked / d.target) * 100)}%`]]} />
              }} />
              {series.map((t) => (
                <Bar key={t.slug} dataKey={t.slug} stackId="a" fill={COLOR[t.slug]} stroke="#fff" strokeWidth={slug ? 0 : 2} radius={slug ? [4, 4, 0, 0] : 0} maxBarSize={44} isAnimationActive={false}>
                  {data.map((d) => <Cell key={d.key} fillOpacity={(hot && hot !== t.slug) || (month && month !== d.key) ? 0.25 : 1} />)}
                </Bar>
              ))}
              <ReferenceLine y={target} stroke={INK} strokeDasharray="4 4" />
            </ComposedChart>
        </Plot>
      )}
    </Card>
  )
}

/** How far pursuits get, and what is sitting in each stage now. */
export function StageFunnel({ list, color, stage, onStage }: { list: Pursuit[]; color: string; stage: Stage | 'handoff' | null; onStage: (s: Stage | 'handoff') => void }) {
  const stages = byStage(list)
  const got = reached(list)
  const handed = list.filter((p) => p.handoffOn)
  const rows = [
    ...stages.map((s, i) => ({ id: s.id as Stage | 'handoff', label: s.label, count: got[i]!, now: s.id === 'po' ? `${s.here.length} here, ${s.open} still open` : `${s.here.length} here now`, value: s.pipeline })),
    { id: 'handoff' as const, label: 'Handoff to PMS', count: handed.length, now: 'Also in Customer PO', value: 0 },
  ]
  const top = Math.max(1, rows[0]!.count)
  return (
    <Card title="Worktree stages" note={`How many of ${top} pursuits got this far. Pick one to filter the records.`}>
      <div className="-mx-2 flex flex-1 flex-col justify-between gap-1">
        {rows.map((r, i) => (
          <button key={r.id} type="button" data-stage={r.id} aria-pressed={stage === r.id} onClick={() => onStage(r.id)} className={cn('rounded-xl px-2 py-1.5 text-left transition duration-150 hover:bg-paper', stage === r.id && 'bg-side', stage && stage !== r.id && 'opacity-60')}>
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-semibold">{r.label}</span>
              <span className="num text-xs text-mute">{i > 0 && `${Math.round((r.count / Math.max(1, rows[i - 1]!.count)) * 100)}% moved on`}</span>
            </span>
            <span className="mt-1 flex items-center gap-2">
              <span className="h-5 flex-1 overflow-hidden rounded-md bg-side"><span className="block h-full origin-left animate-grow-x rounded-md" style={{ width: `${(r.count / top) * 100}%`, background: color, opacity: r.id === 'handoff' ? 0.55 : 1 }} /></span>
              <span className="num w-6 text-right text-sm font-semibold">{r.count}</span>
            </span>
            <span className="num mt-0.5 block text-xs text-mute">{r.now}{r.value > 0 && ` · ${short(r.value)} pipeline`}</span>
          </button>
        ))}
      </div>
    </Card>
  )
}

/** Each open pursuit by days in its stage and value. Right is slow, high is valuable. */
export function Ageing({ list, color, onOpen }: { list: Pursuit[]; color: string; onOpen: (id: string) => void }) {
  const open = list.filter((p) => p.outcome === 'open')
  const data = open.filter((p) => p.pipeline > 0).map((p) => ({ id: p.id, name: p.name, account: p.account, stage: p.stage, days: daysInStage(p), value: p.pipeline, slow: isSlow(p) }))
  const unpriced = open.length - data.length
  return (
    <Card title="Deals that need a push" note={`Each dot is an open pursuit. Past ${SLOW_DAYS} days in one stage is slow. ${unpriced ? `${unpriced} with no value yet not shown.` : ''}`}>
      <Plot name="ageing">
          <ScatterChart margin={{ top: 18, right: 12, bottom: 16, left: 0 }}>
            <CartesianGrid stroke={LINE} vertical={false} />
            <XAxis type="number" dataKey="days" {...axis} domain={[0, (m: number) => Math.max(75, Math.ceil(m / 15) * 15)]} ticks={[0, 15, 30, 45, 60, 75]} label={{ value: 'Days in stage', position: 'insideBottom', offset: -10, fill: MUTE, fontSize: 12 }} />
            <YAxis type="number" dataKey="value" {...axis} width={52} tickFormatter={tick} {...yScale(Math.max(0, ...data.map((d) => d.value)) * 1.05)} />
            <ReferenceLine x={SLOW_DAYS} stroke={INK} strokeDasharray="4 4" label={{ value: 'Slow', position: 'top', fill: INK, fontSize: 12, fontWeight: 600 }} />
            <Tooltip cursor={false} content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof data)[number] | undefined
              return active && d ? <Tip title={d.name} rows={[['Customer', d.account], ['Stage', STAGES.find((s) => s.id === d.stage)!.label], ['In stage', `${d.days} days`], ['Pipeline', pesos(d.value)]]} /> : null
            }} />
            <Scatter data={data} isAnimationActive={false} onClick={(d: { id?: string }) => d.id && onOpen(d.id)} style={{ cursor: 'pointer' }} shape={(p: { cx?: number; cy?: number; payload?: (typeof data)[number] }) => (
              <g data-dot={p.payload?.id}>
                <circle cx={p.cx} cy={p.cy} r={16} fill="transparent" />
                <circle cx={p.cx} cy={p.cy} r={8} fill={p.payload?.slow ? color : '#fff'} stroke={color} strokeWidth={2.5} />
              </g>
            )} />
          </ScatterChart>
      </Plot>
      <p className="mt-1 flex gap-4 text-xs text-mute">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: color }} />Slow</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border-2" style={{ borderColor: color }} />On pace</span>
      </p>
    </Card>
  )
}

/** Booked and pipeline for each customer or owner, on one scale. */
export function Ranking({ title, rows, color, picked, onPick, limit = 6 }: { title: string; rows: { name: string; sub?: string; color?: string; open: number; booked: number; pipeline: number }[]; color?: string; picked?: string | null; onPick: (name: string) => void; limit?: number }) {
  const [all, setAll] = useState(false)
  const top = Math.max(1, ...rows.map((r) => r.booked + r.pipeline))
  const shown = all ? rows : rows.slice(0, limit)
  return (
    <Card title={title} note={<span className="flex gap-4"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-ink" />Booked</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-ink/30" />Pipeline</span></span>}>
      <div className="-mx-2 grid gap-0.5">
        {shown.map((r) => {
          const c = r.color ?? color
          return (
            <button key={r.name} type="button" data-rank={r.name} aria-pressed={picked === r.name} onClick={() => onPick(r.name)} title={`Booked ${pesos(r.booked)}, pipeline ${pesos(r.pipeline)}`} className={cn('rounded-xl px-2 py-1.5 text-left transition duration-150 hover:bg-paper', picked === r.name && 'bg-side', picked && picked !== r.name && 'opacity-60')}>
              <span className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="truncate font-medium">{r.name}{r.sub && <span className="font-normal text-mute"> · {r.sub}</span>}</span>
                <span className="num shrink-0 text-xs"><b className="font-semibold">{short(r.booked)}</b> <span className="text-mute">+ {short(r.pipeline)}</span></span>
              </span>
              <span className="mt-1 flex h-2.5 gap-0.5">
                {r.booked > 0 && <span className="origin-left animate-grow-x rounded-[3px]" style={{ width: `${(r.booked / top) * 100}%`, background: c }} />}
                {r.pipeline > 0 && <span className="origin-left animate-grow-x rounded-[3px] opacity-35" style={{ width: `${(r.pipeline / top) * 100}%`, background: c }} />}
                {r.booked + r.pipeline === 0 && <span className="w-full rounded-[3px] bg-side" />}
              </span>
            </button>
          )
        })}
      </div>
      {rows.length > limit && <button type="button" onClick={() => setAll(!all)} className="ctl mt-1 self-start rounded-full text-[13px] font-medium text-mute hover:text-ink">{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </Card>
  )
}

/** Pipeline by territory and stage. Darker holds more. */
export function StageGrid({ list, onPick }: { list: Pursuit[]; onPick: (t: Slug, s: Stage) => void }) {
  const rows = TERRITORIES.map((t) => ({ t, cells: byStage(list.filter((p) => p.territory === t.slug)) }))
  const top = Math.max(1, ...rows.flatMap((r) => r.cells.map((c) => c.pipeline)))
  return (
    <Card title="Where the pipeline sits" note="Darker holds more value. Pick a cell to open its records.">
      <table className="w-full flex-1 table-fixed border-separate border-spacing-1">
        <thead><tr className="text-xs text-mute"><th className="w-[19%]"><span className="sr-only">Territory</span></th>{STAGES.map((s) => <th key={s.id} scope="col" className="pb-1 font-medium">{s.label}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ t, cells }) => (
            <tr key={t.slug}>
              <th scope="row" className="text-left text-[13px] font-semibold">{t.code}<span className="block text-xs font-normal text-mute max-sm:hidden">{t.name}</span></th>
              {cells.map((c) => {
                const share = c.pipeline / top
                return (
                  <td key={c.id} className="p-0">
                    <button type="button" data-cell={`${t.slug}-${c.id}`} onClick={() => onPick(t.slug, c.id)} aria-label={`${t.name}, ${c.label}: ${c.open} open, ${pesos(c.pipeline)}`} style={{ background: c.pipeline ? `rgb(37 35 31 / ${0.06 + share * 0.42})` : undefined }} className={cn('num h-16 w-full rounded-lg transition duration-150 hover:ring-2 hover:ring-ink', !c.pipeline && 'border border-dashed border-silver')}>
                      <span className="block text-sm font-semibold max-sm:text-xs">{c.pipeline ? short(c.pipeline) : c.open ? 'No value' : 'None'}</span>
                      <span className="block text-xs">{c.open} open</span>
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

/** How the price moved, and how much of it was ordered. */
export function ValueHistory({ p, color }: { p: Pursuit; color: string }) {
  const sent = p.history.filter((h) => h.kind === 'estimate' || h.kind === 'offer')
  const end = p.closedOn ?? asOf
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`)
  const data = [...sent.map((h) => ({ t: day(h.on), on: h.on, sent: h.amount!, text: h.text })), { t: day(end), on: end, sent: p.value ?? 0, text: p.closedOn ? 'Closed' : 'Today' }]
  const ordered = p.pos.reduce((n, x) => n + x.amount, 0)
  const high = Math.max(...data.map((d) => d.sent), ordered)
  if (!sent.length) return <Card title="Value"><p className="grid flex-1 place-items-center py-10 text-mute">No estimate or offer sent yet</p></Card>
  return (
    <Card title="Value sent to the customer" note={ordered ? `Dashed line: ${short(ordered)} ordered` : undefined}>
      <Plot name="value">
          <ComposedChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={LINE} />
            <XAxis type="number" dataKey="t" domain={['dataMin', 'dataMax']} {...axis} ticks={[data[0]!.t, data[data.length - 1]!.t]} tickFormatter={(t: number) => formatDay(new Date(t).toISOString().slice(0, 10))} />
            <YAxis {...axis} width={52} tickFormatter={tick} {...yScale(high * 1.05)} />
            <Tooltip content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof data)[number] | undefined
              return active && d ? <Tip title={d.text} rows={[['Date', formatDay(d.on)], ['Value', pesos(d.sent)]]} /> : null
            }} />
            {ordered > 0 && <ReferenceLine y={ordered} stroke={INK} strokeDasharray="4 4" />}
            <Line type="stepAfter" dataKey="sent" stroke={color} strokeWidth={2.5} dot={{ r: 5, fill: color, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 7 }} isAnimationActive={false} />
          </ComposedChart>
      </Plot>
    </Card>
  )
}

/** Days spent in each stage, side by side. */
export function StageTime({ p, color }: { p: Pursuit; color: string }) {
  const marks = p.history.filter((h) => h.stage)
  const spans = marks.map((m, i) => ({ stage: m.stage!, from: m.on, days: daysBetween(m.on, marks[i + 1]?.on ?? p.handoffOn ?? p.closedOn ?? asOf) }))
  const total = Math.max(1, spans.reduce((n, s) => n + s.days, 0))
  const name = (s: Stage) => STAGES.find((x) => x.id === s)!.label
  return (
    <Card title="Time in each stage" note={`${total} days in all`}>
      <div className="flex h-8 gap-0.5" role="img" aria-label={spans.map((s) => `${name(s.stage)} ${s.days} days`).join(', ')}>
        {spans.filter((s) => s.days > 0).map((s, i, a) => <span key={s.stage} title={`${name(s.stage)}: ${s.days} days`} className="min-w-1.5 origin-left animate-grow-x rounded-[4px]" style={{ width: `${(s.days / total) * 100}%`, background: color, opacity: 0.3 + (0.7 * (i + 1)) / a.length }} />)}
      </div>
      <ol className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAGES.map((st) => {
          const s = spans.find((x) => x.stage === st.id)
          return <li key={st.id} className="text-xs text-mute"><span className="block font-medium text-ink">{st.label}</span>{s ? <><span className="num block text-lg font-semibold text-ink">{s.days} days</span>from {formatDay(s.from)}</> : STAGES.findIndex((x) => x.id === p.stage) > STAGES.indexOf(st) ? 'Skipped' : 'Not reached'}</li>
        })}
      </ol>
    </Card>
  )
}

/** Parts of one total in a single bar. Each part is named on hover and to screen readers. */
export function Split({ parts, color }: { parts: { label: string; value: number; text: string }[]; color: string }) {
  const total = Math.max(1, parts.reduce((n, p) => n + p.value, 0))
  const shown = parts.filter((p) => p.value > 0)
  return (
    <span className="mt-2 block">
      <span role="img" aria-label={shown.map((p) => `${p.label} ${p.text}`).join(', ')} className="flex h-3 gap-0.5 overflow-hidden rounded-[4px] bg-side">
        {parts.map((p, i) => p.value > 0 && <span key={p.label} title={`${p.label}: ${p.text}`} className="origin-left animate-grow-x" style={{ width: `${(p.value / total) * 100}%`, background: color, opacity: 1 - (i * 0.72) / Math.max(1, parts.length - 1) }} />)}
      </span>
      <span aria-hidden className="mt-1.5 flex flex-wrap gap-x-2.5 text-[11px] leading-4 text-mute">
        {parts.map((p, i) => p.value > 0 && <span key={p.label} className="inline-flex items-center gap-1 whitespace-nowrap"><span className="size-2 rounded-[2px]" style={{ background: color, opacity: 1 - (i * 0.72) / Math.max(1, parts.length - 1) }} />{p.label}</span>)}
      </span>
    </span>
  )
}

export function Spark({ values, color }: { values: number[]; color: string }) {
  const top = Math.max(1, ...values)
  return (
    <span aria-hidden className="mt-2 flex h-8 items-end gap-[3px]">
      {values.map((v, i) => <span key={i} className="flex-1 rounded-t-[2px]" style={{ height: `${Math.max(5, (v / top) * 100)}%`, background: color, opacity: i === values.length - 1 ? 1 : 0.4 }} />)}
    </span>
  )
}
