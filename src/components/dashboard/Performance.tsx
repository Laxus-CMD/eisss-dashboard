// The Overview's one chart: what was booked, billed and collected each month. Kept apart so the chart library loads after the page.
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { peso, shortPeso } from '../../pms/rules'
import { axis, ChartTip, GRID, INK, MUTE } from '../../pms/pages/chartkit'
import { SERIES, type Month } from './figures'

export default function Performance({ data, withBilling }: { data: Month[]; withBilling: boolean }) {
  const series = SERIES.filter((s) => withBilling || s.key === 'booked')
  const on = new Set(data.filter((d) => d.on).map((d) => d.label))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 12, right: 0, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} interval={0} tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => (
          <text x={x} y={y + 12} textAnchor="middle" fontSize={12} fontWeight={on.has(payload.value) ? 600 : 400} fill={on.has(payload.value) ? INK : MUTE}>{payload.value}</text>
        )} />
        <YAxis {...axis} width={48} tickFormatter={shortPeso} />
        <Tooltip cursor={{ fill: 'rgb(var(--paper))' }} content={({ active, payload }) => {
          const d = payload?.[0]?.payload as Month | undefined
          return active && d ? <ChartTip title={d.label} rows={[...series.map((s): [string, string, string] => [s.name, peso(d[s.key]), s.color]), ['Sales target', peso(d.target)]]} /> : null
        }} />
        {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={series.length > 1 ? 16 : 24} isAnimationActive={false} />)}
        <ReferenceLine y={data[0]?.target ?? 0} stroke={MUTE} strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain" />
      </BarChart>
    </ResponsiveContainer>
  )
}
