import { ArrowLeft, Building2, FileText, Flag, History, Package, PackageCheck, Send, X, type LucideIcon } from 'lucide-react'
import type { Territory } from '../../data/salesData'
import { cn, formatDay } from '../../lib'
import { daysInStage, inTerritory, isSlow, pesos, SLOW_DAYS, sum, type Pursuit, type Step } from '../../sales'
import { Card } from '../Card'
import { StageTime, ValueHistory } from './charts'
import { COLOR } from './PhMap'
import { Chip } from './Records'

const ICON: Record<Step['kind'], LucideIcon> = { created: Flag, estimate: Send, rfq: FileText, offer: Send, po: Package, handoff: PackageCheck, lost: X }

/** One pursuit: where it stands, how the price moved and everything that happened. */
export default function PursuitPage({ p, t, back, hrefOf }: { p: Pursuit; t: Territory; back: string; hrefOf: (id: string) => string }) {
  const color = COLOR[t.slug]
  const reviewing = p.pos.filter((x) => !x.booked).length
  const others = inTerritory(t.slug).filter((x) => x.account === p.account && x.id !== p.id)
  const facts: { label: string; value: string; note?: string | false }[] = [
    { label: 'Latest value', value: pesos(p.value) },
    { label: 'Booked', value: pesos(sum(p.pos.filter((x) => x.booked), (x) => x.amount)), note: reviewing > 0 && `${reviewing} PO under review` },
    { label: 'Still in pipeline', value: pesos(p.pipeline) },
    p.outcome === 'open'
      ? { label: 'In this stage', value: `${daysInStage(p)} days`, note: isSlow(p) && `Slow, past ${SLOW_DAYS} days` }
      : { label: p.outcome === 'won' ? 'Won' : 'Lost', value: formatDay(p.closedOn!) },
  ]
  return (
    <div className=" grid gap-4">
      <header>
        <a href={back} data-back className="ctl inline-flex items-center gap-2 rounded-mark text-sm font-medium text-mute hover:text-ink"><ArrowLeft size={15} aria-hidden />{t.code} {t.name}</a>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-semibold leading-9 tracking-tight">{p.name}</h1>
          <Chip p={p} strong />
        </div>
        <p className="text-mute">{p.account} · {p.place} · {p.owner} · {p.id}</p>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {facts.map((x) => (
          <div key={x.label} className="surface !p-4">
            <dt className="text-sm font-medium text-mute">{x.label}</dt>
            <dd className="num mt-1 text-base font-semibold tracking-tight sm:text-2xl">{x.value}</dd>
            {x.note && <dd className="text-xs font-medium text-soon">{x.note}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <StageTime p={p} color={color} />
          <ValueHistory p={p} color={color} />
          {others.length > 0 && (
            <Card title={`More with ${p.account}`} icon={Building2} hue="sales">
              <ul className="-mx-2">
                {others.map((o) => (
                  <li key={o.id}>
                    <a href={hrefOf(o.id)} className="flex items-center justify-between gap-3 rounded-box px-2 py-3 transition hover:bg-paper">
                      <span className="min-w-0"><span className="mb-1 block truncate font-medium">{o.name}</span><Chip p={o} /></span>
                      <span className="num shrink-0 text-sm font-semibold">{pesos(o.value)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card title="History" icon={History} hue="sales">
          <ol data-history>
            {[...p.history].reverse().map((h, i, all) => {
              const Icon = ICON[h.kind]
              return (
                <li key={`${h.on}${h.text}`} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < all.length - 1 && <span aria-hidden className="absolute bottom-0 left-4 top-8 w-px bg-line" />}
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', i ? 'bg-side' : 'bg-ink text-white')}><Icon size={15} aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{h.text}</p>
                    <p className="num text-xs text-mute">{formatDay(h.on, { month: 'short', day: 'numeric', year: 'numeric' })}{h.detail && ` · ${h.detail}`}</p>
                  </div>
                  {h.amount !== undefined && <span className="num text-sm font-semibold">{pesos(h.amount)}</span>}
                </li>
              )
            })}
          </ol>
        </Card>
      </div>
    </div>
  )
}
