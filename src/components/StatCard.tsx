import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib'

/** One headline figure. `children` is a small visual under the number. */
export default function StatCard({ icon: Icon, label, value, note, alert, children }: { icon: LucideIcon; label: string; value: string; note?: string; alert?: boolean; children?: ReactNode }) {
  return (
    <section aria-label={label} className="surface flex flex-col !p-4">
      <div className="flex items-center gap-2.5">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', alert ? 'bg-accent-bg text-accent' : 'bg-side')}>
          <Icon size={17} aria-hidden />
        </span>
        <h2 className="text-[13px] font-medium leading-tight text-mute">{label}</h2>
      </div>
      <p className="num mt-3 text-3xl font-semibold tracking-tight">{value}</p>
      {children}
      {note && <p className={cn('mt-auto pt-2 text-xs', alert ? 'font-medium text-accent' : 'text-mute')}>{note}</p>}
    </section>
  )
}

/** A share of a whole, with an optional mark for the plan. */
export function Meter({ percent, mark, accent, label }: { percent: number; mark?: number; accent?: boolean; label: string }) {
  return (
    <div className="relative mt-2 h-2 rounded-full bg-side" role="img" aria-label={label} title={label}>
      <div className={cn('h-full origin-left animate-grow-x rounded-full', accent ? 'bg-accent' : 'bg-ink')} style={{ width: `${percent}%` }} />
      {mark !== undefined && <div className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-accent" style={{ left: `${mark}%` }} />}
    </div>
  )
}
