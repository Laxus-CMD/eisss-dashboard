import { cn } from '../../../lib'
import { useSession } from '../../../pms/store'
import { initials } from './data'

/** Round initials for a person. */
export const Avatar = ({ name, className }: { name: string; className?: string }) => (
  <span title={name} className={cn('grid size-7 shrink-0 place-items-center rounded-full border-2 border-card bg-side text-xs font-semibold text-ink', className)}>{initials(name)}</span>
)

/** Up to `max` people, overlapping, then a count of the rest. */
export function Avatars({ names, max = 4 }: { names: string[]; max?: number }) {
  if (!names.length) return <span className="text-xs text-mute">No one yet</span>
  return (
    <span className="flex items-center" aria-label={names.join(', ')}>
      {names.slice(0, max).map((n, i) => <Avatar key={n} name={n} className={cn(i > 0 && '-ml-2')} />)}
      {names.length > max && <span className="num -ml-2 grid size-7 place-items-center rounded-full border-2 border-card bg-paper text-xs text-mute">+{names.length - max}</span>}
    </span>
  )
}

/** Good morning, afternoon or evening, by the clock on this computer. */
export function useGreeting() {
  const { employee, user } = useSession()
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return { part, first: employee?.firstName ?? user.name.split(' ')[0] ?? '' }
}

export const pct = (n: number) => `${Math.round(n * 100)}%`
