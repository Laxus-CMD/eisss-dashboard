import { Printer, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cn } from '../../lib'
import { BUDGET_GROUPS, CLASSIFICATIONS, type Project } from '../model'
import { today } from '../clock'
import { actualsByLine, budgetHealth, downloadCsv, durationDays, invoiceStatus, paidOn, peso, projectBudget, projectSpend, shortPeso, sum, timelineSummary } from '../rules'
import { nameOf, useSession } from '../store'
import { CsvButton, day, Empty, PageHead, SearchBox, Select, Status, Table, Tile, Tiles, Toolbar } from '../ui'
import { axis, ChartTip, GRID, legendText } from './chartkit'
import { PortfolioPanels, WorkloadPanels } from '../../components/dashboard/panels'

const PrintButton = () => <button type="button" className="btn" onClick={() => window.print()}><Printer size={15} aria-hidden />Export PDF</button>
const pct = (n: number) => `${n > 0 ? '+' : ''}${(n * 100).toFixed(1)}%`

// ---------- Variance ----------

export function VarianceReports() {
  const { db } = useSession()
  const [group, setGroup] = useState<'' | (typeof BUDGET_GROUPS)[number]>('')
  const [status, setStatus] = useState<'' | Project['status']>('')
  const [q, setQ] = useState('')
  const actuals = useMemo(() => actualsByLine(db), [db])
  const needle = q.trim().toLowerCase()
  const inGroup = (catId: string) => !group || db.categories.find((c) => c.id === catId)?.group === group
  const rows = db.projects.filter((p) => !p.archived && (!status || p.status === status) && (!needle || `${p.woNumber} ${p.name}`.toLowerCase().includes(needle))).map((p) => {
    const lines = p.budgets.filter((b) => inGroup(b.categoryId))
    const budget = sum(lines, (b) => b.amount)
    const actual = sum(lines, (b) => actuals.get(b.id) ?? 0)
    return { p, budget, actual, variance: budget - actual, rate: budget ? (budget - actual) / budget : actual ? -1 : 0, health: budgetHealth(budget, actual, db.settings) }
  }).filter((r) => r.budget > 0 || r.actual > 0)
  const totalB = sum(rows, (r) => r.budget), totalA = sum(rows, (r) => r.actual)
  const ranked = [...rows].sort((a, b) => a.rate - b.rate).slice(0, 12)
  const byGroup = BUDGET_GROUPS.map((g) => {
    const lines = db.projects.filter((p) => !p.archived && rows.some((r) => r.p.id === p.id)).flatMap((p) => p.budgets).filter((b) => db.categories.find((c) => c.id === b.categoryId)?.group === g)
    return { g, budget: sum(lines, (b) => b.amount), actual: sum(lines, (b) => actuals.get(b.id) ?? 0) }
  })
  const gMax = Math.max(...byGroup.map((x) => Math.max(x.budget, x.actual)), 1)
  return (
    <div>
      <PageHead title="Variance Reports" count={`Budget against approved spend · as of ${day(today())}`}>
        <CsvButton onClick={() => downloadCsv('variance.csv', ['WO#', 'Project', 'Status', 'Budget', 'Actual', 'Variance', 'Variance %', 'Health'], rows.map((r) => [r.p.woNumber, r.p.name, r.p.status, r.budget, r.actual, r.variance, (r.rate * 100).toFixed(1), r.health]))} />
        <PrintButton />
      </PageHead>
      <Tiles>
        <Tile label="Approved spend" value={shortPeso(totalA)} note={`${totalB ? Math.round((totalA / totalB) * 100) : 0}% used`} />
        <Tile label="Over budget" value={String(rows.filter((r) => r.health === 'Over Budget').length)} tone="late" note={`More than ${Math.round(-db.settings.overThreshold * 100)}% over`} />
        <Tile label="Under budget" value={String(rows.filter((r) => r.health === 'Under Budget').length)} note={`More than ${Math.round(db.settings.underThreshold * 100)}% headroom`} />
      </Tiles>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search projects" />
        <Select label="Budget group" value={group} onChange={setGroup} options={BUDGET_GROUPS} all="All budget groups" />
        <Select label="Status" value={status} onChange={setStatus} options={['Planned', 'In Progress', 'Completed']} all="All statuses" />
      </Toolbar>
      <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-label="Variance by project" className="surface">
          <h2 className="card-title">Headroom left, worst first</h2>
          <p className="text-xs text-mute">Share of budget not yet spent. Below zero is over budget. Dashed lines mark the 5% over and 10% under limits.</p>
          {ranked.length === 0 ? <Empty>No projects match.</Empty> : (
            <div className="mt-2" style={{ height: Math.max(220, ranked.length * 30 + 40) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ranked.map((r) => ({ name: r.p.woNumber, project: r.p.name, rate: Math.max(-1, r.rate) * 100, r }))} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid horizontal={false} stroke={GRID} />
                  <XAxis type="number" {...axis} domain={[(m: number) => Math.min(-20, Math.floor(m / 10) * 10), (m: number) => Math.max(40, Math.ceil(m / 10) * 10)]} tickFormatter={(v: number) => `${v}%`} />
                  <YAxis type="category" dataKey="name" {...axis} width={112} />
                  <ReferenceLine x={0} stroke="rgb(var(--ink))" />
                  <ReferenceLine x={db.settings.overThreshold * 100} stroke="rgb(var(--late))" strokeDasharray="4 4" />
                  <ReferenceLine x={db.settings.underThreshold * 100} stroke="rgb(var(--info))" strokeDasharray="4 4" />
                  <Tooltip cursor={{ fill: 'rgb(var(--side))' }} content={({ active, payload }) => { const d = payload?.[0]?.payload as { project: string; r: (typeof rows)[number] } | undefined; return active && d ? <ChartTip title={d.project} rows={[['Budget', peso(d.r.budget)], ['Spent', peso(d.r.actual)], ['Headroom', pct(d.r.rate)], ['Health', d.r.health]]} /> : null }} />
                  <Bar dataKey="rate" radius={4} maxBarSize={18} isAnimationActive={false}>
                    {ranked.map((r) => <Cell key={r.p.id} fill={r.health === 'Over Budget' ? 'rgb(var(--late))' : r.health === 'Under Budget' ? 'rgb(var(--info))' : 'rgb(var(--good-mark))'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-1 flex flex-wrap gap-4 text-xs text-mute">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-mark bg-late" />Over Budget</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-mark bg-good-mark" />On Track</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-mark bg-info" />Under Budget</span>
          </p>
        </section>
        <section aria-label="By budget group" className="surface">
          <h2 className="card-title">By budget group</h2>
          <p className="mb-3 text-xs text-mute">Bar is spend. The mark is the budget.</p>
          <ul className="grid gap-4">
            {byGroup.map((g) => (
              <li key={g.g}>
                <div className="flex justify-between gap-3 text-sm"><span className="font-medium">{g.g}</span><span className="num">{shortPeso(g.actual)} <span className="text-mute">of {shortPeso(g.budget)}</span></span></div>
                <div className="relative mt-2 h-2.5 rounded-full bg-side">
                  <div className={cn('h-full rounded-full', g.actual > g.budget * 1.05 ? 'bg-late' : 'bg-ink')} style={{ width: `${(g.actual / gMax) * 100}%` }} />
                  <div className="absolute -top-1 h-[18px] w-0.5 rounded-full bg-accent" style={{ left: `${(g.budget / gMax) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Table label="Variance by project" rows={rows} rowKey={(r) => r.p.id} initialSort={{ key: 'rate', down: false }} cols={[
        { key: 'wo', label: 'WO#', render: (r) => <span className="num">{r.p.woNumber}</span>, sort: (r) => r.p.woNumber },
        { key: 'name', label: 'Project', render: (r) => <span className="block min-w-[160px]">{r.p.name}</span>, sort: (r) => r.p.name },
        { key: 'status', label: 'Status', render: (r) => <Status s={r.p.status} />, hideBelow: 'md' },
        { key: 'b', label: 'Budget', align: 'right', render: (r) => peso(r.budget), sort: (r) => r.budget },
        { key: 'a', label: 'Actual', align: 'right', render: (r) => peso(r.actual), sort: (r) => r.actual },
        { key: 'v', label: 'Variance', align: 'right', render: (r) => <span className={cn(r.variance < 0 && 'text-late')}>{peso(r.variance)}</span>, sort: (r) => r.variance, hideBelow: 'md' },
        { key: 'rate', label: 'Headroom', align: 'right', render: (r) => pct(r.rate), sort: (r) => r.rate },
        { key: 'h', label: 'Health', render: (r) => <Status s={r.health} />, sort: (r) => r.health },
      ]} />
      <PortfolioPanels />
    </div>
  )
}

// ---------- Project comparison ----------

export function ProjectComparison() {
  const { db } = useSession()
  const live = db.projects.filter((p) => !p.archived)
  const [picked, setPicked] = useState<string[]>(() => live.filter((p) => p.status === 'In Progress').sort((a, b) => projectBudget(b) - projectBudget(a)).slice(0, 3).map((p) => p.id))
  const [add, setAdd] = useState('')
  const actuals = useMemo(() => actualsByLine(db), [db])
  const list = picked.map((id) => live.find((p) => p.id === id)).filter((p): p is Project => !!p)
  const facts = list.map((p) => {
    const budget = projectBudget(p), spent = projectSpend(db, p, actuals)
    const ms = db.milestones.filter((m) => m.projectId === p.id)
    const inv = ms.flatMap((m) => m.invoices).filter((i) => i.stored !== 'Cancelled')
    const tasks = db.tasks.filter((t) => t.projectId === p.id)
    const tl = timelineSummary(p.phases)
    const planned = p.phases.length ? durationDays(p.phases[0]!.plannedStart, p.phases[p.phases.length - 1]!.plannedEnd) : null
    const actualStart = p.phases.find((x) => x.actualStart)?.actualStart ?? ''
    const actualEnd = p.phases.every((x) => x.actualEnd) ? p.phases[p.phases.length - 1]?.actualEnd ?? '' : ''
    return { p, budget, spent, capex: sum(p.budgets.filter((b) => b.capop === 'CapEx'), (b) => b.amount), billed: sum(inv, (i) => i.amount), collected: sum(inv, paidOn), tasks, tl, planned, actual: actualStart ? durationDays(actualStart, actualEnd || today()) : null }
  })
  const chart = facts.map((f) => ({ name: f.p.woNumber, Budget: f.budget, Spent: f.spent, Billed: f.billed, Collected: f.collected }))
  const metric: [string, (f: (typeof facts)[number]) => ReactNode][] = [
    ['Customer', (f) => nameOf.customer(db, f.p.customerId)],
    ['Status', (f) => <Status s={f.p.status} />],
    ['Manager', (f) => nameOf.emp(db, f.p.managerId)],
    ['Budget', (f) => peso(f.budget)],
    ['CapEx / OpEx', (f) => `${shortPeso(f.capex)} / ${shortPeso(f.budget - f.capex)}`],
    ['Approved spend', (f) => peso(f.spent)],
    ['Remaining', (f) => <span className={cn(f.budget - f.spent < 0 && 'text-late')}>{peso(f.budget - f.spent)}</span>],
    ['Budget health', (f) => <Status s={budgetHealth(f.budget, f.spent, db.settings)} />],
    ['Billed', (f) => peso(f.billed)],
    ['Collected', (f) => peso(f.collected)],
    ['Phases done', (f) => (f.tl.total ? `${f.tl.done} of ${f.tl.total} (${f.tl.percent}%)` : 'No timeline')],
    ['Planned duration', (f) => (f.planned ? `${f.planned} days` : '—')],
    ['Actual so far', (f) => (f.actual ? `${f.actual} days` : '—')],
    ['Tasks done', (f) => `${f.tasks.filter((t) => t.status === 'Completed').length} of ${f.tasks.length}`],
  ]
  return (
    <div>
      <PageHead title="Project Comparison" count="Pick up to four projects"><PrintButton /></PageHead>
      <Toolbar>
        {list.map((p) => <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-card py-1 pl-3 pr-1 ring-1 ring-line"><span className="num text-sm">{p.woNumber}</span><button type="button" aria-label={`Remove ${p.woNumber}`} onClick={() => setPicked(picked.filter((x) => x !== p.id))} className="grid size-7 place-items-center rounded-full hover:bg-side"><X size={13} /></button></span>)}
        {picked.length < 4 && <Select label="Add a project" value={add} onChange={(v) => { if (v) setPicked([...picked, v]); setAdd('') }} options={live.filter((p) => !picked.includes(p.id)).map((p) => ({ value: p.id, label: `${p.woNumber} · ${p.name}` }))} all="Add a project…" className="min-w-[240px]" />}
      </Toolbar>
      {facts.length === 0 ? <Empty>Pick a project to compare.</Empty> : (
        <>
          <section aria-label="Money by project" className="surface mb-4">
            <h2 className="card-title">Money by project</h2>
            <p className="text-xs text-mute">Budget, approved spend, billed and collected</p>
            <div className="mt-2 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="name" {...axis} />
                  <YAxis {...axis} width={56} tickFormatter={shortPeso} />
                  <Tooltip cursor={{ fill: 'rgb(var(--side))' }} content={({ active, payload, label }) => active && payload?.length ? <ChartTip title={String(label)} rows={payload.map((p) => [String(p.name), peso(Number(p.value)), String(p.color)])} /> : null} />
                  <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
                  <Bar dataKey="Budget" fill="rgb(var(--silver))" stroke="rgb(var(--card))" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                  <Bar dataKey="Spent" fill="rgb(var(--ink))" stroke="rgb(var(--card))" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                  <Bar dataKey="Billed" fill="rgb(var(--tl2))" stroke="rgb(var(--card))" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                  <Bar dataKey="Collected" fill="rgb(var(--tl1))" stroke="rgb(var(--card))" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <div className="surface relative overflow-x-auto !p-0">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">Project comparison</caption>
              <thead><tr className="border-b border-line"><th className="th w-40">Measure</th>{facts.map((f) => <th key={f.p.id} scope="col" className="th !text-ink"><span className="num block">{f.p.woNumber}</span><span className="block font-semibold normal-case">{f.p.name}</span></th>)}</tr></thead>
              <tbody>{metric.map(([k, fn]) => <tr key={k} className="border-b border-line last:border-0"><th scope="row" className="td text-left font-normal text-mute">{k}</th>{facts.map((f) => <td key={f.p.id} className="td num">{fn(f)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
      <WorkloadPanels />
    </div>
  )
}

// ---------- Sales ----------

export function SalesReports() {
  const { db } = useSession()
  const [cls, setCls] = useState<'' | Project['classification']>('')
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const invoices = db.milestones.flatMap((m) => {
    const p = db.projects.find((x) => x.id === m.projectId)
    return p && !p.archived ? m.invoices.filter((i) => i.stored !== 'Cancelled' && i.stored !== 'Draft').map((i) => ({ i, m, p })) : []
  }).filter((x) => (!cls || x.p.classification === cls) && (!needle || `${x.i.number} ${x.p.name} ${nameOf.customer(db, x.p.customerId)}`.toLowerCase().includes(needle)))
  const months = useMemo(() => {
    const out: { key: string; label: string; Invoiced: number; Collected: number }[] = []
    for (let k = 11; k >= 0; k--) { const d = new Date(Date.parse(today())); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k); out.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('en-PH', { month: 'short', timeZone: 'UTC' }), Invoiced: 0, Collected: 0 }) }
    for (const { i } of invoices) {
      const a = out.find((m) => m.key === i.issued.slice(0, 7)); if (a) a.Invoiced += i.amount
      for (const p of i.payments) { const b = out.find((m) => m.key === p.date.slice(0, 7)); if (b) b.Collected += p.amount }
    }
    return out
  }, [invoices])
  const byCustomer = [...new Set(invoices.map((x) => x.p.customerId))].map((c) => ({ c, billed: sum(invoices.filter((x) => x.p.customerId === c), (x) => x.i.amount), paid: sum(invoices.filter((x) => x.p.customerId === c), (x) => paidOn(x.i)) })).sort((a, b) => b.billed - a.billed)
  const top = Math.max(...byCustomer.map((x) => x.billed), 1)
  const billed = sum(invoices, (x) => x.i.amount), paid = sum(invoices, (x) => paidOn(x.i))
  const overdue = invoices.filter((x) => x.i.due < today() && paidOn(x.i) < x.i.amount)
  return (
    <div>
      <PageHead title="Sales Reports" count="Billing from project milestones">
        <CsvButton onClick={() => downloadCsv('sales.csv', ['Invoice', 'Issued', 'Due', 'Customer', 'WO#', 'Project', 'Milestone', 'Amount', 'Paid', 'Status'], invoices.map(({ i, m, p }) => [i.number, i.issued, i.due, nameOf.customer(db, p.customerId), p.woNumber, p.name, m.name, i.amount, paidOn(i), invoiceStatus(i)]))} />
        <PrintButton />
      </PageHead>
      <Tiles>
        <Tile label="Invoiced" value={shortPeso(billed)} note={`${invoices.length} invoices`} />
        <Tile label="Collected" value={shortPeso(paid)} note={`${billed ? Math.round((paid / billed) * 100) : 0}% of invoiced`} />
        <Tile label="Overdue" value={String(overdue.length)} tone={overdue.length ? 'late' : undefined} note={shortPeso(sum(overdue, (x) => x.i.amount - paidOn(x.i)))} />
      </Tiles>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search invoices or customers" />
        <Select label="Classification" value={cls} onChange={setCls} options={CLASSIFICATIONS} all="All classes" />
      </Toolbar>
      <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-label="Invoiced and collected by month" className="surface">
          <h2 className="card-title">Invoiced and collected by month</h2>
          <p className="text-xs text-mute">Last 12 months, by invoice date and payment date</p>
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" {...axis} interval={0} />
                <YAxis {...axis} width={56} tickFormatter={shortPeso} />
                <Tooltip cursor={{ fill: 'rgb(var(--side))' }} content={({ active, payload, label }) => active && payload?.length ? <ChartTip title={String(label)} rows={payload.map((p) => [String(p.name), peso(Number(p.value)), String(p.color)])} /> : null} />
                <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
                <Bar dataKey="Invoiced" fill="rgb(var(--tl2))" stroke="rgb(var(--card))" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                <Bar dataKey="Collected" fill="rgb(var(--tl1))" stroke="rgb(var(--card))" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section aria-label="By customer" className="surface">
          <h2 className="card-title">By customer</h2>
          <p className="mb-3 text-xs text-mute">Invoiced, with the collected part filled</p>
          <ul className="grid gap-3">
            {byCustomer.slice(0, 8).map((x) => (
              <li key={x.c}>
                <div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{nameOf.customer(db, x.c)}</span><span className="num shrink-0 font-medium">{shortPeso(x.billed)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-side"><div className="relative h-full rounded-full bg-[rgb(var(--tl2))]" style={{ width: `${(x.billed / top) * 100}%` }}><div className="absolute inset-y-0 left-0 rounded-full bg-[rgb(var(--tl1))]" style={{ width: `${x.billed ? (x.paid / x.billed) * 100 : 0}%` }} /></div></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Table label="Invoices" rows={invoices} rowKey={(x) => x.i.id} initialSort={{ key: 'issued', down: true }} cols={[
        { key: 'no', label: 'Invoice', render: (x) => <span className="num">{x.i.number}</span>, sort: (x) => x.i.number },
        { key: 'issued', label: 'Issued', render: (x) => <span className="num">{day(x.i.issued)}</span>, sort: (x) => x.i.issued },
        { key: 'cust', label: 'Customer', render: (x) => nameOf.customer(db, x.p.customerId), sort: (x) => nameOf.customer(db, x.p.customerId) },
        { key: 'proj', label: 'Project', render: (x) => <span className="block min-w-[150px]">{x.p.name}<span className="block text-xs text-mute">{x.m.name}</span></span>, hideBelow: 'md' },
        { key: 'amt', label: 'Amount', align: 'right', render: (x) => peso(x.i.amount), sort: (x) => x.i.amount },
        { key: 'paid', label: 'Paid', align: 'right', render: (x) => peso(paidOn(x.i)), sort: (x) => paidOn(x.i), hideBelow: 'md' },
        { key: 'st', label: 'Status', render: (x) => <Status s={invoiceStatus(x.i)} />, sort: (x) => invoiceStatus(x.i) },
      ]} />
    </div>
  )
}
