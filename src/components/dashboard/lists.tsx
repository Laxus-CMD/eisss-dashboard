// Lists both dashboard views share: what needs someone, what falls due and what changed lately.
import { Banknote, BellRing, CalendarDays, CircleAlert, ClipboardCheck, Clock, Flag, Hourglass, ListChecks, Receipt, TrendingDown, Wallet, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { cn, daysBetween, formatDay } from '../../lib'
import { today } from '../../pms/clock'
import { peso, shortPeso } from '../../pms/rules'
import { Avatar } from '../Avatar'
import { Card, HUE, IconTile } from '../Card'
import type { Attention } from './metrics'
import { topOf, type Activity, type Due } from './work'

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

/** Dated work as a timeline: the date, a mark on a line, then what it is. Within three days the mark is solid. */
export function Upcoming({ items, days, show = 6, link, quiet, className }: { items: Due[]; days: number; show?: number; quiet?: boolean; link?: { to: string; text: string }; className?: string }) {
  const [all, setAll] = useState(false)
  const start = today()
  const list = all ? items : items.slice(0, show)
  const toggle = items.length > show && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="ctl -mr-2 rounded-full px-3 text-sm text-mute transition-colors hover:bg-side hover:text-ink">{all ? 'See less' : `See all ${items.length}`}</button>
  return (
    <Card title="Upcoming" icon={quiet ? undefined : CalendarDays} count={`${days} days`} link={link} action={toggle} className={className}>
      {items.length === 0 ? <p className="text-mute">Nothing due in the next {days} days.</p> : (
        <ol className={cn('-mb-2', all && 'max-h-[32rem] overflow-y-auto')}>
          {list.map((x, i) => {
            const soon = daysBetween(start, x.date) <= 3, Icon = KIND[x.kind].icon
            return (
              <li key={x.key}>
                <a href={x.to} className="grid grid-cols-[56px_16px_minmax(0,1fr)_auto] items-start gap-2 rounded-box py-2 pr-2 transition-colors hover:bg-paper">
                  <span className={cn('num pl-2 text-xs', soon ? 'font-medium text-ink' : 'text-mute')}>{x.date === start ? 'Today' : formatDay(x.date, { month: 'short', day: 'numeric' })}<span className="block font-normal text-mute">{formatDay(x.date, { weekday: 'short' })}</span></span>
                  <span aria-hidden className="relative flex h-full justify-center">
                    <span className={cn('relative z-10 mt-1 size-2 rounded-full', soon ? 'bg-ink' : 'border border-mute bg-card')} />
                    {i < list.length - 1 && <span className="absolute -bottom-4 top-3 w-px bg-line" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{x.title}</span>
                    <span className="flex items-center gap-1 text-xs text-mute"><Icon size={12} aria-label={x.kind} className="shrink-0" style={quiet ? undefined : { color: KIND[x.kind].color }} /><span className="truncate">{x.sub}</span></span>
                  </span>
                  {x.amount !== undefined && <span className="num shrink-0 text-sm font-medium" title={peso(x.amount)}>{shortPeso(x.amount)}</span>}
                </a>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

/** Today, Yesterday, so many days ago, or the date. */
const ago = (at: string, now: string) => { const n = daysBetween(at.slice(0, 10), now); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 30 ? `${n}d ago` : formatDay(at.slice(0, 10), { month: 'short', day: 'numeric' }) }

/** Who changed what, newest first. Each row opens the page the record lives on. */
export function RecentActivity({ items, className }: { items: Activity[]; className?: string }) {
  const now = today()
  return (
    <Card title="Recent activity" className={className}>
      {items.length === 0 ? <p className="text-mute">No recent changes.</p> : (
        <ul className="-mx-2 -mb-2 grid">
          {items.map((a) => (
            <li key={a.key}>
              <a href={a.to} className="flex items-start gap-3 rounded-box p-2 transition-colors hover:bg-paper">
                <Avatar name={a.who} />
                <span className="min-w-0 flex-1 text-sm"><span className="block truncate"><span className="font-medium">{a.who}</span> <span className="text-mute">{a.verb} {a.what}</span></span><span className="block truncate text-xs text-mute">{a.ref}</span></span>
                <span className="num shrink-0 text-xs text-mute">{ago(a.at, now)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
