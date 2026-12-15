// The business on one screen: how it is doing, what needs someone and where to go next. Charts first, words only as labels.
import { ChartColumn, Table2 } from 'lucide-react'
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { TERRITORIES, type Slug } from '../../data/salesData'
import { cn, formatDay } from '../../lib'
import { href } from '../../nav'
import { addDays } from '../../pms/model'
import { today } from '../../pms/clock'
import { peso, shortPeso } from '../../pms/rules'
import { useSession } from '../../pms/store'
import { figures, PERIODS, short, type Period } from '../../sales'
import Picker from '../Picker'
import { COLOR } from '../territories/PhMap'
import Folder, { MARKS } from './Folder'
import { NeedsList, Upcoming } from './lists'
import { Bar, Card, FigureStrip, healthParts, Parts, pct, Rows, Switch, type Figure } from './marks'
import type { ProjectRow } from './metrics'
import { overview, sections, SERIES } from './figures'
import { attention, commitments } from './work'

const Performance = lazy(() => import('./Performance'))
const FILL = { Healthy: 'bg-good-mark', 'At risk': 'bg-soon-mark', Critical: 'bg-late' }
const RISK = { Critical: 0, 'At risk': 1, Healthy: 2 }
const DAYS = 30

/** One square per project, worst first. Each opens its project. */
function HealthGrid({ rows }: { rows: ProjectRow[] }) {
  const sorted = [...rows].sort((a, b) => RISK[a.state] - RISK[b.state] || b.used - a.used)
  return (
    <ul className="grid grid-cols-10 gap-1">
      {sorted.map((r) => <li key={r.p.id}><a href={`${href('Add/Edit Projects')}?open=${r.p.id}`} title={`${r.p.name}: ${r.state}`} aria-label={`${r.p.name}: ${r.state}`} className={cn('block aspect-square rounded-mark transition-opacity hover:opacity-70', FILL[r.state])} /></li>)}
    </ul>
  )
}

const Column = ({ title, to, children }: { title: string; to: string; children: ReactNode }) => (
  <section aria-label={title} className="flex flex-col p-5">
    <h3 className="mb-3"><a href={to} className="text-sm font-medium text-mute transition-colors hover:text-ink">{title}</a></h3>
    {children}
  </section>
)

