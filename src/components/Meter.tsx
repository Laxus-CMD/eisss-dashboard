// Every bar and ring in the app. The track is a tint of the fill, so each one reads as part of its whole.
import { cn } from '../lib'

const share = (n: number) => `${Math.min(100, Math.max(0, n * 100))}%`

/** A share of a whole, with an optional tick where it should be by now. `color` is any CSS color. */
export function Meter({ value, plan, color = 'rgb(var(--ink))', label, thick }: { value: number; plan?: number; color?: string; label: string; thick?: boolean }) {
  return (
    <span role="img" aria-label={label} title={label} className={cn('relative block w-full rounded-full', thick ? 'h-3' : 'h-2')}>
      <span className="absolute inset-0 rounded-full opacity-15" style={{ background: color }} />
      {value > 0 && <span className="grow-in absolute inset-y-0 left-0 min-w-2 rounded-full" style={{ width: share(value), background: color }} />}
      {plan !== undefined && <span aria-hidden className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-ink ring-2 ring-card" style={{ left: share(plan) }} />}
    </span>
  )
}

export interface Part { name: string; value: number; text: string; color: string }
const words = (parts: Part[]) => parts.map((p) => `${p.name}: ${p.text}`).join(', ')

/** One whole, split into parts. A part at zero draws nothing. */
export function Parts({ parts }: { parts: Part[] }) {
  return (
    <span role="img" aria-label={words(parts)} className="grow-in flex h-2 gap-1">
      {parts.filter((p) => p.value > 0).map((p) => <span key={p.name} title={`${p.name}: ${p.text}`} className="h-full min-w-2 rounded-full" style={{ flexGrow: p.value, flexBasis: 0, background: p.color }} />)}
    </span>
  )
}

/** Labelled bars on one scale, for a few amounts read against each other. */
export function Rows({ rows, thick }: { rows: { name: string; note?: string; value: number; text: string; color?: string }[]; thick?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="flex flex-1 flex-col justify-around gap-5">
      {rows.map((r) => (
        <li key={r.name}>
          <span className="mb-2 flex items-baseline gap-2 text-sm"><span>{r.name}</span>{r.note && <span className="num text-xs text-mute">{r.note}</span>}<span className="num ml-auto font-medium">{r.text}</span></span>
          <Meter value={r.value / max} color={r.color} label={`${r.name}: ${r.text}`} thick={thick} />
        </li>
      ))}
    </ul>
  )
}

/** A ring split into parts, with one figure in the middle. */
export function Ring({ parts, value, caption }: { parts: Part[]; value: string; caption: string }) {
  const shown = parts.filter((p) => p.value > 0)
  const total = shown.reduce((s, p) => s + p.value, 0) || 1
  const r = 50, round = 2 * Math.PI * r, gap = shown.length > 1 ? 4 : 0
  let from = 0
  return (
    <div className="relative size-40 shrink-0">
      <svg viewBox="0 0 120 120" role="img" aria-label={words(parts)} className="ring-in size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(var(--line))" strokeOpacity={shown.length ? 0 : 1} strokeWidth="14" />
        {shown.map((p) => {
          const len = (p.value / total) * round, at = from
          from += len
          return <circle key={p.name} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${Math.max(1, len - gap)} ${round}`} strokeDashoffset={-at - gap / 2}><title>{`${p.name}: ${p.text}`}</title></circle>
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center"><span className="figure">{value}</span><span className="text-xs text-mute">{caption}</span></div>
    </div>
  )
}
