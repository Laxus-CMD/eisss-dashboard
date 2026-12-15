// Monthly performance: one chart with a switch, a table for exact amounts and three figures that sum it up.
import { Activity, ChartColumn, Table2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { peso } from '../../pms/rules'
import { short } from '../../sales'
import { Card, Stats } from '../Card'
import Switch from '../Switch'
import { pct, SERIES, type Month, type Topic } from './figures'

const Performance = lazy(() => import('./Performance'))

export default function Trend({ months, withBilling, className }: { months: Month[]; withBilling: boolean; className?: string }) {
  const [topic, setTopic] = useState<Topic>('sales')
  const [asTable, setAsTable] = useState(false)
  const series = SERIES[topic], target = months[0]!.target
  const sum = (k: 'booked' | 'billed' | 'collected') => months.reduce((s, d) => s + d[k], 0)
  const best = months.reduce((a, b) => (b.booked > a.booked ? b : a))
  const swap = asTable ? 'Show the chart' : 'Show as a table'
  const stats: [string, string][] = topic === 'sales'
    ? [['Monthly average', short(sum('booked') / months.length)], ['Best month', best.label], ['Months on target', `${months.filter((d) => d.booked >= target).length} of ${months.length}`]]
    : [['Billed this year', short(sum('billed'))], ['Collected this year', short(sum('collected'))], ['Collected of billed', sum('billed') ? pct(sum('collected') / sum('billed')) : 'None yet']]
  const action = (
    <div className="flex items-center gap-2">
      {withBilling && <Switch label="Chart" value={topic} onChange={setTopic} options={[{ id: 'sales', label: 'Sales' }, { id: 'billing', label: 'Billing' }]} />}
      <button type="button" onClick={() => setAsTable(!asTable)} aria-label={swap} title={swap} className="ctl grid aspect-square place-items-center rounded-full border border-line text-mute transition-colors hover:border-silver hover:text-ink">
        {asTable ? <ChartColumn size={16} aria-hidden /> : <Table2 size={16} aria-hidden />}
      </button>
    </div>
  )
  return (
    <Card title="Performance" icon={Activity} hue={topic} className={className} action={action}>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-mute">
        {series.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />{s.name}</li>)}
        {topic === 'sales' && <li className="flex items-center gap-2"><span aria-hidden className="w-4 border-t-2 border-dashed border-mute" />Target {short(target)}</li>}
      </ul>
      {asTable ? (
        <div className="flex-1 overflow-x-auto">
          <table className="num w-full text-right text-sm">
            <thead className="text-xs text-mute"><tr><th scope="col" className="py-2 text-left font-normal">Month</th>{series.map((s) => <th key={s.key} scope="col" className="py-2 pl-4 font-normal">{s.name}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{months.map((d) => <tr key={d.key}><th scope="row" className="py-2 text-left font-normal">{d.label}</th>{series.map((s) => <td key={s.key} className="py-2 pl-4">{peso(d[s.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative min-h-64 flex-1" role="img" aria-label={months.map((d) => `${d.label}: ${series.map((s) => `${s.name.toLowerCase()} ${short(d[s.key])}`).join(', ')}`).join('; ')}>
          <div className="absolute inset-0"><Suspense fallback={<div role="status" aria-label="Loading" className="h-full rounded-box bg-paper" />}><Performance data={months} topic={topic} /></Suspense></div>
        </div>
      )}
      <Stats items={stats} />
    </Card>
  )
}
