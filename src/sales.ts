/**
 * Works out every figure on the Territories pages from the records in data/salesData.ts.
 * Rules, the same as the CRM: booked sales are Customer POs received, dated by the day received, and an
 * order under review is not booked. Reaching the PO stage or being handed off books nothing by itself.
 */
import { asOf } from './data/mockData'
import { PLACES, sales, STAGES, TERRITORIES, type SaleRecord, type Slug, type Stage, type Territory } from './data/salesData'
import { daysBetween } from './lib'

export type Period = 'month' | 'quarter' | 'year'
export const PERIODS: { id: Period; label: string; last: string }[] = [
  { id: 'month', label: 'Month', last: 'last month' },
  { id: 'quarter', label: 'Quarter', last: 'last quarter' },
  { id: 'year', label: 'Year', last: 'last year' },
]

export interface Po { number: string; receivedOn: string; amount: number; booked: boolean; pursuit: Pursuit }
export interface Step { on: string; text: string; detail?: string; amount?: number; stage?: Stage; kind: 'created' | 'estimate' | 'rfq' | 'offer' | 'po' | 'handoff' | 'lost' }
export interface Pursuit {
  id: string
  name: string
  account: string
  place: string
  territory: Slug
  owner: string
  stage: Stage
  stageSince: string
  outcome: 'open' | 'won' | 'lost'
  closedOn: string | null
  /** Latest sent value. null when nothing has been sent. */
  value: number | null
  /** Sent value not yet booked, for open work only. */
  pipeline: number
  pos: Po[]
  handoffOn: string | null
  history: Step[]
}

const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((n, r) => n + f(r), 0)
const full = (d: string) => (d.length === 5 ? `2026-${d}` : d)
const peso = (millions: number) => Math.round(millions * 1_000_000)
const letters = (s: string) => s.split(' ').map((w) => w[0]).join('').toUpperCase()

function build(r: SaleRecord, i: number): Pursuit {
  const history: Step[] = [{ on: full(r.created), text: 'Pursuit created', stage: 'pursuit', kind: 'created' }]
  if (r.estimate) history.push({ on: full(r.estimate[0]), text: 'Budgetary estimate sent', amount: peso(r.estimate[1]), stage: 'budgetary', kind: 'estimate' })
  if (r.rfq) history.push({ on: full(r.rfq), text: 'RFQ received', stage: 'rfq', kind: 'rfq' })
  r.offers?.forEach(([on, m], n) => history.push({ on: full(on), text: n ? `Offer revised to R${n}` : 'Offer R0 sent', amount: peso(m), kind: 'offer' }))
  const p: Pursuit = {
    id: `P-${String(i + 101)}`, name: r.name, account: r.account, place: r.place, territory: PLACES[r.place]!.territory, owner: r.owner,
    stage: r.pos ? 'po' : r.rfq ? 'rfq' : r.estimate ? 'budgetary' : 'pursuit',
    stageSince: full(r.pos?.[0]?.[0] ?? r.rfq ?? r.estimate?.[0] ?? r.created),
    outcome: r.lost ? 'lost' : r.pos && !r.partial ? 'won' : 'open',
    closedOn: r.lost ? full(r.lost[0]) : r.pos && !r.partial ? full(r.pos[r.pos.length - 1]![0]) : null,
    value: r.offers?.length ? peso(r.offers[r.offers.length - 1]![1]) : r.estimate ? peso(r.estimate[1]) : null,
    pipeline: 0, pos: [], handoffOn: r.handoff ? full(r.handoff) : null, history,
  }
  p.pos = (r.pos ?? []).map(([on, m, state], n) => ({ number: `${letters(r.account)}-PO-${4100 + i * 7 + n}`, receivedOn: full(on), amount: peso(m), booked: state !== 'review', pursuit: p }))
  p.pos.forEach((po, n) => history.push({ on: po.receivedOn, text: `Customer PO ${po.number} received`, detail: po.booked ? (r.partial ? 'Part of the offer, booked' : 'Booked') : 'Under review, not booked', amount: po.amount, stage: n ? undefined : 'po', kind: 'po' }))
  if (p.handoffOn) history.push({ on: p.handoffOn, text: 'Handed off to PMS', kind: 'handoff' })
  if (r.lost) history.push({ on: full(r.lost[0]), text: 'Lost', detail: r.lost[1], kind: 'lost' })
  if (p.outcome === 'open' && p.value !== null) p.pipeline = Math.max(0, p.value - sum(p.pos.filter((x) => x.booked), (x) => x.amount))
  return p
}

export const pursuits = sales.map(build)
export const pursuitById = (id: string | undefined) => pursuits.find((p) => p.id === id)
export const territoryOf = (slug: string | undefined): Territory | undefined => TERRITORIES.find((t) => t.slug === slug?.toLowerCase())
export const inTerritory = (slug: Slug | null) => (slug ? pursuits.filter((p) => p.territory === slug) : pursuits)
export const latest = (p: Pursuit) => p.history[p.history.length - 1]!
export const daysInStage = (p: Pursuit) => daysBetween(p.stageSince, asOf)
/** Open this long in one stage counts as slow. A proposed rule, to confirm. */
export const SLOW_DAYS = 45
export const isSlow = (p: Pursuit) => p.outcome === 'open' && daysInStage(p) >= SLOW_DAYS

const [YEAR, MONTH] = asOf.split('-').map(Number) as [number, number]
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10)

