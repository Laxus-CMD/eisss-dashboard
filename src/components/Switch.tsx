import { cn } from '../lib'

/** A few choices side by side. The same control for periods, views and charts. */
export default function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-line bg-card p-1">
      {options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={cn('min-h-10 rounded-full px-4 text-sm font-medium transition-colors md:min-h-8', value === o.id ? 'bg-ink text-white' : 'text-mute hover:text-ink')}>{o.label}</button>)}
    </div>
  )
}
