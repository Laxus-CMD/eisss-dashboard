// The Overview's chart, one question at a time: sales against target, or billed against collected.
// Kept apart so the chart library loads after the page.
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { stillMotion } from '../../lib'
import { peso, shortPeso } from '../../pms/rules'
import { axis, CARD, ChartTip, GRID, INK, MUTE } from '../../pms/pages/chartkit'
import { SERIES, type Month, type Topic } from './figures'

export default function Performance({ data, topic }: { data: Month[]; topic: Topic }) {
  const on = new Set(data.filter((d) => d.on).map((d) => d.label))
  const series = SERIES[topic]
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity="0.22" /><stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} interval={0} padding={{ left: 16, right: 4 }} height={32} tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => (
          <text x={x} y={y + 16} textAnchor="middle" fontSize={12} fontWeight={on.has(payload.value) ? 600 : 400} fill={on.has(payload.value) ? INK : MUTE}>{payload.value}</text>
        )} />
        <YAxis {...axis} width={52} tickCount={4} tickFormatter={shortPeso} />
        <Tooltip cursor={{ stroke: MUTE, strokeDasharray: '3 3' }} content={({ active, payload }) => {
          const d = payload?.[0]?.payload as Month | undefined
          if (!active || !d) return null
          const rows: ([string, string] | [string, string, string])[] = series.map((s) => [s.name, peso(d[s.key]), s.color])
          return <ChartTip title={d.label} rows={topic === 'sales' ? [...rows, ['Target', peso(d.target)]] : rows} />
        }} />
        {topic === 'sales' && <ReferenceLine y={data[0]?.target ?? 0} stroke={MUTE} strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain" />}
        {series.map((s) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} strokeLinecap="round" fill={s.fill ? `url(#fill-${s.key})` : 'none'} dot={false} activeDot={{ r: 6, fill: CARD, stroke: s.color, strokeWidth: 3 }} isAnimationActive={!stillMotion()} animationDuration={600} />)}
      </AreaChart>
    </ResponsiveContainer>
  )
}
