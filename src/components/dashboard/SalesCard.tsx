// Sales by territory: the company's booked sales against target, then each territory. On both dashboards.
import { MapPinned } from 'lucide-react'
import type { ReactNode } from 'react'
import { TERRITORIES, type Slug } from '../../data/salesData'
import { cn } from '../../lib'
import { figures, short, type Period } from '../../sales'
import { Card, HUE } from '../Card'
import { Meter } from '../Meter'
import { COLOR } from '../territories/PhMap'
import { pct } from './figures'

export const territoriesHref = (period: Period, s?: string) => `#/territories${s ? `/${s}` : ''}?period=${period}`

export default function SalesCard({ period, slug, action, className }: { period: Period; slug?: Slug | ''; action?: ReactNode; className?: string }) {
  const all = figures(null, period)
  const share = all.target ? all.booked / all.target : 0
  return (
    <Card title="Sales by territory" icon={MapPinned} hue="sales" action={action} link={action ? undefined : { to: territoriesHref(period), text: 'Map' }} className={className}>
      <a href={territoriesHref(period)} aria-label={`All territories: ${short(all.booked)} booked, ${pct(share)} of target`} className="-mx-3 block rounded-box p-3 transition-colors hover:bg-paper">
        <span className="flex items-baseline gap-2"><span className="text-sm text-mute">All territories</span><span className="num ml-auto text-xl font-semibold tracking-tight">{short(all.booked)}</span></span>
        <span className="mt-2 block"><Meter thick value={share} plan={all.range.elapsed} color={HUE.sales} label={`${pct(share)} of target, ${pct(all.range.elapsed)} of the ${period} gone`} /></span>
        <span className="num mt-2 flex justify-between text-xs text-mute"><span>{pct(share)} of {short(all.target)} target</span><span>{short(all.pipeline)} open</span></span>
      </a>
      <ul className="-mx-3 -mb-2 mt-2 flex flex-1 flex-col justify-around border-t border-line pt-2">
        {TERRITORIES.map((t) => {
          const f = figures(t.slug, period), part = f.target ? f.booked / f.target : 0
          return (
            <li key={t.slug}>
              <a href={territoriesHref(period, t.slug)} className={cn('block rounded-box p-3 transition-colors hover:bg-paper', slug && slug !== t.slug && 'opacity-50')}>
                <span className="mb-2 flex items-baseline"><span className="font-medium">{t.name}</span><span className="num ml-auto text-base font-medium">{short(f.booked)}</span></span>
                <Meter value={part} color={COLOR[t.slug]} label={`${t.name}: ${pct(part)} of target`} />
                <span className="num mt-2 flex justify-between text-xs text-mute"><span>{pct(part)} of target</span><span>{short(f.pipeline)} open</span></span>
              </a>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
