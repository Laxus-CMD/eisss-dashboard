import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { STAGES, TERRITORIES, type Slug, type Territory } from '../../data/salesData'
import { cn, formatDay } from '../../lib'
import { go, useRoute } from '../../nav'
import { byStage, figures, groupBy, MEASURES, monthly, PERIODS, pesos, pursuitById, short, siteTotals, territoryOf, type Figures, type MapMeasure, type Period } from '../../sales'
import { Meter } from '../StatCard'
import { Ageing, Card, MonthlyBooked, Ranking, Spark, Split, StageFunnel, StageGrid } from './charts'
import PhMap, { COLOR } from './PhMap'
import PursuitPage from './PursuitPage'
import Records, { NONE, type Filters } from './Records'

const lastPeriod = (period: Period) => PERIODS.find((p) => p.id === period)!.last

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-line bg-card p-1">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={cn('ctl rounded-full px-3 text-[13px] font-medium transition duration-150 active:scale-[0.97]', value === o.id ? 'bg-ink text-white' : 'text-mute hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Change({ f, period }: { f: Figures; period: Period }) {
  if (f.change === null) return <span className="text-mute">{period === 'year' ? 'No 2025 sales to compare' : `Nothing booked ${lastPeriod(period)}`}</span>
  const Arrow = f.change < 0 ? ArrowDownRight : ArrowUpRight
  return (
    <span className={f.change < 0 ? 'text-late' : 'text-good'}>
      <Arrow size={14} aria-hidden className="mr-0.5 inline" />
      <b className="font-semibold">{f.change > 0 && '+'}{f.change}%</b> <span className="text-mute">vs same days {lastPeriod(period)}</span>
    </span>
  )
}

function Kpi({ label, value, note, onClick, children }: { label: string; value: string; note: ReactNode; onClick?: () => void; children?: ReactNode }) {
  const box = 'surface group flex flex-col !p-4 text-left first:col-span-2 lg:first:col-span-1'
  const body = (
    <>
      <span className="flex items-center justify-between text-[13px] font-medium text-mute">
        {label}
        {onClick && <ArrowRight size={14} aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5" />}
      </span>
      <span data-value className="num mt-1.5 block text-2xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">{value}</span>
      {children}
      <span className="num mt-auto block pt-2 text-xs">{note}</span>
    </>
  )
  return onClick
    ? <button type="button" data-kpi={label} onClick={onClick} className={cn(box, 'transition duration-150 hover:border-silver hover:shadow-sm active:scale-[0.99]')}>{body}</button>
    : <div data-kpi={label} className={box}>{body}</div>
}

function Kpis({ f, slug, period, drill }: { f: Figures; slug: Slug | null; period: Period; drill?: (change: Partial<Filters>) => void }) {
  const reach = Math.round((f.booked / f.target) * 100)
  const gone = Math.round(f.range.elapsed * 100)
  const on = (change: Partial<Filters>) => drill && (() => drill(change))
  const color = slug ? COLOR[slug] : '#25231f'
  const stages = byStage(f.open)
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
      <Kpi label="Booked sales" value={short(f.booked)} note={<Change f={f} period={period} />} onClick={on({ view: 'pos' })}>
        <Spark values={monthly(slug).map((m) => m.booked)} color={color} />
      </Kpi>
      <Kpi label="Of target" value={`${reach}%`} note={<span className="text-mute">of {short(f.target)}. {gone}% of the {period} has passed</span>}>
        <Meter percent={Math.min(100, reach)} mark={gone} label={`${reach}% of target, ${gone}% of the ${period} has passed`} />
      </Kpi>
      <Kpi label="Pipeline" value={short(f.pipeline)} note={<span className="text-mute">Sent, not yet booked</span>} onClick={on({ status: 'open' })}>
        <Split color={color} parts={stages.filter((s) => s.id !== 'pursuit').map((s) => ({ label: s.id === 'po' ? 'PO' : s.label, value: s.pipeline, text: short(s.pipeline) }))} />
      </Kpi>
      <Kpi label="Open pursuits" value={String(f.open.length)} note={f.slow.length ? <span className="font-medium text-soon">{f.slow.length} slow</span> : <span className="text-mute">None slow</span>} onClick={on({ status: f.slow.length ? 'slow' : 'open' })}>
        <Split color={color} parts={[{ label: 'Slow', value: f.slow.length, text: String(f.slow.length) }, { label: 'On pace', value: f.open.length - f.slow.length, text: String(f.open.length - f.slow.length) }]} />
      </Kpi>
      <Kpi label="Win rate" value={f.closed ? `${Math.round((f.won / f.closed) * 100)}%` : 'None yet'} note={<span className="text-mute">{f.won} won of {f.closed} closed</span>} onClick={on({ view: 'closed' })}>
        <Split color={color} parts={[{ label: 'Won', value: f.won, text: String(f.won) }, { label: 'Lost', value: f.closed - f.won, text: String(f.closed - f.won) }]} />
      </Kpi>
    </div>
  )
}

