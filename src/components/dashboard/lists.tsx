// Two lists both dashboard views share: what needs someone, and what falls due.
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { cn, daysBetween, formatDay } from '../../lib'
import { today } from '../../pms/clock'
import { addDays } from '../../pms/model'
import { peso, shortPeso } from '../../pms/rules'
import { Card } from './marks'
import type { Attention } from './metrics'
import { topOf, type Due } from './work'

const DOT: Record<Attention['severity'], string> = { critical: 'bg-late', high: 'bg-soon-mark', normal: 'bg-silver' }
const WORD: Record<Attention['severity'], string> = { critical: 'Critical', high: 'High', normal: 'Normal' }

/** What needs someone, worst first. Each row is one link. */
export function NeedsList({ title, list, show = 6, className }: { title: string; list: Attention[]; show?: number; className?: string }) {
  const [all, setAll] = useState(false)
  const toggle = list.length > show && (
    <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="ctl -mr-2 inline-flex items-center gap-1 rounded-inset px-2 text-sm text-mute transition-colors hover:text-ink">
      {all ? 'See less' : 'See all'}<ChevronDown size={14} aria-hidden className={cn(all && 'rotate-180')} />
    </button>
  )
  return (
    <Card title={title} count={list.length || undefined} className={className} action={toggle}>
      {list.length === 0 ? <p className="px-5 pb-6 pt-2 text-mute">Nothing needs you.</p> : (
        <ul className={cn('flex-1 px-2 pb-2', all && 'max-h-96 overflow-y-auto')}>
          {(all ? list : topOf(list, show)).map((a, i) => (
            <li key={a.key} className={cn(!all && i >= 3 && 'max-md:hidden')}>
              <a href={a.to} className="flex min-h-12 items-center gap-3 rounded-inset px-3 py-1 transition-colors hover:bg-paper">
                <span role="img" aria-label={WORD[a.severity]} title={WORD[a.severity]} className={cn('size-2 shrink-0 rounded-full', DOT[a.severity])} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a.title}</span><span className="block truncate text-xs text-mute">{a.detail}</span></span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Dated work: a strip with a mark on each day, then the next few items. Bigger marks carry more money. */
export function Upcoming({ items, days, show = 8, link, className }: { items: Due[]; days: number; show?: number; link?: { to: string; text: string }; className?: string }) {
  const [pick, setPick] = useState('')
  const start = today()
  const strip = Array.from({ length: days + 1 }, (_, i) => { const date = addDays(start, i); return { date, items: items.filter((x) => x.date === date) } })
  const top = Math.max(1, ...items.map((x) => x.amount ?? 0))
  const size = (x: Due) => (x.amount ? 8 + 10 * Math.sqrt(x.amount / top) : 8)
  const list = pick ? items.filter((x) => x.date === pick) : items.slice(0, show)
  // As tall as the busiest day needs, and never too small to tap.
  const height = Math.max(44, 12 + 20 * Math.max(...strip.map((d) => Math.min(3, d.items.length))))
  const name = (d: string, i: number) => (i === 0 ? 'Today' : d.endsWith('-01') ? formatDay(d, { month: 'short', day: 'numeric' }) : String(Number(d.slice(8))))
  return (
    <Card title="Upcoming" count={`${days} days`} link={link} className={className}>
      {items.length === 0 ? <p className="px-5 pb-6 pt-2 text-mute">Nothing due in the next {days} days.</p> : (
        <div className="px-5 pb-3">
          <ol aria-label="Pick a day" className="flex border-b border-line pt-2">
            {strip.map((d, i) => {
              const label = `${formatDay(d.date, { month: 'long', day: 'numeric' })}: ${d.items.length ? d.items.map((x) => x.title).join(', ') : 'nothing due'}`
              return (
                <li key={d.date} className="min-w-0 flex-1">
                  <button type="button" title={label} aria-label={label} aria-pressed={pick === d.date} disabled={!d.items.length} onClick={() => setPick(pick === d.date ? '' : d.date)}
                    style={{ height }} className={cn('flex w-full flex-col items-center justify-end gap-1 rounded-t-mark pb-1 transition-colors enabled:hover:bg-paper', pick === d.date && 'bg-side')}>
                    {d.items.slice(0, 3).map((x) => <span key={x.key} aria-hidden className={cn('shrink-0 rounded-full', x.amount ? 'bg-ink' : 'bg-silver')} style={{ width: size(x), height: size(x) }} />)}
                  </button>
                  <span aria-hidden className="num relative block h-6 text-xs text-mute">
                    {(i % 7 === 0 || days <= 14) && <span className={cn('absolute left-1/2 top-1 -translate-x-1/2 whitespace-nowrap', i === 0 && 'font-semibold text-ink', days <= 14 && i % 2 === 1 && 'max-md:hidden')}>{name(d.date, i)}</span>}
                  </span>
                </li>
              )
            })}
          </ol>
          <ul className="-mx-3 mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-4 md:grid-cols-2">
            {list.map((x, i) => {
              const left = daysBetween(start, x.date)
              return (
                <li key={x.key} className={cn('min-w-0', i >= 5 && !pick && 'max-md:hidden')}>
                  <a href={x.to} className="flex min-h-12 items-center gap-3 rounded-inset px-3 py-1 transition-colors hover:bg-paper">
                    <span className={cn('num w-12 shrink-0 text-xs', left <= 3 ? 'font-semibold text-ink' : 'text-mute')}>{left === 0 ? 'Today' : formatDay(x.date, { month: 'short', day: 'numeric' })}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.title}</span><span className="block truncate text-xs text-mute">{x.sub}</span></span>
                    {x.amount !== undefined && <span className="num shrink-0 text-sm" title={peso(x.amount)}>{shortPeso(x.amount)}</span>}
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </Card>
  )
}
