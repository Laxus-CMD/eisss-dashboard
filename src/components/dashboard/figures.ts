// The figures on the Overview. Sales come from sales.ts, projects and billing from the metrics, so each matches its own page.
import type { Slug } from '../../data/salesData'
import { canOpen } from '../../pms/access'
import type { Db } from '../../pms/model'
import { byStage, figures, inTerritory, monthly, rangeOf, type Period } from '../../sales'
import { HUE } from '../Card'
import { metricsFor, type Metrics } from './metrics'
import { billing } from './work'

export interface Month { key: string; label: string; booked: number; target: number; billed: number; collected: number; on: boolean }

/** Sales and billing come from separate records, so each gets its own view instead of sharing one scale. */
export type Topic = 'sales' | 'billing'
interface Series { key: 'booked' | 'billed' | 'collected'; name: string; color: string; fill: boolean }
export const SERIES: Record<Topic, Series[]> = {
  sales: [{ key: 'booked', name: 'Booked', color: HUE.sales, fill: true }],
  billing: [{ key: 'collected', name: 'Collected', color: HUE.billing, fill: true }, { key: 'billed', name: 'Billed', color: HUE.plain, fill: false }],
}

/** Roles that run the business see the Overview. Everyone else lands on My work. */
const OVERVIEW_ROLES = ['Executive- Approver', 'Executive- View']
export const seesOverview = (role: string | undefined, fullAccess: boolean) => fullAccess || OVERVIEW_ROLES.includes(role ?? '')

/** A territory scopes the sales figures only: projects carry no territory. */
export function overview(db: Db, period: Period, slug: Slug | null) {
  const m = metricsFor(db, { manager: '', months: 12 })
  const range = rangeOf(period)
  const sales = figures(slug, period)
  const old = m.aging.filter((a) => ['31–60', '61–90', '90+'].includes(a.name)).reduce((s, a) => s + a.amount, 0)
  return {
    m, sales, range,
    kpi: { booked: sales.booked, pipeline: sales.pipeline, active: m.rows.length, receivable: m.receivable },
    /** Unpaid money by how late it is. `old` is more than 30 days past due. */
    owed: { notDue: m.aging[0]!.amount, recent: m.receivable - m.aging[0]!.amount - old, old },
    months: monthly(slug).map((x): Month => ({ key: x.key, label: x.label, booked: x.booked, target: x.target, ...billing(db, `${x.key}-01`, `${x.key}-31`), on: x.key >= range.from.slice(0, 7) && x.key <= range.to.slice(0, 7) })),
    stages: byStage(inTerritory(slug)),
    billing: billing(db, range.from, range.to),
  }
}

/** What each role may see on the Overview, by the page behind each box. */
export const sections = (can: (perm: string) => boolean) => ({
  sales: canOpen('Territories', can), projects: canOpen('Add/Edit Projects', can), purchasing: canOpen('Purchase Requisitions', can), billing: canOpen('Project Milestones', can),
})

/** Project health as the parts of one whole, worst first. */
export const healthParts = (h: Metrics['health']) => ([['Critical', 'var(--late)'], ['At risk', 'var(--soon-mark)'], ['Healthy', 'var(--good-mark)']] as const).map(([name, c]) => ({ name, color: `rgb(${c})`, value: h[name], text: String(h[name]) }))
export const pct = (n: number) => `${Math.round(n * 100)}%`