function Head({ title, code, back, range, children }: { title: string; code?: string; back?: string; range: Figures['range']; children: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {back && <a href={back} data-back className="ctl inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-mute hover:text-ink"><ArrowLeft size={15} aria-hidden />Territories</a>}
        <h1 className="flex items-baseline gap-2.5 text-[28px] font-semibold leading-9 tracking-tight">{title}{code && <span className="text-base font-medium text-mute">{code}</span>}</h1>
        <p className="num text-mute">{formatDay(range.from)} to {formatDay(range.to)} · Sample data</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </header>
  )
}

interface Shared { period: Period; setPeriod: (p: Period) => void; measure: MapMeasure; setMeasure: (m: MapMeasure) => void }

function TerritoryCard({ t, period, href, hot, onHot }: { t: Territory; period: Period; href: string; hot: Slug | null; onHot: (s: Slug | null) => void }) {
  const f = figures(t.slug, period)
  const reach = Math.round((f.booked / f.target) * 100)
  return (
    <a
      href={href}
      data-territory={t.slug}
      onMouseEnter={() => onHot(t.slug)}
      onMouseLeave={() => onHot(null)}
      onFocus={() => onHot(t.slug)}
      onBlur={() => onHot(null)}
      className={cn('surface group flex flex-col justify-between gap-3 transition duration-150', hot === t.slug && '!border-ink shadow-sm', hot && hot !== t.slug && 'opacity-70')}
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="size-3 rounded-[4px]" style={{ background: COLOR[t.slug] }} />
        <span className="text-lg font-semibold tracking-tight">{t.name}</span>
        <span className="text-[13px] font-medium text-mute">{t.code}</span>
        <ArrowRight size={16} aria-hidden className="ml-auto text-mute transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-4">
        <span>
          <span className="block text-xs text-mute">Booked sales</span>
          <span data-booked className="num block text-2xl font-semibold tracking-tight">{pesos(f.booked)}</span>
        </span>
        <Spark values={monthly(t.slug).map((m) => m.booked)} color={COLOR[t.slug]} />
      </span>
      <span>
        <Meter percent={Math.min(100, reach)} mark={Math.round(f.range.elapsed * 100)} label={`${reach}% of target`} />
        <span className="num mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-mute">
          <span><b className="text-ink">{reach}%</b> of target</span>
          <span><b className="text-ink">{f.open.length}</b> open</span>
          <span><b className="text-ink">{short(f.pipeline)}</b> pipeline</span>
        </span>
      </span>
    </a>
  )
}

