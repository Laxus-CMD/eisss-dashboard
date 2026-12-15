// The business on one screen: how it is doing, what needs someone and where to go next. Charts first, words only as labels.
import { Filter, FolderKanban, HandCoins, HeartPulse, MapPinned, TrendingUp, Wallet } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { TERRITORIES, type Slug } from '../../data/salesData'
import { cn, formatDay } from '../../lib'
import { href } from '../../nav'
import { addDays } from '../../pms/model'
import { today } from '../../pms/clock'
import { shortPeso } from '../../pms/rules'
import { useSession } from '../../pms/store'
import { figures, PERIODS, short, type Period } from '../../sales'
import { Card, HUE, Kpi, type Figure } from '../Card'
import { Meter, Parts, Ring, Rows } from '../Meter'
import Picker from '../Picker'
import Switch from '../Switch'
import { COLOR } from '../territories/PhMap'
import Folder, { MARKS } from './Folder'
import { healthParts, overview, pct, sections } from './figures'
import { NeedsList, Upcoming } from './lists'
import Trend from './Trend'
import { attention, commitments } from './work'

const DAYS = 30
const LATE = 'rgb(var(--late))', SOON = 'rgb(var(--soon-mark))', REST = 'rgb(var(--silver))'

export default function Overview({ controls }: { controls?: ReactNode }) {
  const { db, user, can } = useSession()
  const [period, setPeriod] = useState<Period>('quarter')
  const [slug, setSlug] = useState<Slug | ''>('')
  const see = useMemo(() => sections(can), [can])
  const o = useMemo(() => overview(db, period, slug || null), [db, period, slug])
  const needs = useMemo(() => attention(db, o.m, user.id, can, true), [db, o.m, user.id, can])
  const due = useMemo(() => commitments(db, o.m, can, { days: DAYS, tasks: 'critical' }), [db, o.m, can])
  const { m, sales, owed } = o
  const reach = sales.booked / sales.target
  const billing = href('Project Milestones')
  const territories = (s?: string) => `#/territories${s ? `/${s}` : ''}?period=${period}`
  const projects = (view: string) => `${href('Add/Edit Projects')}?view=${view}`
  const openDocs = (list: { status: string }[]) => list.filter((d) => !['Completed', 'Rejected', 'Draft'].includes(d.status)).length
  const soon = due.filter((d) => (d.kind === 'Invoice' || d.kind === 'Billing') && d.date <= addDays(today(), 14)).length
  const dueSoon = due.filter((d) => d.kind === 'Invoice').reduce((s, d) => s + (d.amount ?? 0), 0)
  const slow = sales.slow.length, moving = sales.open.length - slow

  const kpis: Figure[] = [
    {
      label: 'Booked sales', icon: TrendingUp, hue: 'sales', value: short(sales.booked), change: sales.change, note: `${pct(reach)} of target`, to: territories(slug),
      mark: <Meter value={reach} plan={o.range.elapsed} color={HUE.sales} label={`${pct(reach)} of target, ${pct(o.range.elapsed)} of the ${period} gone`} />,
    },
    {
      label: 'Open pipeline', icon: Filter, hue: 'sales', value: short(sales.pipeline), note: `${sales.open.length} pursuits`, to: territories(slug),
      mark: <Parts parts={[{ name: 'Moving', value: moving, text: `${moving} pursuits`, color: HUE.sales }, { name: 'Slow', value: slow, text: `${slow} pursuits`, color: REST }]} />,
    },
  ]
  if (see.projects) kpis.push({
    label: 'Active projects', icon: FolderKanban, hue: 'projects', value: String(m.rows.length), note: `${m.health['At risk'] + m.health.Critical} need care`, to: projects('active'),
    mark: <Meter value={m.completion.actual} plan={m.completion.plan} color={HUE.projects} label={`${pct(m.completion.actual)} of phases done, plan ${pct(m.completion.plan)}`} />,
  })
  if (see.billing) kpis.push({
    label: 'To collect', icon: HandCoins, hue: 'billing', value: shortPeso(m.receivable), to: billing,
    note: owed.old ? <span className="font-medium text-late">{shortPeso(owed.old)} over 30 days</span> : 'None over 30 days',
    mark: <Parts parts={[{ name: 'Not due', value: owed.notDue, text: shortPeso(owed.notDue), color: HUE.billing }, { name: 'Up to 30 days late', value: owed.recent, text: shortPeso(owed.recent), color: SOON }, { name: 'Over 30 days late', value: owed.old, text: shortPeso(owed.old), color: LATE }]} />,
  })

  const folders = [
    { show: see.sales, hue: 'sales' as const, mark: MARKS.projects, title: 'Sales', count: `${slow} slow`, to: territories(slug) },
    { show: see.projects, hue: 'projects' as const, mark: MARKS.documents, title: 'Projects', count: `${m.status.Planned} planned`, to: projects('planned') },
    { show: see.purchasing, hue: 'buying' as const, mark: MARKS.resources, title: 'Purchasing', count: `${openDocs(db.prs) + openDocs(db.pos) + openDocs(db.rfps)} open`, to: href('Purchase Requisitions') },
    { show: see.billing, hue: 'billing' as const, mark: MARKS.finance, title: 'Billing', count: `${soon} due in 14 days`, to: billing },
  ].filter((f) => f.show)
  const third = cn('col-span-2 max-lg:order-4', { 1: 'lg:col-span-12', 2: 'lg:col-span-6', 3: 'lg:col-span-4' }[1 + Number(see.projects) + Number(see.billing)])
  const health = healthParts(m.health)
  return (
    <div className="mx-auto max-w-screen-2xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="num text-sm text-mute">{formatDay(o.range.from, { month: 'short', day: 'numeric' })} to {formatDay(o.range.to, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {controls}
          <Switch label="Period" value={period} onChange={setPeriod} options={PERIODS} />
          <Picker aria-label="Territory" value={slug} onChange={(e) => setSlug(e.target.value as Slug | '')} className="input w-44">
            <option value="">All territories</option>
            {TERRITORIES.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
          </Picker>
        </div>
      </header>
      {slug && (see.projects || see.billing) && <p className="mb-4 text-xs text-mute">Project and billing figures show all territories.</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-12">
        {kpis.map((k, i) => <div key={k.label} className={cn({ 2: 'lg:col-span-6', 3: 'lg:col-span-4', 4: 'lg:col-span-3' }[kpis.length], kpis.length === 3 && i === 0 && 'max-lg:col-span-2')}><Kpi {...k} /></div>)}

        <Trend months={o.months} withBilling={see.billing} className="col-span-2 max-lg:order-2 lg:col-span-8" />
        <NeedsList title="Needs attention" list={needs} className="col-span-2 max-lg:order-1 lg:col-span-4" />

        <nav aria-label="Workspaces" className="col-span-2 max-lg:order-3 lg:col-span-12">
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:flex">
            {folders.map((f) => (
              <li key={f.title} className="min-w-0 flex-1">
                <a href={f.to} className="surface group flex h-full items-center gap-5 transition-colors hover:border-silver max-sm:flex-col max-sm:items-start max-sm:gap-3">
                  <Folder hue={f.hue} mark={f.mark} className="h-16" />
                  <span className="min-w-0"><span className="block truncate text-base font-medium">{f.title}</span><span className="num block truncate text-xs text-mute">{f.count}</span></span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Card title="Pipeline by stage" icon={Filter} hue="sales" link={{ to: territories(slug), text: 'Open' }} className={third}>
          <Rows rows={o.stages.map((s) => ({ name: s.label, note: String(s.open), value: s.pipeline, text: s.pipeline ? short(s.pipeline) : 'No value yet', color: HUE.sales }))} />
        </Card>
        {see.projects && (
          <Card title="Project health" icon={HeartPulse} hue="projects" link={{ to: projects('risk'), text: 'At risk' }} className={third}>
            <div className="flex flex-1 flex-wrap items-center justify-center gap-x-8 gap-y-5">
              <Ring parts={health} value={pct(m.rows.length ? m.health.Healthy / m.rows.length : 0)} caption="healthy" />
              <ul className="grid min-w-28 flex-1 gap-4">
                {health.map((p) => <li key={p.name} className="flex items-center gap-3 text-sm"><span aria-hidden className="size-2 rounded-full" style={{ background: p.color }} /><span className="text-mute">{p.name}</span><span className="num ml-auto text-base font-medium">{p.value}</span></li>)}
              </ul>
            </div>
          </Card>
        )}
        {see.billing && (
          <Card title="Billing and collections" icon={Wallet} hue="billing" link={{ to: billing, text: 'Open' }} className={third}>
            <Rows thick rows={[
              { name: 'Billed', value: o.billing.billed, text: shortPeso(o.billing.billed), color: HUE.plain },
              { name: 'Collected', value: o.billing.collected, text: shortPeso(o.billing.collected), color: HUE.billing },
              { name: 'Due in 30 days', value: dueSoon, text: shortPeso(dueSoon), color: SOON },
            ]} />
          </Card>
        )}

        <Upcoming items={due} days={DAYS} link={see.billing ? { to: billing, text: 'Billing' } : undefined} className="col-span-2 max-lg:order-5 lg:col-span-8" />
        <Card title="Territories" icon={MapPinned} hue="sales" link={{ to: territories(), text: 'Map' }} className="col-span-2 max-lg:order-6 lg:col-span-4">
          <ul className="-mx-3 -mb-2 flex flex-1 flex-col justify-around">
            {TERRITORIES.map((t) => {
              const f = figures(t.slug, period), share = f.booked / f.target
              return (
                <li key={t.slug}>
                  <a href={territories(t.slug)} className={cn('block rounded-box p-3 transition-colors hover:bg-paper', slug && slug !== t.slug && 'opacity-50')}>
                    <span className="mb-2 flex items-baseline"><span className="font-medium">{t.name}</span><span className="num ml-auto text-base font-medium">{short(f.booked)}</span></span>
                    <Meter value={share} color={COLOR[t.slug]} label={`${pct(share)} of target`} />
                    <span className="num mt-2 flex justify-between text-xs text-mute"><span>{pct(share)} of target</span><span>{short(f.pipeline)} open</span></span>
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