export default function Overview({ controls }: { controls?: ReactNode }) {
  const { db, user, can } = useSession()
  const [period, setPeriod] = useState<Period>('quarter')
  const [slug, setSlug] = useState<Slug | ''>('')
  const [asTable, setAsTable] = useState(false)
  const see = useMemo(() => sections(can), [can])
  const o = useMemo(() => overview(db, period, slug || null), [db, period, slug])
  const needs = useMemo(() => attention(db, o.m, user.id, can, true), [db, o.m, user.id, can])
  const due = useMemo(() => commitments(db, o.m, can, { days: DAYS, tasks: 'critical' }), [db, o.m, can])
  const { m, sales } = o
  const reach = sales.booked / sales.target
  const territories = (s?: string) => `#/territories${s ? `/${s}` : ''}?period=${period}`
  const openDocs = (list: { status: string }[]) => list.filter((d) => !['Completed', 'Rejected', 'Draft'].includes(d.status)).length
  const soon = due.filter((d) => (d.kind === 'Invoice' || d.kind === 'Billing') && d.date <= addDays(today(), 14)).length
  const dueSoon = due.filter((d) => d.kind === 'Invoice').reduce((s, d) => s + (d.amount ?? 0), 0)

  const strip: Figure[] = [
    { label: 'Booked sales', value: short(sales.booked), note: <>{pct(reach)} of target{sales.change !== null && <span className={cn('ml-2 font-medium', sales.change < 0 ? 'text-late' : 'text-good')}>{sales.change < 0 ? '↓' : '↑'} {Math.abs(sales.change)}%</span>}</>, to: territories(slug), mark: <Bar value={reach} plan={o.range.elapsed} label={`${pct(reach)} of target, ${pct(o.range.elapsed)} of the ${period} gone`} /> },
    { label: 'Open pipeline', value: short(sales.pipeline), note: `${sales.open.length} pursuits`, to: territories(slug), mark: <Parts parts={[{ name: 'Slow', value: sales.slow.length, text: `${sales.slow.length} pursuits`, fill: 'bg-soon-mark' }, { name: 'Moving', value: sales.open.length - sales.slow.length, text: `${sales.open.length - sales.slow.length} pursuits`, fill: 'bg-ink' }]} /> },
  ]
  if (see.projects) strip.push({ label: 'Active projects', value: String(m.rows.length), note: `${m.health['At risk'] + m.health.Critical} need care`, to: `${href('Add/Edit Projects')}?view=active`, mark: <Bar value={m.completion.actual} plan={m.completion.plan} label={`${pct(m.completion.actual)} of phases done, plan ${pct(m.completion.plan)}`} /> })
  if (see.billing) strip.push({ label: 'To collect', value: shortPeso(m.receivable), note: o.owed.old ? <span className="font-medium text-late">{shortPeso(o.owed.old)} over 30 days</span> : 'None over 30 days', to: href('Project Milestones'), mark: <Parts parts={[{ name: 'Over 30 days late', value: o.owed.old, text: shortPeso(o.owed.old), fill: 'bg-late' }, { name: 'Up to 30 days late', value: o.owed.recent, text: shortPeso(o.owed.recent), fill: 'bg-soon-mark' }, { name: 'Not due', value: o.owed.notDue, text: shortPeso(o.owed.notDue), fill: 'bg-silver' }]} /> })

  const folders = [
    { show: see.sales, hue: 'f1' as const, mark: MARKS.projects, title: 'Sales', count: `${sales.slow.length} slow`, to: territories(slug) },
    { show: see.projects, hue: 'f2' as const, mark: MARKS.documents, title: 'Projects', count: `${m.status.Planned} planned`, to: `${href('Add/Edit Projects')}?view=planned` },
    { show: see.purchasing, hue: 'f4' as const, mark: MARKS.resources, title: 'Purchasing', count: `${openDocs(db.prs) + openDocs(db.pos) + openDocs(db.rfps)} open`, to: href('Purchase Requisitions') },
    { show: see.billing, hue: 'f3' as const, mark: MARKS.finance, title: 'Billing', count: `${soon} due in 14 days`, to: href('Project Milestones') },
  ].filter((f) => f.show)
  const series = SERIES.filter((s) => see.billing || s.key === 'booked')
  const ops = 1 + Number(see.projects) + Number(see.billing)
  return (
    <div className="mx-auto max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="num text-sm text-mute">{formatDay(o.range.from, { month: 'short', day: 'numeric' })} to {formatDay(o.range.to, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          <Switch label="Period" value={period} onChange={setPeriod} options={PERIODS} />
          <Picker aria-label="Territory" value={slug} onChange={(e) => setSlug(e.target.value as Slug | '')} className="input w-44">
            <option value="">All territories</option>
            {TERRITORIES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
          </Picker>
        </div>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12">
        <div className="lg:col-span-12">
          <FigureStrip label="Headline figures" items={strip} />
          {slug && (see.projects || see.billing) && <p className="mt-2 text-xs text-mute">Project and billing figures show all territories.</p>}
        </div>

        <nav aria-label="Workspaces" className="max-lg:order-2 lg:col-span-12">
          <ul className="flex gap-2 overflow-x-auto rounded-box border border-line bg-card p-2 md:grid" style={{ gridTemplateColumns: `repeat(${folders.length}, minmax(0, 1fr))` }}>
            {folders.map((f) => (
              <li key={f.title} className="w-52 shrink-0 md:w-auto">
                <a href={f.to} className="group flex items-center gap-4 rounded-inset px-3 py-2 transition-colors hover:bg-paper md:max-lg:flex-col md:max-lg:gap-2 md:max-lg:text-center">
                  <Folder hue={f.hue} mark={f.mark} className="h-16" />
                  <span className="min-w-0"><span className="block truncate font-semibold">{f.title}</span><span className="num block truncate text-xs text-mute">{f.count}</span></span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Card title="Performance" className="max-lg:order-3 lg:col-span-8"
          action={<button type="button" onClick={() => setAsTable(!asTable)} aria-label={asTable ? 'Show the chart' : 'Show as a table'} title={asTable ? 'Show the chart' : 'Show as a table'} className="ctl -mr-2 grid aspect-square place-items-center rounded-inset text-mute transition-colors hover:bg-paper hover:text-ink">{asTable ? <ChartColumn size={15} aria-hidden /> : <Table2 size={15} aria-hidden />}</button>}>
          <ul className="flex flex-wrap gap-x-4 px-5 text-xs text-mute">
            {series.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />{s.name}</li>)}
            <li className="flex items-center gap-2"><span aria-hidden className="w-4 border-t-2 border-dashed border-mute" />Target {short(o.months[0]!.target)}</li>
          </ul>
          {asTable ? (
            <div className="flex-1 overflow-x-auto px-5 pb-4">
              <table className="num w-full text-right text-sm">
                <thead className="text-xs text-mute"><tr><th scope="col" className="py-2 text-left font-normal">Month</th>{series.map((s) => <th key={s.key} scope="col" className="py-2 pl-4 font-normal">{s.name}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">{o.months.map((d) => <tr key={d.key}><th scope="row" className="py-1 text-left font-normal">{d.label}</th>{series.map((s) => <td key={s.key} className="py-1 pl-4">{peso(d[s.key])}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : (
          <div className="relative min-h-64 flex-1 px-5 pb-4 pt-2" role="img" aria-label={o.months.map((d) => `${d.label}: booked ${short(d.booked)}${see.billing ? `, billed ${short(d.billed)}, collected ${short(d.collected)}` : ''}`).join('; ')}>
            <div className="absolute inset-x-5 bottom-4 top-2"><Suspense fallback={<div role="status" aria-label="Loading" className="h-full rounded-inset bg-paper" />}><Performance data={o.months} withBilling={see.billing} /></Suspense></div>
          </div>)}
        </Card>
        <NeedsList title="Needs attention" list={needs} className="max-lg:order-1 lg:col-span-4" />

        <section aria-label="Operations" className={cn('grid divide-y divide-line rounded-box border border-line bg-card max-lg:order-4 md:divide-x md:divide-y-0 lg:col-span-12', ops === 3 ? 'md:grid-cols-3' : ops === 2 ? 'md:grid-cols-2' : '')}>
          <Column title="Pipeline by stage" to={territories(slug)}>
            <Rows rows={o.stages.map((s) => ({ name: s.label, note: String(s.open), value: s.pipeline, text: s.pipeline ? short(s.pipeline) : 'No value yet' }))} />
          </Column>
          {see.projects && (
            <Column title="Project health" to={`${href('Add/Edit Projects')}?view=risk`}>
              <HealthGrid rows={m.rows} />
              <ul className="mt-auto grid grid-cols-3 gap-2 pt-4">
                {healthParts(m.health).map((p) => <li key={p.name}><span className="num block text-xl font-semibold">{p.value}</span><span className="flex items-center gap-2 text-xs text-mute"><span aria-hidden className={cn('size-2 rounded-full', p.fill)} />{p.name}</span></li>)}
              </ul>
            </Column>
          )}
          {see.billing && (
            <Column title="Billing and collections" to={href('Project Milestones')}>
              <Rows rows={[
                { name: 'Billed', value: o.billing.billed, text: shortPeso(o.billing.billed), fill: 'bg-mute' },
                { name: 'Collected', value: o.billing.collected, text: shortPeso(o.billing.collected), fill: 'bg-mute/55' },
                { name: 'Due in 30 days', value: dueSoon, text: shortPeso(dueSoon), fill: 'bg-silver' },
              ]} />
            </Column>
          )}
        </section>

        <Upcoming items={due} days={DAYS} link={see.billing ? { to: href('Project Milestones'), text: 'Billing' } : undefined} className="max-lg:order-5 lg:col-span-8" />
        <Card title="Territories" link={{ to: territories(), text: 'Map' }} className="max-lg:order-6 lg:col-span-4">
          <ul className="flex flex-1 flex-col justify-around px-2 pb-2">
            {TERRITORIES.map((t) => {
              const f = figures(t.slug, period), share = f.booked / f.target
              return (
                <li key={t.slug}>
                  <a href={territories(t.slug)} className={cn('block rounded-inset px-3 py-3 transition-colors hover:bg-paper', slug && slug !== t.slug && 'opacity-50')}>
                    <span className="flex items-baseline gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: COLOR[t.slug] }} /><span className="text-sm font-medium">{t.name}</span><span className="num ml-auto font-semibold">{short(f.booked)}</span></span>
                    <span role="img" aria-label={`${pct(share)} of target`} className="relative mt-2 block h-2 rounded-full bg-line"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: pct(Math.min(1, share)), background: COLOR[t.slug] }} /></span>
                    <span className="num mt-1 flex justify-between text-xs text-mute"><span>{pct(share)} of target</span><span>{short(f.pipeline)} open</span></span>
                  </a>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    </div>
  )
}