function Overview({ period, setPeriod, measure, setMeasure }: Shared) {
  const [hot, setHot] = useState<Slug | null>(null)
  const f = figures(null, period)
  const open = (slug: Slug, filter: Record<string, string> = {}) => go(`territories/${slug}`, { period, map: measure, ...filter })
  const customers = groupBy(f.list, (p) => p.account, f.range.from, f.range.to).map((c) => {
    const t = territoryOf(f.list.find((p) => p.account === c.name)!.territory)!
    return { ...c, sub: t.code, color: COLOR[t.slug], slug: t.slug }
  })
  return (
    <div className="stagger grid gap-4">
      <Head title="Territories" range={f.range}><Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} /></Head>
      <Kpis f={f} slug={null} period={period} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card title="Sales map" note="Pick a territory or a site to open it." action={<Segmented label="Show on map" value={measure} options={MEASURES} onChange={setMeasure} />}>
          <PhMap className="min-h-[27rem] flex-1 sm:min-h-[36rem]" sites={siteTotals(f)} measure={measure} hot={hot} onHot={setHot} onTerritory={(s) => open(s)} onSite={(s) => open(s.territory, { site: s.place })} />
        </Card>
        <div className="grid gap-3">
          {TERRITORIES.map((t) => <TerritoryCard key={t.slug} t={t} period={period} href={`#/territories/${t.slug}?period=${period}&map=${measure}`} hot={hot} onHot={setHot} />)}
        </div>
      </div>

      <MonthlyBooked slug={null} hot={hot} onHot={setHot} />
      <div className="grid gap-4 xl:grid-cols-2">
        <StageGrid list={f.list} onPick={(slug, stage) => open(slug, { stage })} />
        <Ranking title="Top customers" rows={customers} onPick={(name) => open(customers.find((c) => c.name === name)!.slug, { account: name })} />
      </div>
    </div>
  )
}

// Where a dashboard was scrolled to when a pursuit opened, so coming back lands on the same row.
let returnTo: { slug: Slug; y: number } | null = null

type Toggle = 'stage' | 'site' | 'account' | 'owner' | 'month'

