import { cn } from '../lib'

/** The first letters of up to two words of a name. */
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

/** A person as round initials. The full name shows on hover. */
export const Avatar = ({ name, className }: { name: string; className?: string }) => (
  <span title={name} aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-side text-xs font-semibold text-ink', className)}>{initials(name)}</span>
)
