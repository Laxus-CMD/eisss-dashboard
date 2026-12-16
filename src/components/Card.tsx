// The one card every page is built from: an icon in its module's color, a title and room to breathe.
import { ArrowUpRight, ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib'
import CountUp from './CountUp'

/** The module a card belongs to. `plain` is for cards that span several. */
export type Hue = 'sales' | 'projects' | 'buying' | 'billing' | 'plain'
export const HUE: Record<Hue, string> = { sales: 'rgb(var(--sales))', projects: 'rgb(var(--projects))', buying: 'rgb(var(--buying))', billing: 'rgb(var(--billing))', plain: 'rgb(var(--ink))' }
const TILE: Record<Hue | 'late' | 'soon' | 'good', string> = {
  sales: 'bg-sales/10 text-sales', projects: 'bg-projects/10 text-projects', buying: 'bg-buying/10 text-buying', billing: 'bg-billing/10 text-billing', plain: 'bg-side text-ink',
  late: 'bg-late-bg text-late', soon: 'bg-soon-bg text-soon', good: 'bg-good-bg text-good',
}

export function IconTile({ icon: Icon, tone = 'plain', label, className }: { icon: LucideIcon; tone?: keyof typeof TILE; label?: string; className?: string }) {
  return <span {...(label ? { role: 'img', 'aria-label': label, title: label } : { 'aria-hidden': true })} className={cn('grid size-10 shrink-0 place-items-center rounded-box', TILE[tone], className)}><Icon size={18} strokeWidth={1.75} aria-hidden /></span>
}

export function Card({ title, note, icon, hue = 'plain', count, link, action, children, className }: { title: string; note?: ReactNode; icon?: LucideIcon; hue?: Hue; count?: ReactNode; link?: { to: string; text: string }; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn('surface flex flex-col', className)}>
      <header className={cn('mb-5 flex items-center justify-between gap-x-4 gap-y-3', !!action && 'flex-wrap')}>
        <div className="flex min-w-0 items-center gap-3">
          {icon && <IconTile icon={icon} tone={hue} />}
          <div className="min-w-0">
            <h2 className="card-title">{title}{count !== undefined && <span className="num ml-2 text-sm font-normal text-mute">{count}</span>}</h2>
            {note && <p className="text-xs text-mute">{note}</p>}
          </div>
        </div>
        {action}
        {link && <a href={link.to} aria-label={`${title}: ${link.text}`} className="ctl -mr-2 inline-flex shrink-0 items-center gap-1 rounded-full px-3 text-sm text-mute transition-colors hover:bg-side hover:text-ink">{link.text}<ChevronRight size={14} aria-hidden /></a>}
      </header>
      {children}
    </section>
  )
}

export interface Figure { label: string; value: string; note?: ReactNode; change?: number | null; tone?: 'late'; icon?: LucideIcon; hue?: Hue; to?: string; onClick?: () => void; mark?: ReactNode }

/** One headline figure with a small chart, so the state is clear before the number is read. */
export function Kpi({ label, value, note, change, tone, icon, hue = 'plain', to, onClick, mark }: Figure) {
  const box = cn('surface group flex h-full w-full flex-col text-left max-sm:!p-4', (to || onClick) && 'lift hover:border-silver')
  const body = (
    <>
      <span className="flex items-center gap-3">
        {icon && <IconTile icon={icon} tone={hue} className="max-sm:hidden" />}
        <span className="text-sm font-medium text-mute">{label}</span>
        {(to || onClick) && <ArrowUpRight size={16} aria-hidden className="ml-auto shrink-0 text-mute transition-colors group-hover:text-ink max-sm:hidden" />}
      </span>
      <span className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 max-sm:mt-2">
        <span data-figure={label} data-value className={cn('figure whitespace-nowrap sm:text-3xl', tone === 'late' && 'text-late')}><CountUp text={value} /></span>
        {change !== undefined && change !== null && <Delta change={change} />}
      </span>
      {mark && <span className="mt-5 block max-sm:mt-4">{mark}</span>}
      {note && <span className="num mt-auto block pt-3 text-xs text-mute">{note}</span>}
    </>
  )
  if (to) return <a href={to} data-kpi={label} className={box}>{body}</a>
  if (onClick) return <button type="button" data-kpi={label} onClick={onClick} className={box}>{body}</button>
  return <div data-kpi={label} className={box}>{body}</div>
}

/** The change since the period before. */
export const Delta = ({ change }: { change: number }) => (
  <span className={cn('num rounded-full px-2 py-1 text-xs font-medium', change < 0 ? 'bg-late-bg text-late' : 'bg-good-bg text-good')}>{change < 0 ? '↓' : '↑'} {Math.abs(change)}%</span>
)

/** Figures under a chart, side by side. */
export const Stats = ({ items }: { items: [string, string][] }) => (
  <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
    {items.map(([k, v]) => <div key={k} className="flex min-w-0 flex-col-reverse"><dt className="text-xs text-mute">{k}</dt><dd className="num truncate text-xl font-medium tracking-tight">{v}</dd></div>)}
  </dl>
)
