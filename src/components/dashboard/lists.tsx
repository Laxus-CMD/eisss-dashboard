// Two lists both dashboard views share: what needs someone, and what falls due.
import { Banknote, BellRing, CalendarDays, CircleAlert, ClipboardCheck, Clock, Flag, Hourglass, ListChecks, Receipt, TrendingDown, Wallet, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { cn, daysBetween, formatDay } from '../../lib'
import { today } from '../../pms/clock'
import { addDays } from '../../pms/model'
import { peso, shortPeso } from '../../pms/rules'
import { Card, HUE, IconTile } from '../Card'
import type { Attention } from './metrics'
import { topOf, type Due } from './work'

const ICON: Record<Attention['kind'], LucideIcon> = { risk: CircleAlert, invoice: Receipt, budget: Wallet, phase: Clock, task: ListChecks, approval: ClipboardCheck, held: Hourglass, sales: TrendingDown }
const TONE = { critical: 'late', high: 'soon', normal: 'plain' } as const
const WORD = { critical: 'Critical', high: 'High', normal: 'Normal' }
const row = 'flex items-center gap-4 rounded-box px-3 py-3 transition-colors hover:bg-paper'

/** What needs someone, worst first. Each row is one link. The icon says what it is, its color how bad. */
export function NeedsList({ title, list, show = 5, quiet, className }: { title: string; list: Attention[]; show?: number; quiet?: boolean; className?: string }) {
  const [all, setAll] = useState(false)
  const toggle = list.length > show && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="ctl -mr-2 rounded-full px-3 text-sm text-mute transition-colors hover:bg-side hover:text-ink">{all ? 'See less' : 'See all'}</button>
  return (
    <Card title={title} icon={quiet ? undefined : BellRing} count={list.length || undefined} className={className} action={toggle}>
      {list.length === 0 ? <p className="text-mute">Nothing needs you.</p> : (
        <ul className={cn('-mx-3 -mb-2', all ? 'max-h-[32rem] overflow-y-auto' : 'flex flex-1 flex-col justify-around')}>
          {(all ? list : topOf(list, show)).map((a, i) => (
            <li key={a.key} className={cn(!all && i >= 3 && 'max-md:hidden')}>
              <a href={a.to} className={row}>
                <IconTile icon={ICON[a.kind]} tone={quiet ? 'plain' : TONE[a.severity]} label={WORD[a.severity]} className={cn(quiet && a.severity === 'critical' && 'text-late')} />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.title}</span><span className="block truncate text-xs text-mute">{a.detail}</span></span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

const KIND: Record<Due['kind'], { icon: LucideIcon; color: string }> = {
  Billing: { icon: Flag, color: HUE.billing }, Invoice: { icon: Receipt, color: HUE.billing }, Payment: { icon: Banknote, color: HUE.buying }, Task: { icon: ListChecks, color: HUE.projects }, Phase: { icon: Clock, color: HUE.projects },
}

/** Dated work: a line with a mark on each day, then the next few items. Bigger marks carry more money. */
export function Upcoming({ items, days, show = 6, link, quiet, className }: { items: Due[]; days: number; show?: number; quiet?: boolean; link?: { to: string; text: string }; className?: string }) {
  const [pick, setPick] = useState('')
  const start = today()
  const strip = Array.from({ length: days + 1 }, (_, i) => { const date = addDays(start, i); return { date, items: items.filter((x) => x.date === date) } })
  const top = Math.max(1, ...items.map((x) => x.amount ?? 0))
  const size = (x: Due) => (x.amount ? 8 + 12 * Math.sqrt(x.amount / top) : 8)
  // As tall as the busiest day needs, and never too small to tap.
  const height = Math.max(44, 12 + 22 * Math.max(...strip.map((d) => Math.min(3, d.items.length))))
  const list = pick ? items.filter((x) => x.date === pick) : items.slice(0, show)
  const color = (x: Due) => (quiet ? HUE.plain : KIND[x.kind].color)
  const name = (d: string, i: number) => (i === 0 ? 'Today' : d.endsWith('-01') ? formatDay(d, { month: 'short', day: 'numeric' }) : String(Number(d.slice(8))))
  return (
    <Card title="Upcoming" icon={quiet ? undefined : CalendarDays} count={`${days} days`} link={link} className={className}>
      {items.length === 0 ? <p className="text-mute">Nothing due in the next {days} days.</p> : (
        <>
          <ol aria-label="Pick a day" className="flex">
            {strip.map((d, i) => {
              const label = `${formatDay(d.date, { month: 'long', day: 'numeric' })}: ${d.items.length ? d.items.map((x) => x.title).join(', ') : 'nothing due'}`
              return (
                <li key={d.date} className="min-w-0 flex-1">
                  <button type="button" title={label} aria-label={label} aria-pressed={pick === d.date} disabled={!d.items.length} onClick={() => setPick(pick === d.date ? '' : d.date)}
                    style={{ height }} className={cn('flex w-full flex-col items-center justify-end gap-1 rounded-t-mark border-b border-line pb-2 transition-colors enabled:hover:bg-paper', pick === d.date && 'bg-side')}>
                    {d.items.slice(0, 3).map((x) => <span key={x.key} aria-hidden className="shrink-0 rounded-full" style={{ width: size(x), height: size(x), background: color(x) }} />)}
                  </button>
                  <span aria-hidden className="num relative block h-6 text-xs text-mute">
                    {(i % 7 === 0 || days <= 14) && <span className={cn('absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap', i === 0 && 'font-semibold text-ink', days <= 14 && i % 2 === 1 && 'max-md:hidden')}>{name(d.date, i)}</span>}
                  </span>
                </li>
              )
            })}
          </ol>
          <ul className="-mx-3 -mb-2 mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-6 md:grid-cols-2">
            {list.map((x, i) => {
              const left = daysBetween(start, x.date), Icon = KIND[x.kind].icon
              return (
                <li key={x.key} className={cn('min-w-0', i >= 4 && !pick && 'max-md:hidden')}>
                  <a href={x.to} className={row}>
                    <span className={cn('num grid size-10 shrink-0 place-content-center rounded-box text-center text-xs', left <= 3 ? 'bg-ink text-white' : 'bg-side')}>
                      <span className="opacity-70">{formatDay(x.date, { month: 'short' })}</span><span className="-mt-1 text-sm font-medium">{Number(x.date.slice(8))}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{x.title}</span>
                      <span className="flex items-center gap-1 text-xs text-mute"><Icon size={12} aria-label={x.kind} className="shrink-0" style={quiet ? undefined : { color: color(x) }} /><span className="truncate">{x.sub}</span></span>
                    </span>
                    {x.amount !== undefined && <span className="num shrink-0 font-medium" title={peso(x.amount)}>{shortPeso(x.amount)}</span>}
                  </a>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Card>
  )
}