function Dashboard({ t, period, setPeriod, measure, setMeasure, filters, set, search }: Shared & { t: Territory; filters: Filters; set: (change: Partial<Filters>) => void; search: string }) {
  const f = figures(t.slug, period)
  const color = COLOR[t.slug]
  const toRecords = () => requestAnimationFrame(() => document.getElementById('records')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  // A headline figure opens exactly the records behind it, so it starts from no other filter.
  const drill = (change: Partial<Filters>) => { set({ ...NONE, ...change }); toRecords() }
  // A chart adds to the filters. Picking the same thing again takes it off.
  const toggle = (key: Toggle, value: string, view?: Filters['view']) => {
    const off = filters[key] === value && (!view || filters.view === view)
    set({ [key]: off ? null : value, ...(view && !off ? { view } : {}) } as Partial<Filters>)
    if (!off) toRecords()
  }
  const hrefOf = (id: string) => `#/territories/${t.slug}/${id}${search}`
  const openPursuit = (id: string) => { keep(); window.location.hash = hrefOf(id) }
  // Work a customer has asked to buy, biggest first.
  const closest = f.open.filter((p) => p.pipeline > 0 && (p.stage === 'rfq' || p.stage === 'po')).sort((a, b) => b.pipeline - a.pipeline)
  const keep = () => { returnTo = { slug: t.slug, y: window.scrollY } }
  return (
    <div className="stagger grid gap-4">
      <Head title={t.name} code={t.code} back={`#/territories?period=${period}&map=${measure}`} range={f.range}>
        <Segmented label="Territory" value={t.slug} options={TERRITORIES.map((x) => ({ id: x.slug, label: x.code }))} onChange={(slug) => go(`territories/${slug}`, { period, map: measure })} />
        <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
      </Head>
      <Kpis f={f} slug={t.slug} period={period} drill={drill} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={`Sites in ${t.name}`} note="Pick a site to see its records." action={<Segmented label="Show on map" value={measure} options={MEASURES} onChange={setMeasure} />}>
          <PhMap className={cn('flex-1', t.slug === 'tl1' ? 'min-h-[34rem]' : 'min-h-72 sm:min-h-[24rem]')} focus={t.slug} sites={siteTotals(f)} measure={measure} site={filters.site} onSite={(s) => toggle('site', s.place)} />
        </Card>
        <MonthlyBooked slug={t.slug} month={filters.view === 'pos' ? filters.month : null} onMonth={(m) => toggle('month', m, 'pos')} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <StageFunnel list={f.list} color={color} stage={filters.view === 'worktree' ? filters.stage : null} onStage={(s) => toggle('stage', s, 'worktree')} />
        <Ageing list={f.list} color={color} onOpen={openPursuit} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Ranking title="Customers" color={color} rows={groupBy(f.list, (p) => p.account, f.range.from, f.range.to)} picked={filters.account} onPick={(v) => toggle('account', v)} />
        <div className="grid content-start gap-4">
          <Ranking title="Sales owners" color={color} rows={groupBy(f.list, (p) => p.owner, f.range.from, f.range.to)} picked={filters.owner} onPick={(v) => toggle('owner', v)} />
          {closest.length > 0 && <Ranking title="Biggest open offers" limit={3} color={color} rows={closest.map((p) => ({ name: p.name, open: 1, booked: p.pos.filter((x) => x.booked).reduce((n, x) => n + x.amount, 0), pipeline: p.pipeline }))} onPick={(name) => openPursuit(closest.find((p) => p.name === name)!.id)} />}
        </div>
      </div>

      <Records f={f} filters={filters} set={set} hrefOf={hrefOf} onOpen={keep} />
    </div>
  )
}

const one = <T extends string>(v: string | null, allowed: readonly T[]) => allowed.find((x) => x === v) ?? null

/** Everything chosen here is in the address, so a link, a refresh and the Back button all restore it. */
export default function Territories() {
  const { path, params, search } = useRoute()
  const [, slug, id] = path
  const t = territoryOf(slug)
  const p = pursuitById(id)
  const period = one(params.get('period'), PERIODS.map((x) => x.id)) ?? 'quarter'
  const measure = one(params.get('map'), MEASURES.map((x) => x.id)) ?? 'booked'
  const month = params.get('month')
  const filters: Filters = {
    view: one(params.get('view'), ['worktree', 'pos', 'closed'] as const) ?? 'worktree',
    stage: one(params.get('stage'), [...STAGES.map((s) => s.id), 'handoff'] as const),
    site: params.get('site'),
    account: params.get('account'),
    owner: params.get('owner'),
    month: month && monthly(null).some((m) => m.key === month) ? month : null,
    status: one(params.get('status'), ['open', 'slow'] as const),
    q: params.get('q') ?? '',
  }
  const write = (change: Record<string, string | null>) => go(path.join('/'), { ...Object.fromEntries(params), ...change }, true)
  const set = (change: Partial<Filters>) => write({ ...change, ...('view' in change ? { view: change.view === 'worktree' ? null : change.view! } : {}) } as Record<string, string | null>)

  useLayoutEffect(() => {
    const back = !id && t && returnTo?.slug === t.slug ? returnTo.y : 0
    window.scrollTo(0, back)
    if (!id) returnTo = null
    document.title = `${id && p ? p.name : t ? t.name : 'Territories'} · EISSS`
  }, [slug, id])

  if (slug && (!t || (id && p?.territory !== t.slug))) {
    return (
      <div className="surface grid justify-items-center gap-4 !py-16 text-center">
        <p className="text-mute">{t ? `No pursuit ${id} in ${t.name}` : `No territory called ${slug}`}</p>
        <a href={t ? `#/territories/${t.slug}` : '#/territories'} className="ctl inline-flex items-center rounded-full bg-ink px-4 font-semibold text-white">{t ? `Back to ${t.name}` : 'All territories'}</a>
      </div>
    )
  }
  if (t && p && id) return <PursuitPage key={p.id} p={p} t={t} back={`#/territories/${t.slug}${search}`} hrefOf={(x) => `#/territories/${t.slug}/${x}${search}`} />
  const shared: Shared = { period, setPeriod: (v) => write({ period: v, month: null }), measure, setMeasure: (v) => write({ map: v }) }
  return t ? <Dashboard key={t.slug} t={t} {...shared} filters={filters} set={set} search={search} /> : <Overview {...shared} />
}
