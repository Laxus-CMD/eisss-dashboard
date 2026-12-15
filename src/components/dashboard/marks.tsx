// The dashboard's visual parts: a figure with its own small chart, and the plain card every section sits in.
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib'
import type { HealthState } from './metrics'

export const pct = (n: number) => `${Math.round(n * 100)}%`
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function Card({ title, count, link, action, children, className }: { title: string; count?: ReactNode; link?: { to: string; text: string }; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn('flex min-w-0 flex-col rounded-box border border-line bg-card', className)}>
      <header className="flex min-h-12 items-center gap-2 px-5 pt-3">
        <h2 className="card-title">{title}</h2>
        {count !== undefined && <span className="num text-sm text-mute">{count}</span>}
        <span className="ml-auto flex items-center gap-3">
          {action}
          {link && <a href={link.to} aria-label={`${title}: ${link.text}`} className="ctl -mr-2 inline-flex items-center gap-1 rounded-inset px-2 text-sm text-mute transition-colors hover:text-ink">{link.text}<ChevronRight size={14} aria-hidden /></a>}
        </span>
      </header>
      {children}
    </section>
  )
}

export interface Figure { label: string; value: string; note: ReactNode; tone?: 'late'; to: string; mark: ReactNode }

/** Headline figures in one band. Each has a small chart, so the state is clear before the number is read. */
export function FigureStrip({ items, label }: { items: Figure[]; label: string }) {
  const cols = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' }[items.length] ?? 'lg:grid-cols-4'
  return (
    <ul aria-label={label} className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-box border border-line bg-line', cols)}>
      {items.map((x, i) => (
        <li key={x.label} className={cn('bg-card', items.length % 2 === 1 && i === 0 && 'max-lg:col-span-2')}>
          <a href={x.to} className="flex h-full flex-col px-4 py-4 transition-colors hover:bg-paper sm:px-5">
            <span className="text-sm text-mute">{x.label}</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span data-figure={x.label} className={cn('num text-xl font-semibold tracking-tight sm:text-2xl', x.tone === 'late' && 'text-late')}>{x.value}</span>
              <span className="num text-xs text-mute">{x.note}</span>
            </span>
            <span className="mt-auto block pt-3">{x.mark}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export const healthParts = (h: Record<HealthState, number>) => ([['Critical', 'bg-late'], ['At risk', 'bg-soon-mark'], ['Healthy', 'bg-good-mark']] as const).map(([name, fill]) => ({ name, fill, value: h[name], text: String(h[name]) }))

/** Two or three choices side by side. Quiet, so the page keeps one solid button. */
export function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-box border border-line bg-card p-1">
      {options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={cn('min-h-10 rounded-inset px-3 text-sm font-medium transition-colors md:min-h-7', value === o.id ? 'bg-side text-ink' : 'text-mute hover:text-ink')}>{o.label}</button>)}
    </div>
  )
}

/** A share of a whole, with a tick where it should be by now. */
export function Bar({ value, plan, tone = 'ink', label }: { value: number; plan?: number; tone?: 'ink' | 'late' | 'good'; label: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="relative block h-2 rounded-full bg-line">
      <span className={cn('absolute inset-y-0 left-0 rounded-full', tone === 'late' ? 'bg-late' : tone === 'good' ? 'bg-good-mark' : 'bg-ink')} style={{ width: pct(Math.min(1, Math.max(0, value))) }} />
      {plan !== undefined && <span aria-hidden className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-mute ring-2 ring-card" style={{ left: pct(Math.min(1, plan)) }} />}
    </span>
  )
}

/** One whole, split into parts. A part at zero draws nothing. */
export function Parts({ parts }: { parts: { name: string; value: number; text: string; fill: string }[] }) {
  const label = parts.map((p) => `${p.name}: ${p.text}`).join(', ')
  return (
    <span role="img" aria-label={label} className="flex h-2 gap-px">
      {parts.filter((p) => p.value > 0).map((p) => <span key={p.name} title={`${p.name}: ${p.text}`} className={cn('h-full min-w-1 rounded-full', p.fill)} style={{ flexGrow: p.value, flexBasis: 0 }} />)}
    </span>
  )
}

/** Labelled bars on one scale, for a few amounts read against each other. */
export function Rows({ rows }: { rows: { name: string; note?: string; value: number; text: string; fill?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.name}>
          <span className="flex items-baseline gap-2 text-sm"><span>{r.name}</span>{r.note && <span className="num text-xs text-mute">{r.note}</span>}<span className="num ml-auto font-semibold">{r.text}</span></span>
          <span aria-hidden className="mt-1 block h-2"><span className={cn('block h-full rounded-r-full', r.value ? r.fill ?? 'bg-ink' : 'bg-line')} style={{ width: r.value ? `max(4px, ${(r.value / max) * 100}%)` : '2px' }} /></span>
        </li>
      ))}
    </ul>
  )
}
