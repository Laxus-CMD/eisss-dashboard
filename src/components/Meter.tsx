import { cn } from '../lib'

/** A share of a whole, with an optional mark for the plan. */
export function Meter({ percent, mark, accent, label }: { percent: number; mark?: number; accent?: boolean; label: string }) {
  return (
    <div className="relative mt-2 h-2 rounded-full bg-side" role="img" aria-label={label} title={label}>
      <div className={cn('h-full rounded-full', accent ? 'bg-accent' : 'bg-ink')} style={{ width: `${percent}%` }} />
      {mark !== undefined && <div className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-accent" style={{ left: `${mark}%` }} />}
    </div>
  )
}
