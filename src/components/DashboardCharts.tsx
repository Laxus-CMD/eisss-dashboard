import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { peso, shortPeso, type Health } from '../pms/rules'
import { axis, ChartTip, GRID, MUTE } from '../pms/pages/chartkit'
import { useFilter, useMetrics } from './dashboard/metrics'

// Monochrome: money out is a light grey, money in is graphite. The legend names both.
export const SPEND = 'rgb(var(--silver))'
export const COLLECTED = 'rgb(var(--ink))'
const HEALTH_FILL: Record<Health, string> = { 'Over Budget': 'rgb(var(--late))', 'On Track': 'rgb(var(--good-mark))', 'Under Budget': 'rgb(var(--silver))' }
const calm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Approved spend against money collected, one month per pair, on one axis. Bars ease to new values when the period or manager changes. */
export function Cashflow() {
  const m = useMetrics()
  const { months } = useFilter()
  const data = m.cash
  const last = data[data.length - 1]?.month
  return (
    <div className="h-64" role="img" aria-label={data.map((d) => `${d.month}: spent ${shortPeso(d.spend)}, collected ${shortPeso(d.collected)}`).join('; ')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barGap={2} barCategoryGap={months === 12 ? '22%' : '32%'}>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="2 4" />
          <XAxis dataKey="month" {...axis} />
          <YAxis {...axis} width={52} tickFormatter={shortPeso} />
          <Tooltip cursor={{ fill: 'rgb(var(--paper))' }} content={({ active, payload, label }) => active && payload?.length ? <ChartTip title={label === last ? `${label} (to date)` : String(label)} rows={[['Spent', peso(Number(payload[0]!.value)), SPEND], ['Collected', peso(Number(payload[1]!.value)), COLLECTED], ['Net', peso(Number(payload[1]!.value) - Number(payload[0]!.value))]]} /> : null} />
          <Bar dataKey="spend" name="Spent" fill={SPEND} radius={[4, 4, 0, 0]} isAnimationActive={!calm()} animationDuration={300} />
          <Bar dataKey="collected" name="Collected" fill={COLLECTED} radius={[4, 4, 0, 0]} isAnimationActive={!calm()} animationDuration={300} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Approved spend for each month. */
export function SpendByMonth() {
  const { cash } = useMetrics()
  const last = cash[cash.length - 1]?.month
  return (
    <section aria-label="Spending by month" className="surface flex flex-col">
      <h2 className="card-title">Spending by month</h2>
      <p className="text-xs text-mute">Approved cost entries, last {cash.length} months</p>
      <div className="mt-4 h-64" role="img" aria-label={cash.map((d) => `${d.month}: ${shortPeso(d.spend)}`).join('; ')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={cash} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="month" {...axis} />
            <YAxis {...axis} width={52} tickFormatter={shortPeso} />
            <Tooltip cursor={{ fill: 'rgb(var(--paper))' }} content={({ active, payload, label }) => active && payload?.length ? <ChartTip title={label === last ? `${label} (to date)` : String(label)} rows={[['Spent', peso(Number(payload[0]!.value))]]} /> : null} />
            <Bar dataKey="spend" name="Spent" fill={COLLECTED} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

/** Share of budget spent on the biggest projects in progress, with the 100% line drawn in. */
export function BudgetUse() {
  const m = useMetrics()
  const rows = [...m.rows].sort((a, b) => b.budget - a.budget).slice(0, 8).map((r) => ({ name: r.p.name, wo: r.p.woNumber, budget: r.budget, spent: r.spent, pct: Math.round(r.used * 100), health: r.budgetState }))
  const top = Math.ceil(Math.max(110, ...rows.map((r) => r.pct)) / 25) * 25
  const ticks = Array.from({ length: top / 25 + 1 }, (_, i) => i * 25)
  return (
    <section aria-label="Budget used, largest projects" className="surface flex flex-col">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-base font-semibold">Budget used, largest projects</h2><p className="text-xs text-mute">Approved spend as a share of each budget</p></div>
        <p className="flex flex-wrap gap-4 text-xs text-mute">
          {(Object.keys(HEALTH_FILL) as Health[]).map((h) => <span key={h} className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: HEALTH_FILL[h] }} />{h}</span>)}
          <span className="flex items-center gap-2"><span aria-hidden className="h-3 border-l border-dashed border-ink" />Full budget</span>
        </p>
      </div>
      <div className="h-72" role="img" aria-label={rows.map((r) => `${r.name}: ${r.pct}% of budget, ${r.health}`).join('; ')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, bottom: 0, left: 0 }} barCategoryGap="30%">
            <CartesianGrid horizontal={false} stroke={GRID} strokeDasharray="2 4" />
            <XAxis type="number" domain={[0, top]} ticks={ticks} {...axis} tickFormatter={(v) => `${v}%`} />
            <YAxis type="category" dataKey="name" {...axis} width={170} tickFormatter={(v: string) => (v.length > 24 ? `${v.slice(0, 23)}…` : v)} />
            <ReferenceLine x={100} stroke="rgb(var(--ink))" strokeDasharray="3 3" />
            <Tooltip cursor={{ fill: 'rgb(var(--paper))' }} content={({ active, payload }) => { if (!active || !payload?.length) return null; const r = payload[0]!.payload as (typeof rows)[number]; return <ChartTip title={`${r.wo} · ${r.name}`} rows={[['Budget', peso(r.budget)], ['Spent', peso(r.spent)], ['Used', `${r.pct}%`], ['Health', r.health, HEALTH_FILL[r.health]]]} /> }} />
            <Bar dataKey="pct" radius={[0, 4, 4, 0]} isAnimationActive={!calm()} animationDuration={300}>
              {rows.map((r) => <Cell key={r.wo} fill={HEALTH_FILL[r.health]} />)}
              <LabelList dataKey="pct" position="right" formatter={(v: number) => `${v}%`} style={{ fill: MUTE, fontSize: 12 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
