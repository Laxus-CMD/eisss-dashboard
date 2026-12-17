// Pieces the attendance views share: the status of a day, the day drawn as a bar and the time right now.
import { useEffect, useState } from 'react'
import { cn } from '../../../lib'
import { clock, minutes, span, spell, type Axis, type Day } from '../../hris/time'
import type { HrTime } from '../../hris/types'
import { now } from '../../store'
import { Chip } from '../../ui'

/** The time as HH:MM, kept current while the page is open. */
export function useClock() {
  const [at, setAt] = useState(() => now().slice(11, 16))
  useEffect(() => { const t = setInterval(() => setAt(now().slice(11, 16)), 5000); return () => clearInterval(t) }, [])
  return at
}

export function DayChip({ d }: { d: Day }) {
  if (d.kind === 'leave') return <Chip tone="info">On leave</Chip>
  if (d.kind === 'absent') return <Chip tone="late">Absent</Chip>
  if (d.kind === 'open') return <Chip tone="late">No time out</Chip>
  if (d.kind === 'holiday') return <Chip title={d.holiday}>Holiday</Chip>
  if (d.kind === 'rest') return <Chip>Rest day</Chip>
  if (d.kind === 'waiting') return <Chip>Not in yet</Chip>
  if (d.kind === 'none') return null
  if (d.late) return <Chip tone="soon">Late {spell(d.late)}</Chip>
  return d.kind === 'in' ? <Chip tone="good">In</Chip> : <Chip>Present</Chip>
}

const place = (m: number, a: Axis) => Math.min(100, Math.max(0, ((m - a.from) / (a.to - a.from)) * 100))

/** One day across the hours. The pale band is the schedule and the dark bar is the time worked. */
export function DayBar({ d, axis, r, at }: { d: Day; axis: Axis; r: HrTime; at?: string }) {
  const e = d.entry?.kind === 'work' ? d.entry : undefined, from = e ? minutes(e.in) : 0
  const to = !e ? 0 : e.out ? from + span(e.in, e.out) : d.kind === 'in' && at ? Math.max(from, minutes(at)) : from
  const text = !e ? 'No times' : e.out ? `${clock(e.in)} to ${clock(e.out)}` : `In at ${clock(e.in)}`
  const start = place(minutes(r.start), axis), end = place(minutes(r.end), axis)
  return (
    <span role="img" aria-label={text} title={text} className="relative block h-3 w-full">
      <span className="absolute inset-y-0 rounded-full bg-side" style={{ left: `${start}%`, width: `${end - start}%` }} />
      {e && <span className={cn('absolute inset-y-0 min-w-3 rounded-full', d.kind === 'open' ? 'bg-late' : 'bg-ink')} style={{ left: `${place(from, axis)}%`, width: `${place(to, axis) - place(from, axis)}%`, opacity: d.kind === 'in' ? 0.55 : 1 }} />}
    </span>
  )
}

/** The hours above a column of day bars, every three hours. */
export function Hours({ axis }: { axis: Axis }) {
  const list: number[] = []
  for (let m = Math.ceil(axis.from / 180) * 180; m < axis.to; m += 180) list.push(m)
  const name = (m: number) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}` }
  return <span aria-hidden className="relative block h-4 w-full text-xs text-mute">{list.map((m) => <span key={m} className="num absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${place(m, axis)}%` }}>{name(m)}</span>)}</span>
}