/** The period so far, and the same number of days in the one before it, so the comparison is fair. */
export function rangeOf(period: Period) {
  const size = period === 'month' ? 1 : period === 'quarter' ? 3 : 12
  const start = period === 'month' ? MONTH : period === 'quarter' ? MONTH - ((MONTH - 1) % 3) : 1
  const from = iso(YEAR, start, 1)
  const days = daysBetween(from, asOf)
  const before = iso(YEAR, start - size, 1)
  const total = daysBetween(from, iso(YEAR, start + size, 1))
  return {
    from, to: asOf, months: size,
    /** Share of the period gone by, for the pace mark on a target. */
    elapsed: (days + 1) / total,
    // The sample starts in January, so there is no earlier year to compare with.
    before: period === 'year' ? null : { from: before, to: iso(YEAR, start - size, 1 + days) },
  }
}

export const bookedPos = (list: Pursuit[], from: string, to: string) =>
  list.flatMap((p) => p.pos).filter((x) => x.booked && x.receivedOn >= from && x.receivedOn <= to).sort((a, b) => b.receivedOn.localeCompare(a.receivedOn))

export function figures(slug: Slug | null, period: Period) {
  const list = inTerritory(slug)
  const range = rangeOf(period)
  const pos = bookedPos(list, range.from, range.to)
  const booked = sum(pos, (x) => x.amount)
  const earlier = range.before && sum(bookedPos(list, range.before.from, range.before.to), (x) => x.amount)
  const open = list.filter((p) => p.outcome === 'open')
  const closed = list.filter((p) => p.closedOn && p.closedOn >= range.from && p.closedOn <= range.to)
  const won = closed.filter((p) => p.outcome === 'won').length
  const target = sum(TERRITORIES.filter((t) => !slug || t.slug === slug), (t) => t.monthlyTarget) * range.months
  return {
    range, list, open, pos, booked, target,
    /** Open and won: the Worktree. Lost work leaves it. */
    active: list.filter((p) => p.outcome !== 'lost'),
    pipeline: sum(open, (p) => p.pipeline),
    /** Percent change in booked sales. null when there is nothing to compare with. */
    change: earlier ? Math.round(((booked - earlier) / earlier) * 100) : null,
    reviewing: list.flatMap((p) => p.pos).filter((x) => !x.booked && x.receivedOn >= range.from && x.receivedOn <= range.to),
    won, closed: closed.length,
    slow: open.filter(isSlow),
  }
}
export type Figures = ReturnType<typeof figures>

/** Booked sales for each month so far this year, with the target. */
export const monthly = (slug: Slug | null) =>
  Array.from({ length: MONTH }, (_, i) => {
    const key = `${YEAR}-${String(i + 1).padStart(2, '0')}`
    const at = (t: Slug) => sum(bookedPos(inTerritory(t), `${key}-01`, `${key}-31`), (x) => x.amount)
    const each = { tl1: at('tl1'), tl2: at('tl2'), tl3: at('tl3') }
    return {
      key,
      label: new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-PH', { month: 'short', timeZone: 'UTC' }),
      ...each,
      booked: slug ? each[slug] : each.tl1 + each.tl2 + each.tl3,
      target: sum(TERRITORIES.filter((t) => !slug || t.slug === slug), (t) => t.monthlyTarget),
    }
  })

/** One entry for each stage. A pursuit is counted once, in the stage it is in now. */
export const byStage = (list: Pursuit[]) =>
  STAGES.map((s) => {
    const here = list.filter((p) => p.stage === s.id && p.outcome !== 'lost')
    return { ...s, here, open: here.filter((p) => p.outcome === 'open').length, pipeline: sum(here, (p) => p.pipeline) }
  })

/** How many pursuits ever got as far as each stage, lost ones included. */
export const reached = (list: Pursuit[]) => {
  const at = (s: Stage) => STAGES.findIndex((x) => x.id === s)
  return STAGES.map((_, i) => list.filter((p) => at(p.stage) >= i).length)
}

export type MapMeasure = 'booked' | 'pipeline' | 'open'
export const MEASURES: { id: MapMeasure; label: string }[] = [{ id: 'booked', label: 'Booked' }, { id: 'pipeline', label: 'Pipeline' }, { id: 'open', label: 'Open' }]
export interface Site { place: string; territory: Slug; accounts: string[]; open: number; booked: number; pipeline: number }
/** Totals for each customer site, for the bubbles on the map. */
export const siteTotals = (f: Figures): Site[] =>
  groupBy(f.list, (p) => p.place, f.range.from, f.range.to).map(({ name, ...rest }) => ({
    ...rest, place: name, territory: PLACES[name]!.territory, accounts: [...new Set(f.list.filter((p) => p.place === name).map((p) => p.account))],
  }))

export function groupBy(list: Pursuit[], key: (p: Pursuit) => string, from: string, to: string) {
  return [...new Set(list.map(key))]
    .map((name) => {
      const own = list.filter((p) => key(p) === name)
      return { name, open: own.filter((p) => p.outcome === 'open').length, pipeline: sum(own, (p) => p.pipeline), booked: sum(bookedPos(own, from, to), (x) => x.amount) }
    })
    .sort((a, b) => b.booked + b.pipeline - (a.booked + a.pipeline))
}

const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })
export const pesos = (n: number | null) => (n === null ? 'No value yet' : money.format(n))
export const short = (n: number) => (n === 0 ? '₱0' : `₱${(n / 1_000_000).toFixed(1)}M`)
export { sum }
